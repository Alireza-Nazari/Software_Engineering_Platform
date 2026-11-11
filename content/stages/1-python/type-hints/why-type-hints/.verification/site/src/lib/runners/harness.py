"""SE Academy runner harness.

One file, two hosts, identical behaviour:
  * the browser: src/workers/python.worker.ts loads it into Pyodide (imported with ?raw);
  * the build:   scripts/verify-code.mjs runs it with real CPython to verify lesson output.

Entry point: ``run(request: dict) -> dict``.

request = {
  "files":    {"main.py": "...", "utils.py": "..."},   # written to ``workdir``
  "entry":    "main.py",                              # the file executed (as __main__ in run mode)
  "mode":     "run" | "test",
  "tests":    "def test_x(): ...",                    # optional extra test source (exercises)
  "seed":     "42",                                   # optional: random.seed(int or str)
  "setup":    {"name": "shapes", "code": "..."},      # optional prelude module (RunnableCell setup)
  "workdir":  "/home/pyodide/sea-work",
  "replay_input": True,                               # input() past the end of stdin -> need-input
}

result = {
  "status": "ok" | "error" | "exit" | "interrupted" | "need-input",
  "exit_code": int, "prompt": str, "error": {...}, "tests": [...], "duration_ms": float,
}

Only the standard library is used. Owner: runners.
"""

import ast
import builtins
import contextlib
import io
import linecache
import os
import random
import shutil
import sys
import time
import traceback
import types

__all__ = ["run", "set_echo"]

# --------------------------------------------------------------------------- host hooks

_echo = None  # callable(str) -> None: shows a line the program read from stdin (UI only)
_state = {"workdir": "", "user_files": set(), "replay_input": False}


def set_echo(fn):
    """The browser worker installs a callback that displays input lines in the console."""
    global _echo
    _echo = fn


class NeedInput(BaseException):
    """Raised by input() when stdin is exhausted and the host can replay with more input.

    A BaseException so that ``except Exception`` in learner code does not swallow it."""

    def __init__(self, prompt):
        super().__init__(prompt)
        self.prompt = prompt


def _input(prompt=""):
    text = "" if prompt is None else str(prompt)
    if text:
        sys.stdout.write(text)
    sys.stdout.flush()
    line = sys.stdin.readline()
    if not line:
        if _state["replay_input"]:
            raise NeedInput(text)
        raise EOFError("EOF when reading a line")
    if _echo is not None:
        try:
            _echo(line if line.endswith("\n") else line + "\n")
        except Exception:
            pass
    return line[:-1] if line.endswith("\n") else line


# --------------------------------------------------------------------------- pytest shim


class _Skipped(Exception):
    pass


class _Failed(AssertionError):
    pass


def _make_pytest_shim():
    """A tiny subset of pytest so lessons can teach the real API in the browser:
    raises, approx, fail, skip and mark.parametrize. Installed only when pytest is absent."""
    mod = types.ModuleType("pytest")
    mod.__doc__ = "SE Academy pytest shim (raises, approx, fail, skip, mark.parametrize)."

    class _RaisesContext:
        def __init__(self, expected, match=None):
            self.expected = expected
            self.match = match
            self.value = None
            self.type = None

        def __enter__(self):
            return self

        def __exit__(self, etype, value, tb):
            if etype is None:
                names = getattr(self.expected, "__name__", str(self.expected))
                raise _Failed(f"DID NOT RAISE {names}")
            if not issubclass(etype, self.expected):
                return False
            self.value, self.type = value, etype
            if self.match is not None:
                import re

                if not re.search(self.match, str(value)):
                    raise _Failed(f"Regex pattern did not match.\n Regex: {self.match!r}\n Input: {str(value)!r}")
            return True

    def raises(expected, *args, match=None, **kwargs):
        if args:
            func, rest = args[0], args[1:]
            with _RaisesContext(expected, match) as ctx:
                func(*rest, **kwargs)
            return ctx
        return _RaisesContext(expected, match)

    class _Approx:
        def __init__(self, expected, rel=None, abs=None):
            self.expected, self.rel, self.abs = expected, rel, abs

        def _close(self, a, b):
            rel = 1e-6 if self.rel is None else self.rel
            ab = 1e-12 if self.abs is None else self.abs
            return a == b or builtins.abs(a - b) <= max(rel * builtins.abs(b), ab)

        def __eq__(self, other):
            exp = self.expected
            if isinstance(exp, (list, tuple)):
                return len(exp) == len(other) and all(self._close(a, b) for a, b in zip(other, exp))
            if isinstance(exp, dict):
                return exp.keys() == other.keys() and all(self._close(other[k], exp[k]) for k in exp)
            return self._close(other, exp)

        def __repr__(self):
            return f"approx({self.expected!r})"

    def approx(expected, rel=None, abs=None):
        return _Approx(expected, rel, abs)

    def fail(msg=""):
        raise _Failed(msg)

    def skip(msg=""):
        raise _Skipped(msg)

    class _Mark:
        def parametrize(self, argnames, argvalues, ids=None):
            names = [n.strip() for n in argnames.split(",")] if isinstance(argnames, str) else list(argnames)

            def deco(fn):
                existing = getattr(fn, "_sea_params", [])
                fn._sea_params = existing + [(names, list(argvalues), ids)]
                return fn

            return deco

        def __getattr__(self, name):  # pytest.mark.slow etc.: accepted and ignored
            def deco(*a, **k):
                if len(a) == 1 and callable(a[0]) and not k:
                    return a[0]
                return lambda fn: fn

            return deco

    mod.raises = raises
    mod.approx = approx
    mod.fail = fail
    mod.skip = skip
    mod.mark = _Mark()
    mod.__sea_shim__ = True
    return mod


# --------------------------------------------------------------------------- tracebacks


def _register_source(filename, code):
    linecache.cache[filename] = (len(code), None, code.splitlines(True), filename)


def _is_user(filename):
    if filename in _state["user_files"]:
        return True
    wd = _state["workdir"]
    return bool(wd) and os.path.isabs(filename) and filename.startswith(wd + os.sep)


def _rel(filename):
    wd = _state["workdir"]
    if wd and os.path.isabs(filename) and filename.startswith(wd + os.sep):
        return filename[len(wd) + 1 :]
    return filename


def _clean_te(te, seen):
    if te is None or id(te) in seen:
        return
    seen.add(id(te))
    kept = []
    for f in te.stack:
        if _is_user(f.filename):
            _ = f.line  # load the source line before the file name is shortened
            f.filename = _rel(f.filename)
            kept.append(f)
    te.stack = traceback.StackSummary.from_list(kept)
    if getattr(te, "filename", None):
        te.filename = _rel(te.filename)
    _clean_te(te.__cause__, seen)
    _clean_te(te.__context__, seen)
    for sub in getattr(te, "exceptions", None) or []:
        _clean_te(sub, seen)


def format_exception(exc):
    """A traceback that shows only the learner's own frames (no harness / runtime frames)."""
    te = traceback.TracebackException.from_exception(exc)
    _clean_te(te, set())
    return "".join(te.format())


def _error_info(exc):
    file, line = None, None
    if isinstance(exc, SyntaxError) and exc.filename:
        file, line = _rel(exc.filename), exc.lineno
    else:
        for fs in traceback.extract_tb(exc.__traceback__):
            if _is_user(fs.filename):
                file, line = _rel(fs.filename), fs.lineno
    return {
        "type": type(exc).__name__,
        "message": str(exc),
        "file": file,
        "line": line,
        "traceback": format_exception(exc),
    }


# --------------------------------------------------------------------------- assertions


def _find_assert(filename, lineno):
    src = "".join(linecache.getlines(filename))
    if not src:
        return None
    try:
        tree = ast.parse(src)
    except SyntaxError:
        return None
    best = None
    for node in ast.walk(tree):
        if isinstance(node, ast.Assert) and node.lineno <= lineno <= (node.end_lineno or node.lineno):
            best = node
    return best


def _short_repr(value, limit=240):
    text = repr(value)
    return text if len(text) <= limit else text[: limit - 3] + "..."


def _explain_assertion(exc):
    """pytest-style message: the failing assert, with the values of both sides of a comparison.

    The two operands are evaluated a second time in the failing frame (pytest rewrites the
    assert instead). That is fine for the pure expressions tests normally compare."""
    tb = exc.__traceback__
    frame, lineno = None, None
    while tb is not None:
        if _is_user(tb.tb_frame.f_code.co_filename):
            frame, lineno = tb.tb_frame, tb.tb_lineno
        tb = tb.tb_next
    message = str(exc)
    if frame is None:
        return f"AssertionError: {message}" if message else "AssertionError"
    node = _find_assert(frame.f_code.co_filename, lineno)
    if node is None:
        return f"AssertionError: {message}" if message else "AssertionError"
    out = ["assert " + ast.unparse(node.test)]
    test = node.test
    if isinstance(test, ast.Compare) and len(test.ops) == 1:
        sides = [("left", test.left), ("right", test.comparators[0])]
        for _label, expr in sides:
            if isinstance(expr, ast.Constant):
                continue
            try:
                value = eval(compile(ast.Expression(expr), "<assert>", "eval"), frame.f_globals, frame.f_locals)
            except BaseException:
                continue
            out.append(f" +  where {ast.unparse(expr)} = {_short_repr(value)}")
    elif isinstance(test, (ast.Call, ast.Name, ast.Attribute, ast.UnaryOp)):
        target = test.operand if isinstance(test, ast.UnaryOp) else test
        try:
            value = eval(compile(ast.Expression(target), "<assert>", "eval"), frame.f_globals, frame.f_locals)
            out.append(f" +  where {ast.unparse(target)} = {_short_repr(value)}")
        except BaseException:
            pass
    if message:
        out.insert(0, f"AssertionError: {message}")
    return "\n".join(out)


# --------------------------------------------------------------------------- test runner


def _expand(name, fn):
    params = getattr(fn, "_sea_params", None)
    if not params:
        return [(name, fn, {})]
    cases = [({}, [])]
    for names, values, ids in params:
        new = []
        for kwargs, label in cases:
            for i, v in enumerate(values):
                vals = v if len(names) > 1 else (v,)
                k = dict(kwargs)
                k.update(zip(names, vals))
                case_id = ids[i] if ids and i < len(ids) else "-".join(str(x) for x in vals)
                new.append((k, label + [case_id]))
        cases = new
    return [(f"{name}[{'-'.join(label)}]", fn, kwargs) for kwargs, label in cases]


def _collect(ns):
    items = []
    for name, obj in list(ns.items()):
        if name.startswith("test") and isinstance(obj, types.FunctionType):
            items.extend(_expand(name, obj))
        elif name.startswith("Test") and isinstance(obj, type) and "__init__" not in obj.__dict__:
            for attr, member in list(vars(obj).items()):
                if attr.startswith("test") and isinstance(member, types.FunctionType):
                    for case_name, fn, kwargs in _expand(attr, member):
                        items.append((f"{name}::{case_name}", fn, dict(kwargs, __class__=obj)))
    return items


def _run_tests(ns):
    results = []
    for name, fn, kwargs in _collect(ns):
        kwargs = dict(kwargs)
        cls = kwargs.pop("__class__", None)
        buf = io.StringIO()
        t0 = time.perf_counter()
        entry = {"name": name, "passed": False}
        try:
            with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
                if cls is not None:
                    inst = cls()
                    if hasattr(inst, "setup_method"):
                        inst.setup_method(fn)
                    fn(inst, **kwargs)
                else:
                    import inspect

                    missing = [p for p in inspect.signature(fn).parameters if p not in kwargs]
                    if missing:
                        raise _Skipped(f"fixtures are not supported in the browser runner: {', '.join(missing)}")
                    fn(**kwargs)
            entry["passed"] = True
        except _Skipped as e:
            entry["skipped"] = True
            entry["passed"] = True
            entry["message"] = f"skipped: {e}" if str(e) else "skipped"
        except AssertionError as e:
            entry["message"] = _explain_assertion(e)
        except (KeyboardInterrupt, NeedInput):
            raise
        except BaseException as e:  # noqa: BLE001 - a test must never stop the run
            entry["message"] = format_exception(e).rstrip()
        entry["duration_ms"] = round((time.perf_counter() - t0) * 1000, 2)
        output = buf.getvalue()
        if output:
            entry["output"] = output
        results.append(entry)
    return results


# --------------------------------------------------------------------------- run


def _seed_value(seed):
    s = str(seed).strip()
    try:
        return int(s)
    except ValueError:
        return s


def _prepare_workdir(workdir, files):
    os.makedirs(workdir, exist_ok=True)
    for entry in os.listdir(workdir):
        path = os.path.join(workdir, entry)
        if os.path.isdir(path) and not os.path.islink(path):
            shutil.rmtree(path, ignore_errors=True)
        else:
            try:
                os.remove(path)
            except OSError:
                pass
    for name, content in files.items():
        path = os.path.join(workdir, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(content)


def run(request):
    workdir = os.path.abspath(request.get("workdir") or os.path.join(os.getcwd(), "sea-work"))
    files = dict(request.get("files") or {})
    entry = request.get("entry") or next(iter(files), "main.py")
    mode = request.get("mode") or "run"
    setup = request.get("setup")
    if setup and setup.get("code") is not None:
        files.setdefault(f"{setup['name']}.py", setup["code"])

    _state["workdir"] = workdir
    _state["user_files"] = {entry, f"{setup['name']}.py" if setup else entry, "test_solution.py"}
    _state["replay_input"] = bool(request.get("replay_input"))
    _prepare_workdir(workdir, files)

    old_cwd = os.getcwd()
    old_path = list(sys.path)
    old_input = builtins.input
    before = set(sys.modules)
    added_pytest = False
    result = {"status": "ok", "exit_code": 0}
    t0 = time.perf_counter()
    try:
        os.chdir(workdir)
        sys.path.insert(0, workdir)
        builtins.input = _input
        if "pytest" not in sys.modules:
            try:
                import pytest  # noqa: F401
            except ImportError:
                sys.modules["pytest"] = _make_pytest_shim()
                added_pytest = True
        if request.get("seed") not in (None, ""):
            random.seed(_seed_value(request["seed"]))

        ns = {"__name__": "__main__" if mode == "run" else os.path.splitext(entry)[0], "__file__": os.path.join(workdir, entry), "__builtins__": builtins}
        if setup and setup.get("code") is not None:
            _register_source(f"{setup['name']}.py", setup["code"])
            exec(compile(setup["code"], f"{setup['name']}.py", "exec"), ns)
        code = files.get(entry, "")
        _register_source(entry, code)
        exec(compile(code, entry, "exec"), ns)
        if mode == "test":
            if request.get("tests"):
                _register_source("test_solution.py", request["tests"])
                exec(compile(request["tests"], "test_solution.py", "exec"), ns)
            result["tests"] = _run_tests(ns)
    except NeedInput as e:
        result = {"status": "need-input", "exit_code": 0, "prompt": e.prompt}
    except KeyboardInterrupt:
        sys.stderr.write("KeyboardInterrupt: execution was stopped\n")
        result = {"status": "interrupted", "exit_code": 130}
    except SystemExit as e:
        code = e.code
        if code is None or code == 0:
            result = {"status": "ok", "exit_code": 0}
        elif isinstance(code, int):
            result = {"status": "exit", "exit_code": code}
        else:
            sys.stderr.write(f"{code}\n")
            result = {"status": "exit", "exit_code": 1}
    except BaseException as e:  # noqa: BLE001 - every learner error is reported, never raised
        info = _error_info(e)
        sys.stderr.write(info["traceback"])
        result = {"status": "error", "exit_code": 1, "error": info}
    finally:
        try:
            sys.stdout.flush()
            sys.stderr.flush()
        except Exception:
            pass
        builtins.input = old_input
        sys.path[:] = old_path
        try:
            os.chdir(old_cwd)
        except OSError:
            pass
        for name in set(sys.modules) - before:
            mod = sys.modules.get(name)
            file = getattr(mod, "__file__", None) or ""
            if (added_pytest and name == "pytest") or file.startswith(workdir + os.sep):
                sys.modules.pop(name, None)
    result["duration_ms"] = round((time.perf_counter() - t0) * 1000, 2)
    return result
