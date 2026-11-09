# SE Academy execution tracer (SPEC 6.1). Owner: pyviz.
#
# Runs a learner program under sys.settrace and records one snapshot per step:
# the call stack (frames with their names) and the heap (every object reachable from those
# names), plus how much output had been printed. The result is JSON; its shape is RawTrace in
# src/lib/pyviz/types.ts. Runs unchanged in CPython 3.11+ and in Pyodide.
#
# Design notes
# - Objects are identified by a short sequential id ("1", "2" …) assigned on first sight. The
#   tracer keeps a strong reference to every object it has labelled so CPython can never reuse
#   an id() for a different object during the run (that would silently merge two boxes).
#   Consequence: objects that become unreachable are not freed while tracing; the visualizer
#   shows them as "no longer referenced" instead.
# - By default small immutable values (int, float, bool, None, complex, str) are drawn inline
#   in the frame; objects=True draws them as heap objects too (to teach binding: every name
#   refers to an object, and x = x + 1 moves the arrow).
# - The learner's code is compiled with the filename "<viz>"; only those frames are recorded.
import sys as _sys, io as _io, json as _json, builtins as _builtins, inspect as _inspect, dis as _dis

_SEA_YIELD_OPS = {_dis.opmap[_n] for _n in ("YIELD_VALUE", "INSTRUMENTED_YIELD_VALUE") if _n in _dis.opmap}
_SEA_INLINE = (int, float, bool, type(None), complex, str)
_SEA_CO_GENERATOR = 0x20
_SEA_CO_NEWLOCALS = 0x02


class _SeaVizStop(BaseException):
    """Raised by the tracer to stop a program that takes too many steps."""


def __sea_viz(src, max_steps=600, objects=False, max_items=24, max_out=20000):
    FN = "<viz>"
    steps = []
    out = _io.StringIO()
    keep = []  # strong references: ids are never reused during the run
    oid = {}  # id(obj) -> label
    fid = {}  # id(frame) -> label
    counter = {"o": 0, "f": 0}
    g = {"__name__": "__main__"}
    base_names = None
    state = {"truncated": False}
    started = set()  # generator frames that have already run once

    def strim(s, n):
        return s if len(s) <= n else s[: n - 1] + "\u2026"

    def srepr(v, n=48):
        try:
            r = repr(v)
        except BaseException as e:  # a user __repr__ may fail
            r = "<repr failed: %s>" % type(e).__name__
        return r if len(r) <= n else r[: n - 1] + "…"

    def label(v):
        k = id(v)
        if k not in oid:
            counter["o"] += 1
            oid[k] = str(counter["o"])
            keep.append(v)
        return oid[k]

    def tname(v):
        return type(v).__name__

    def user_class(c):
        return isinstance(c, type) and getattr(c, "__module__", None) == "__main__"

    def enc(v, heap):
        t = type(v)
        if not objects and t in _SEA_INLINE:
            return ["p", t.__name__, srepr(v)]
        i = label(v)
        if i not in heap:
            heap[i] = None  # placeholder: cycles terminate here
            heap[i] = describe(v, heap)
        return ["r", i]

    def items_of(seq, heap):
        out_items = []
        more = 0
        for n, x in enumerate(seq):
            if n >= max_items:
                more += 1
                continue
            out_items.append(enc(x, heap))
        return out_items, more

    def attrs_of(d, heap, skip_dunder=True):
        res = []
        for k, v in list(d.items())[: max_items * 2]:
            if skip_dunder and isinstance(k, str) and k.startswith("__") and k.endswith("__") and not hasattr(v, "__code__"):
                continue
            res.append([str(k), enc(v, heap)])
        return res

    def describe(v, heap):
        t = type(v)
        tn = t.__name__
        if t in _SEA_INLINE:
            return {"k": "prim", "t": tn, "value": srepr(v)}
        if isinstance(v, (list, tuple)):
            its, more = items_of(v, heap)
            return {"k": "seq", "t": tn, "items": its, "more": more}
        if isinstance(v, (set, frozenset)):
            try:
                ordered = sorted(v)
            except BaseException:
                ordered = list(v)
            its, more = items_of(ordered, heap)
            return {"k": "set", "t": tn, "items": its, "more": more}
        if isinstance(v, dict):
            entries = []
            more = 0
            for n, (k, x) in enumerate(list(v.items())):
                if n >= max_items:
                    more += 1
                    continue
                entries.append([enc(k, heap), enc(x, heap)])
            return {"k": "dict", "t": tn, "entries": entries, "more": more}
        if isinstance(v, type):
            if user_class(v):
                return {
                    "k": "class",
                    "t": "type",
                    "name": v.__name__,
                    "bases": [b.__name__ for b in v.__bases__ if b is not object],
                    "mro": [c.__name__ for c in v.__mro__],
                    "attrs": attrs_of(vars(v), heap),
                }
            return {"k": "other", "t": "type", "value": "class " + v.__name__}
        if callable(v) and hasattr(v, "__code__") and hasattr(v, "__closure__"):
            code = v.__code__
            try:
                sig = str(_inspect.signature(v))
            except BaseException:
                sig = "(…)"
            cells = []
            if v.__closure__:
                for name, cell in zip(code.co_freevars, v.__closure__):
                    try:
                        cells.append([name, enc(cell.cell_contents, heap)])
                    except ValueError:  # empty cell (name not bound yet)
                        cells.append([name, ["p", "unbound", "unbound"]])
            res = {"k": "func", "t": "function", "name": v.__qualname__, "params": sig, "cells": cells}
            if code.co_filename != FN:
                res["builtin"] = True
            return res
        if hasattr(v, "gi_code") and hasattr(v, "gi_frame"):
            try:
                st = _inspect.getgeneratorstate(v)
            except BaseException:
                st = "?"
            fr = v.gi_frame
            res = {"k": "gen", "t": tn, "name": v.gi_code.co_name, "state": st.replace("GEN_", "").lower()}
            if fr is not None and st != "GEN_RUNNING":
                res["line"] = fr.f_lineno
                res["attrs"] = attrs_of(dict(fr.f_locals), heap)
            else:
                res["attrs"] = []
            return res
        if tn in ("list_iterator", "tuple_iterator", "range_iterator", "str_ascii_iterator", "str_iterator"):
            try:
                red = v.__reduce__()
                seq = red[1][0]
                idx = red[2] if len(red) > 2 else None
                if tn == "range_iterator":
                    return {"k": "other", "t": tn, "value": "iterator over " + srepr(seq)}
                res = {"k": "iter", "t": tn, "target": enc(seq, heap), "index": idx if isinstance(idx, int) else None}
                if len(seq) == 0 and idx is None:
                    res["exhausted"] = True
                return res
            except BaseException:
                pass
        if isinstance(v, BaseException):
            return {"k": "other", "t": tn, "value": tn + "(" + srepr(str(v), 40) + ")"}
        if type(v).__name__ == "module":
            return {"k": "other", "t": "module", "value": "module " + v.__name__}
        if user_class(t) and hasattr(v, "__dict__"):
            return {"k": "inst", "t": tn, "attrs": attrs_of(vars(v), heap, skip_dunder=False)}
        return {"k": "other", "t": tn, "value": srepr(v)}

    def frame_label(frame):
        k = id(frame)
        if k not in fid:
            counter["f"] += 1
            fid[k] = "f" + str(counter["f"])
        return fid[k]

    def is_yield(frame):
        # 3.14 stops on YIELD_VALUE itself; 3.12/3.13 report the RESUME right after it.
        try:
            co, i = frame.f_code.co_code, frame.f_lasti
            return co[i] in _SEA_YIELD_OPS or (i >= 2 and co[i - 2] in _SEA_YIELD_OPS and _dis.opname[co[i]] == "RESUME")
        except BaseException:
            return False

    def snapshot(frame, event, arg):
        if len(steps) >= max_steps:
            state["truncated"] = True
            raise _SeaVizStop()
        chain = []
        f = frame
        while f is not None:
            if f.f_code.co_filename == FN:
                chain.append(f)
            f = f.f_back
        chain.reverse()
        heap = {}
        stack = []
        for f in chain:
            code = f.f_code
            is_module = code.co_name == "<module>"
            if is_module:
                src_locals = [(k, v) for k, v in g.items() if k not in base_names and not (k.startswith("__") and k.endswith("__"))]
            else:
                src_locals = list(f.f_locals.items())
            free = set(code.co_freevars)
            locs = []
            for k, v in src_locals:
                if k.startswith(".") or (k.startswith("__") and k.endswith("__")):
                    continue  # compiler-internal names (".0" of a genexpr, __qualname__ of a class body)
                entry = [k, enc(v, heap)]
                if k in free:
                    entry.append("free")
                locs.append(entry)
            fr = {"id": frame_label(f), "name": code.co_name, "line": f.f_lineno, "locals": locs}
            if code.co_flags & _SEA_CO_GENERATOR:
                fr["gen"] = True
            if not is_module and not (code.co_flags & _SEA_CO_NEWLOCALS):
                fr["cls"] = True  # a class body being executed
            if f is frame and event == "return" and not is_module:
                fr["yield" if is_yield(f) else "ret"] = enc(arg, heap)
            stack.append(fr)
        step = {"line": frame.f_lineno, "ev": event, "stack": stack, "heap": heap, "out": min(len(out.getvalue()), max_out)}
        if event == "exception":
            et, ev, _tb = arg
            step["exc"] = {"type": et.__name__, "msg": strim(str(ev), 160)}
        if event == "return" and frame.f_code.co_flags & _SEA_CO_GENERATOR and is_yield(frame):
            step["ev"] = "yield"
        steps.append(step)

    def tracer(frame, event, arg):
        if frame.f_code.co_filename != FN:
            return None
        frame_label(frame)
        if event == "call":
            if frame.f_code.co_name != "<module>":
                ev = "call"
                if frame.f_code.co_flags & _SEA_CO_GENERATOR:
                    ev = "resume" if id(frame) in started else "call"
                    started.add(id(frame))
                snapshot(frame, ev, None)
            return tracer
        if event in ("line", "return", "exception"):
            snapshot(frame, event, arg)
            if event == "return" and not (frame.f_code.co_flags & _SEA_CO_GENERATOR):
                fid.pop(id(frame), None)
        return tracer

    def no_input(*_a, **_k):
        raise RuntimeError("input() is not available in the visualizer; assign the value in the code instead")

    error = None
    try:
        code_obj = compile(src, FN, "exec")
    except SyntaxError as e:
        return _json.dumps({"steps": [], "stdout": "", "error": {"type": type(e).__name__, "msg": e.msg, "line": e.lineno}, "truncated": False, "limit": max_steps})

    old_out, old_input = _sys.stdout, _builtins.input
    base_names = set(g.keys()) | {"__builtins__"}
    _sys.stdout = out
    _builtins.input = no_input
    try:
        _sys.settrace(tracer)
        exec(code_obj, g)
    except _SeaVizStop:
        pass
    except BaseException as e:  # the learner's uncaught exception
        tb = e.__traceback__
        line = None
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == FN:
                line = tb.tb_lineno
            tb = tb.tb_next
        error = {"type": type(e).__name__, "msg": strim(str(e), 300), "line": line}
    finally:
        _sys.settrace(None)
        _sys.stdout = old_out
        _builtins.input = old_input
    text = out.getvalue()
    return _json.dumps({"steps": steps, "stdout": text[:max_out], "error": error, "truncated": state["truncated"], "limit": max_steps})
