/**
 * Interactive knowledge graph (SPEC 9.7): every planned lesson as a node, prerequisite and
 * related edges, stage or mastery coloring, search, zoom/pan, suggested learning paths and
 * click-to-open. Layout is computed at build time (src/lib/graph/layout.ts); this island only
 * draws and navigates. Owner: discover.
 *
 * Mouse / touch: drag to pan, wheel or pinch to zoom, click a node to select it, click it again
 * (or double-click) to open the lesson. Keyboard (canvas focused): arrows pan, + / - zoom,
 * 0 fits, Enter opens the selection, Escape clears it, "/" focuses the search box. Every node
 * is also reachable without a pointer through search and the detail panel's link lists.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ArrowRight, Check, Crosshair, Maximize2, Minus, Plus, Route, Search, X } from 'lucide-react';
import { adjacency, ancestors, descendants, learningPath, searchNodes, unpackGraph, type GraphNode, type KnowledgeGraph as KG, type PackedGraph } from '../../../lib/graph';
import { boundsOf, centerOn, fitBox, hitTest, lerpCamera, zoomAt, type Camera } from '../../../lib/graph/view';
import { draw, masteryBucket, MASTERY_BUCKET_LABELS, readPalette, type ColorMode, type MasteryBucket, type Palette } from './render';

interface Props {
  dataUrl: string;
  curriculumHref: string;
}

type Load = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; graph: KG };

const STATUS_LABEL = { missing: 'Not yet written', draft: 'Draft', complete: 'Written' } as const;

function reducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function formatMinutes(m: number): string {
  if (m < 60) return `${m} min`;
  const h = m / 60;
  return `${h >= 10 ? Math.round(h) : Math.round(h * 10) / 10} h`;
}

export default function KnowledgeGraph({ dataUrl, curriculumHref }: Props) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [mode, setMode] = useState<ColorMode>('stage');
  const [showRelated, setShowRelated] = useState(true);
  const [stageFilter, setStageFilter] = useState<number | null>(null);
  const [selected, setSelected] = useState(-1);
  const [hovered, setHovered] = useState(-1);
  const [mastery, setMastery] = useState<Map<string, MasteryBucket>>(new Map());
  const [masteryLoaded, setMasteryLoaded] = useState(false);
  const [query, setQuery] = useState('');
  const [searchActive, setSearchActive] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tooltip, setTooltip] = useState<{ x: number; y: number; i: number } | null>(null);
  const [skipKnown, setSkipKnown] = useState(false);
  const [pathExpanded, setPathExpanded] = useState(false);
  useEffect(() => setPathExpanded(false), [selected]);

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<Camera>({ k: 1, x: 0, y: 0 });
  const sizeRef = useRef({ w: 0, h: 0 });
  const paletteRef = useRef<Palette | null>(null);
  const frameRef = useRef(0);
  const animRef = useRef(0);
  const [, setTick] = useState(0);

  // ---------------------------------------------------------------- data
  useEffect(() => {
    let alive = true;
    fetch(dataUrl)
      .then((r) => (r.ok ? (r.json() as Promise<PackedGraph>) : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((p) => alive && setLoad({ status: 'ready', graph: unpackGraph(p) }))
      .catch((e: unknown) => alive && setLoad({ status: 'error', message: e instanceof Error ? e.message : String(e) }));
    return () => {
      alive = false;
    };
  }, [dataUrl]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (typeof indexedDB === 'undefined') return;
        const { getDB } = await import('../../../lib/db');
        const rows = (await getDB().table('progress').toArray()) as { lessonId: string; level?: string }[];
        if (alive) setMastery(new Map(rows.map((r) => [r.lessonId, masteryBucket(r.level)])));
      } catch {
        /* no local data: everything shows as not started */
      } finally {
        if (alive) setMasteryLoaded(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const graph = load.status === 'ready' ? load.graph : null;
  const adj = useMemo(() => (graph ? adjacency(graph.edges) : null), [graph]);
  const index = useMemo(() => new Map(graph?.nodes.map((n, i) => [n.id, i]) ?? []), [graph]);
  const edgesIdx = useMemo(() => graph?.edges.map((e) => ({ s: index.get(e.source)!, t: index.get(e.target)!, kind: e.kind })) ?? [], [graph, index]);

  // Emphasis for the selected (or hovered, when nothing is selected) node.
  const focusIdx = selected >= 0 ? selected : -1;
  const emphasis = useMemo(() => {
    if (!graph || !adj || focusIdx < 0) return null;
    const id = graph.nodes[focusIdx]!.id;
    const e = new Uint8Array(graph.nodes.length);
    for (const a of ancestors(adj, id)) e[index.get(a)!] = 1;
    // Descendants are listed in the panel; on the map only direct dependents are lit, or a
    // long chain would light up a whole stage.
    for (const n of [...(adj.prereqs.get(id) ?? []), ...(adj.dependents.get(id) ?? []), ...(showRelated ? (adj.related.get(id) ?? []) : [])]) e[index.get(n)!] = 2;
    e[focusIdx] = 2;
    return e;
  }, [graph, adj, index, focusIdx, showRelated]);

  // ---------------------------------------------------------------- drawing
  // The latest view state lives in a ref so a frame scheduled earlier never draws stale state.
  const viewRef = useRef({ graph, edgesIdx, mode, mastery, showRelated, hovered, selected, emphasis, stageFilter });
  viewRef.current = { graph, edgesIdx, mode, mastery, showRelated, hovered, selected, emphasis, stageFilter };

  const requestDraw = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      const v = viewRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx || !v.graph) return;
      paletteRef.current ??= readPalette();
      draw(ctx, {
        nodes: v.graph.nodes,
        edges: v.edgesIdx,
        stages: v.graph.stages,
        camera: cameraRef.current,
        width: sizeRef.current.w,
        height: sizeRef.current.h,
        dpr: window.devicePixelRatio || 1,
        palette: paletteRef.current,
        mode: v.mode,
        mastery: v.mastery,
        showRelated: v.showRelated,
        hovered: v.hovered,
        selected: v.selected,
        emphasis: v.emphasis,
        stageFilter: v.stageFilter,
      });
    });
  }, []);

  useEffect(() => requestDraw(), [requestDraw, graph, edgesIdx, mode, mastery, showRelated, hovered, selected, emphasis, stageFilter]);

  const setCamera = useCallback(
    (next: Camera, animate = false) => {
      cancelAnimationFrame(animRef.current);
      if (!animate || reducedMotion()) {
        cameraRef.current = next;
        requestDraw();
        setTick((t) => t + 1);
        return;
      }
      const from = cameraRef.current;
      const t0 = performance.now();
      const dur = 320;
      const step = (now: number) => {
        const t = Math.min(1, (now - t0) / dur);
        cameraRef.current = lerpCamera(from, next, t);
        requestDraw();
        if (t < 1) animRef.current = requestAnimationFrame(step);
        else setTick((x) => x + 1);
      };
      animRef.current = requestAnimationFrame(step);
    },
    [requestDraw],
  );

  /** The camera set by the last automatic fit; while it is untouched, resizes re-fit the view. */
  const autoFit = useRef<Camera | null>(null);

  const fitTo = useCallback(
    (nodes: { x: number; y: number }[], animate = true) => {
      const box = boundsOf(nodes, 30);
      const { w, h } = sizeRef.current;
      if (box && w && h) setCamera(fitBox(box, w, h, 16, 2.2), animate);
    },
    [setCamera],
  );

  const fitAll = useCallback(
    (animate = true) => {
      if (!graph) return;
      const nodes = stageFilter === null ? graph.nodes : graph.nodes.filter((n) => n.stage === stageFilter);
      // Fit the whole stage halos (not only the nodes) plus the label space above each one, so
      // clusters at the left and right edges are not cut off on narrow screens.
      const halos = graph.stages
        .filter((s) => s.r && (stageFilter === null || s.number === stageFilter))
        .flatMap((s) => [
          { x: s.x - s.r, y: s.y - s.r - 24 },
          { x: s.x + s.r, y: s.y + s.r },
        ]);
      fitTo([...nodes, ...halos], animate);
      autoFit.current = cameraRef.current;
    },
    [graph, stageFilter, fitTo],
  );

  const fitAllRef = useRef(fitAll);
  fitAllRef.current = fitAll;

  // Canvas sizing (CSS pixels * devicePixelRatio).
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    let first = true;
    const ro = new ResizeObserver(() => {
      const rect = wrap.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      sizeRef.current = { w: rect.width, h: rect.height };
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      if (first && graph) {
        first = false;
        const fromHash = selectFromHash();
        if (!fromHash) fitAll(false);
      } else if (graph && autoFit.current && cameraRef.current === autoFit.current) {
        fitAllRef.current(false); // the learner has not panned or zoomed: keep the whole graph in view
      }
      requestDraw();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph]);

  // Re-theme: tokens change with data-theme and with the OS scheme.
  useEffect(() => {
    const refresh = () => {
      paletteRef.current = null;
      requestDraw();
    };
    const mo = new MutationObserver(refresh);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class', 'style'] });
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', refresh);
    window.addEventListener('sea:prefs-change', refresh);
    return () => {
      mo.disconnect();
      mq.removeEventListener('change', refresh);
      window.removeEventListener('sea:prefs-change', refresh);
    };
  }, [requestDraw]);

  // ---------------------------------------------------------------- selection
  const select = useCallback(
    (i: number, opts: { center?: boolean; updateHash?: boolean } = {}) => {
      setSelected(i);
      if (!graph) return;
      if (opts.updateHash !== false) {
        const url = new URL(window.location.href);
        url.hash = i >= 0 ? `lesson=${graph.nodes[i]!.id}` : '';
        history.replaceState(null, '', url.hash ? url : url.pathname + url.search);
      }
      if (i >= 0 && opts.center) {
        const n = graph.nodes[i]!;
        const { w, h } = sizeRef.current;
        setCamera(centerOn(n.x, n.y, w, h, Math.max(cameraRef.current.k, 1.6)), true);
      }
    },
    [graph, setCamera],
  );

  function selectFromHash(): boolean {
    if (!graph) return false;
    const m = /lesson=([^&]+)/.exec(window.location.hash);
    const i = m ? index.get(decodeURIComponent(m[1]!)) : undefined;
    if (i === undefined) return false;
    const n = graph.nodes[i]!;
    setSelected(i);
    const { w, h } = sizeRef.current;
    setCamera(centerOn(n.x, n.y, w, h, 1.6), false);
    return true;
  }

  const openNode = useCallback(
    (i: number, newTab = false) => {
      const n = graph?.nodes[i];
      if (!n) return;
      if (newTab) window.open(n.href, '_blank', 'noopener');
      else window.location.assign(n.href);
    },
    [graph],
  );

  // ---------------------------------------------------------------- pointer
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number; cam: Camera; moved: boolean; pinch?: { d: number; k: number } } | null>(null);

  const localPoint = (e: { clientX: number; clientY: number }) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const nodeAt = (x: number, y: number) =>
    graph ? hitTest(cameraRef.current, graph.nodes, x, y, Math.max(9, 5 * Math.min(cameraRef.current.k, 2.2)), (i) => stageFilter !== null && graph.nodes[i]!.stage !== stageFilter) : -1;

  function onPointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const p = localPoint(e);
    pointers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);
    cancelAnimationFrame(animRef.current);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      drag.current = { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, cam: cameraRef.current, moved: true, pinch: { d: Math.hypot(a!.x - b!.x, a!.y - b!.y), k: cameraRef.current.k } };
    } else {
      drag.current = { x: p.x, y: p.y, cam: cameraRef.current, moved: false };
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const p = localPoint(e);
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, p);
    const d = drag.current;
    if (d?.pinch && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const mx = (a!.x + b!.x) / 2;
      const my = (a!.y + b!.y) / 2;
      const base = { k: d.cam.k, x: d.cam.x + (mx - d.x), y: d.cam.y + (my - d.y) };
      cameraRef.current = zoomAt(base, (d.pinch.k * (dist / d.pinch.d)) / d.cam.k, mx, my);
      requestDraw();
      return;
    }
    if (d && pointers.current.has(e.pointerId)) {
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      if (!d.moved && Math.hypot(dx, dy) > 4) d.moved = true;
      if (d.moved) {
        cameraRef.current = { ...d.cam, x: d.cam.x + dx, y: d.cam.y + dy };
        setTooltip(null);
        requestDraw();
      }
      return;
    }
    if (e.pointerType === 'mouse') {
      const i = nodeAt(p.x, p.y);
      if (i !== hovered) setHovered(i);
      setTooltip(i >= 0 ? { x: p.x, y: p.y, i } : null);
    }
  }

  function onPointerUp(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = drag.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size > 0) {
      // Pinch ended with one finger left: continue as a pan from here.
      const [rest] = [...pointers.current.values()];
      drag.current = { x: rest!.x, y: rest!.y, cam: cameraRef.current, moved: true };
      return;
    }
    drag.current = null;
    setTick((t) => t + 1);
    if (!d || d.moved) return;
    const p = localPoint(e);
    const i = nodeAt(p.x, p.y);
    if (i < 0) {
      select(-1);
      return;
    }
    if (i === selected && e.pointerType !== 'touch') openNode(i, e.metaKey || e.ctrlKey);
    else select(i);
  }

  // Wheel zoom needs a non-passive listener to prevent page scroll.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      cancelAnimationFrame(animRef.current);
      cameraRef.current = zoomAt(cameraRef.current, Math.exp(-delta * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX - rect.left, e.clientY - rect.top);
      setTooltip(null);
      requestDraw();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [requestDraw]);

  // ---------------------------------------------------------------- keyboard
  function zoomBy(f: number) {
    const { w, h } = sizeRef.current;
    setCamera(zoomAt(cameraRef.current, f, w / 2, h / 2), true);
  }

  function onCanvasKey(e: ReactKeyboardEvent<HTMLCanvasElement>) {
    const step = 60;
    const c = cameraRef.current;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => setCamera({ ...c, x: c.x + step }),
      ArrowRight: () => setCamera({ ...c, x: c.x - step }),
      ArrowUp: () => setCamera({ ...c, y: c.y + step }),
      ArrowDown: () => setCamera({ ...c, y: c.y - step }),
      '+': () => zoomBy(1.4),
      '=': () => zoomBy(1.4),
      '-': () => zoomBy(1 / 1.4),
      '0': () => fitAll(),
      Enter: () => selected >= 0 && openNode(selected, e.metaKey || e.ctrlKey),
      Escape: () => select(-1),
      '/': () => searchRef.current?.focus(),
    };
    const fn = keys[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  }

  // ---------------------------------------------------------------- search
  const results = useMemo(() => (graph && query.trim() ? searchNodes(graph.nodes, query, 8) : []), [graph, query]);
  function chooseResult(n: GraphNode) {
    const i = index.get(n.id);
    if (i === undefined) return;
    if (stageFilter !== null && n.stage !== stageFilter) setStageFilter(null);
    select(i, { center: true });
    setQuery('');
    setSearchOpen(false);
  }
  function onSearchKey(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSearchOpen(true);
      setSearchActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSearchActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const r = results[searchActive];
      if (r) chooseResult(r);
    } else if (e.key === 'Escape') {
      if (query) {
        e.preventDefault();
        setQuery('');
      }
      setSearchOpen(false);
    }
  }

  // Stage filter zooms to that stage.
  const firstFilter = useRef(true);
  useEffect(() => {
    if (firstFilter.current) {
      firstFilter.current = false;
      return;
    }
    fitAll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageFilter]);

  // ---------------------------------------------------------------- derived panel data
  const sel = graph && selected >= 0 ? graph.nodes[selected]! : null;
  const orderOf = useCallback((id: string) => index.get(id) ?? 0, [index]);
  const known = useCallback((id: string) => mastery.get(id) === 'mastered' || mastery.get(id) === 'practiced', [mastery]);
  const panel = useMemo(() => {
    if (!sel || !adj || !graph) return null;
    const byId = (id: string) => graph.nodes[index.get(id)!]!;
    const sortByOrder = (ids: string[]) => [...ids].sort((a, b) => orderOf(a) - orderOf(b)).map(byId);
    const path = learningPath(adj, sel.id, orderOf, skipKnown ? known : () => false).map(byId);
    return {
      prereqs: sortByOrder(adj.prereqs.get(sel.id) ?? []),
      dependents: sortByOrder(adj.dependents.get(sel.id) ?? []),
      related: sortByOrder(adj.related.get(sel.id) ?? []),
      path,
      pathMinutes: path.filter((n) => n.id !== sel.id).reduce((a, n) => a + n.minutes, 0),
      unlocks: descendants(adj, sel.id).size,
    };
  }, [sel, adj, graph, index, orderOf, skipKnown, known]);

  const stats = useMemo(() => {
    if (!graph) return null;
    const stageOf = new Map(graph.nodes.map((n) => [n.id, n.stage]));
    return {
      lessons: graph.nodes.length,
      written: graph.nodes.filter((n) => n.status !== 'missing').length,
      prereq: graph.edges.filter((e) => e.kind === 'prereq').length,
      related: graph.edges.filter((e) => e.kind === 'related').length,
      cross: graph.edges.filter((e) => e.kind === 'prereq' && stageOf.get(e.source) !== stageOf.get(e.target)).length,
      practiced: [...mastery.values()].filter((b) => b !== 'none').length,
    };
  }, [graph, mastery]);

  const nodeButton = (n: GraphNode, extra?: ReactNode) => (
    <button type="button" className="kg-node-link" onClick={() => select(index.get(n.id)!, { center: true })} data-stage={n.stage}>
      <span className="kg-dot" data-hollow={n.status === 'missing' || undefined} aria-hidden="true" />
      <span className="kg-node-link-title">{n.title}</span>
      <span className="kg-node-link-code">{n.code}</span>
      {extra}
    </button>
  );

  // ---------------------------------------------------------------- render
  const tip = tooltip && graph ? graph.nodes[tooltip.i] : null;
  const tipPos = tooltip ? { left: Math.min(tooltip.x + 14, sizeRef.current.w - 260), top: Math.max(8, tooltip.y - 10) } : null;

  return (
    <div className="kg">
      <div className="kg-stage">
        <div className="kg-toolbar" role="toolbar" aria-label="Graph controls">
          <div className="kg-search">
            <Search size={15} strokeWidth={1.75} className="kg-search-icon" aria-hidden />
            <input
              ref={searchRef}
              className="kg-search-input"
              type="text"
              placeholder="Find a lesson…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSearchActive(0);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
              onKeyDown={onSearchKey}
              role="combobox"
              aria-label="Find a lesson in the graph"
              aria-expanded={searchOpen && results.length > 0}
              aria-controls="kg-search-results"
              aria-activedescendant={searchOpen && results[searchActive] ? `kg-sr-${searchActive}` : undefined}
              aria-autocomplete="list"
              disabled={!graph}
            />
            {searchOpen && results.length > 0 && (
              <ul id="kg-search-results" role="listbox" className="kg-search-results" aria-label="Matching lessons">
                {results.map((n, i) => (
                  <li
                    key={n.id}
                    id={`kg-sr-${i}`}
                    role="option"
                    aria-selected={i === searchActive}
                    data-stage={n.stage}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseMove={() => setSearchActive(i)}
                    onClick={() => chooseResult(n)}
                  >
                    <span className="kg-dot" data-hollow={n.status === 'missing' || undefined} aria-hidden="true" />
                    <span className="kg-sr-title">{n.title}</span>
                    <span className="kg-sr-code">{n.code}</span>
                  </li>
                ))}
              </ul>
            )}
            {searchOpen && query.trim() && results.length === 0 && graph && <p className="kg-search-empty">No lesson matches “{query.trim()}”.</p>}
          </div>
          <div className="segmented" role="group" aria-label="Color nodes by">
            <button type="button" aria-pressed={mode === 'stage'} onClick={() => setMode('stage')}>
              Stage
            </button>
            <button type="button" aria-pressed={mode === 'mastery'} onClick={() => setMode('mastery')}>
              Mastery
            </button>
          </div>
          <label className="kg-select-wrap">
            <span className="sr-only">Stage filter</span>
            <select className="select kg-select" value={stageFilter ?? ''} onChange={(e) => setStageFilter(e.target.value === '' ? null : Number(e.target.value))} disabled={!graph}>
              <option value="">All stages</option>
              {graph?.stages.map((s) => (
                <option key={s.number} value={s.number}>
                  Stage {s.number} · {s.shortTitle}
                </option>
              ))}
            </select>
          </label>
          <label className="kg-check">
            <input type="checkbox" checked={showRelated} onChange={(e) => setShowRelated(e.target.checked)} />
            Related links
          </label>
        </div>

        <div ref={wrapRef} className="kg-canvas-wrap" data-state={load.status}>
          <canvas
            ref={canvasRef}
            className="kg-canvas"
            tabIndex={0}
            role="application"
            aria-roledescription="knowledge graph"
            aria-label={`Knowledge graph of ${graph?.nodes.length ?? ''} lessons. Arrow keys pan, plus and minus zoom, 0 fits the view, Enter opens the selected lesson, Escape clears the selection. Use the search box or the panel's lists to move between lessons.`}
            aria-describedby="kg-live"
            data-hovering={hovered >= 0 || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={(e) => {
              pointers.current.delete(e.pointerId);
              drag.current = null;
            }}
            onPointerLeave={() => {
              if (!drag.current) {
                setHovered(-1);
                setTooltip(null);
              }
            }}
            onDoubleClick={(e) => {
              const p = localPoint(e);
              const i = nodeAt(p.x, p.y);
              if (i >= 0) openNode(i);
              else zoomBy(1.6);
            }}
            onKeyDown={onCanvasKey}
          />
          {load.status === 'loading' && (
            <div className="kg-overlay" aria-live="polite">
              <span className="skeleton kg-skeleton" />
              <span>Loading the map of 700+ lessons…</span>
            </div>
          )}
          {load.status === 'error' && (
            <div className="kg-overlay" role="alert">
              <strong>The graph data could not be loaded.</strong>
              <span>{load.message}. Reload the page; if you are offline, open the graph once while online so it is cached.</span>
            </div>
          )}
          {tip && tipPos && (
            <div className="kg-tooltip" data-stage={tip.stage} style={{ '--tx': `${tipPos.left}px`, '--ty': `${tipPos.top}px` } as CSSProperties} aria-hidden="true">
              <span className="kg-tooltip-meta">
                <span className="kg-dot" data-hollow={tip.status === 'missing' || undefined} />
                {tip.code} · {tip.moduleTitle}
              </span>
              <span className="kg-tooltip-title">{tip.title}</span>
              <span className="kg-tooltip-hint">{tooltip!.i === selected ? 'Click again to open' : 'Click to select'}</span>
            </div>
          )}
          <div className="kg-zoom" role="group" aria-label="Zoom">
            <button type="button" className="icon-btn" onClick={() => zoomBy(1.4)} aria-label="Zoom in" title="Zoom in (+)">
              <Plus size={16} strokeWidth={1.75} aria-hidden />
            </button>
            <button type="button" className="icon-btn" onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom out" title="Zoom out (-)">
              <Minus size={16} strokeWidth={1.75} aria-hidden />
            </button>
            <button type="button" className="icon-btn" onClick={() => fitAll()} aria-label="Fit to view" title="Fit (0)">
              <Maximize2 size={15} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
          <div className="kg-legend" aria-label="Legend">
            {mode === 'stage' ? (
              <>
                <span className="kg-legend-item">
                  <span className="kg-dot kg-dot-neutral" aria-hidden="true" />
                  Written
                </span>
                <span className="kg-legend-item">
                  <span className="kg-dot kg-dot-neutral" data-hollow aria-hidden="true" />
                  Not yet written
                </span>
              </>
            ) : (
              (Object.keys(MASTERY_BUCKET_LABELS) as MasteryBucket[]).map((b) => (
                <span key={b} className="kg-legend-item">
                  <span className="kg-dot" data-mastery={b} data-hollow={b === 'none' || undefined} aria-hidden="true" />
                  {MASTERY_BUCKET_LABELS[b]}
                </span>
              ))
            )}
            <span className="kg-legend-item">
              <span className="kg-line" aria-hidden="true" />
              Prerequisite
            </span>
            {showRelated && (
              <span className="kg-legend-item">
                <span className="kg-line" data-dashed aria-hidden="true" />
                Related
              </span>
            )}
          </div>
        </div>
      </div>

      <aside className="kg-panel" aria-label={sel ? `Details: ${sel.title}` : 'Graph overview'}>
        <p id="kg-live" className="sr-only" aria-live="polite">
          {sel ? `Selected ${sel.code} ${sel.title}. ${STATUS_LABEL[sel.status]}. ${panel?.prereqs.length ?? 0} prerequisites, unlocks ${panel?.unlocks ?? 0} lessons.` : ''}
        </p>
        {sel && panel ? (
          <div className="kg-detail" data-stage={sel.stage}>
            <div className="kg-detail-head">
              <p className="eyebrow kg-eyebrow">
                Stage {sel.stage} · {sel.moduleTitle}
              </p>
              <button type="button" className="icon-btn kg-close" onClick={() => select(-1)} aria-label="Clear selection">
                <X size={16} strokeWidth={1.75} aria-hidden />
              </button>
            </div>
            <h2 className="kg-title">{sel.title}</h2>
            <div className="kg-badges">
              <span className="badge badge-outline kg-code">{sel.code}</span>
              <span className={`badge ${sel.status === 'complete' ? 'badge-success' : sel.status === 'draft' ? 'badge-warning' : 'badge-outline'}`}>{STATUS_LABEL[sel.status]}</span>
              {sel.awareness && <span className="badge badge-outline">Awareness</span>}
              <span className="badge badge-outline">{formatMinutes(sel.minutes)}</span>
              {masteryLoaded && mastery.get(sel.id) && mastery.get(sel.id) !== 'none' && <span className="badge badge-info">{MASTERY_BUCKET_LABELS[mastery.get(sel.id)!]}</span>}
            </div>
            <div className="kg-actions">
              <a className="btn btn-primary btn-sm" href={sel.href}>
                {sel.status === 'missing' ? 'Open lesson page' : 'Open lesson'}
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden />
              </a>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => select(selected, { center: true })}>
                <Crosshair size={14} strokeWidth={1.75} aria-hidden />
                Center
              </button>
            </div>

            <section className="kg-section" aria-labelledby="kg-path-h">
              <div className="kg-section-head">
                <h3 id="kg-path-h">
                  <Route size={14} strokeWidth={1.75} aria-hidden /> Learning path
                </h3>
                <span className="kg-section-meta">
                  {panel.path.length - 1 === 0 ? 'No prerequisites' : `${panel.path.length - 1} before · ${formatMinutes(panel.pathMinutes)}`}
                </span>
              </div>
              {mastery.size > 0 && (
                <label className="kg-check kg-check-sm">
                  <input type="checkbox" checked={skipKnown} onChange={(e) => setSkipKnown(e.target.checked)} />
                  Hide lessons I have practiced
                </label>
              )}
              {panel.path.length > 1 ? (
                <ol className="kg-path">
                  {(pathExpanded || panel.path.length <= 12 ? panel.path : panel.path.slice(-9)).map((n, i) => (
                    <li key={n.id} data-current={n.id === sel.id || undefined}>
                      {i === 0 && !pathExpanded && panel.path.length > 12 && (
                        <button type="button" className="kg-path-more" onClick={() => setPathExpanded(true)}>
                          Show {panel.path.length - 9} earlier lessons
                        </button>
                      )}
                      {n.id === sel.id ? (
                        <span className="kg-node-link" data-stage={n.stage} aria-current="step">
                          <span className="kg-dot" data-hollow={n.status === 'missing' || undefined} aria-hidden="true" />
                          <span className="kg-node-link-title">{n.title}</span>
                          <span className="kg-node-link-code">{n.code}</span>
                        </span>
                      ) : (
                        nodeButton(n, mastery.get(n.id) === 'mastered' ? <Check size={13} className="kg-known" aria-label="mastered" /> : null)
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="kg-empty">This lesson is a starting point: nothing in the academy has to come first.</p>
              )}
            </section>

            {(
              [
                ['Prerequisites', panel.prereqs, 'None: this lesson starts a chain.'],
                [`Unlocks${panel.unlocks > panel.dependents.length ? ` (${panel.unlocks} downstream)` : ''}`, panel.dependents, 'Nothing builds on this lesson directly yet.'],
                ['Related', panel.related, 'No lateral links yet. They come from written lessons.'],
              ] as const
            ).map(([title, list, empty]) => (
              <section key={title} className="kg-section">
                <div className="kg-section-head">
                  <h3>{title}</h3>
                  <span className="kg-section-meta">{list.length}</span>
                </div>
                {list.length ? (
                  <ul className="kg-list">
                    {list.map((n) => (
                      <li key={n.id}>{nodeButton(n)}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="kg-empty">{empty}</p>
                )}
              </section>
            ))}
          </div>
        ) : (
          <div className="kg-overview">
            <h2 className="kg-title">Every lesson, and what it builds on</h2>
            <p className="kg-lede">Each dot is a lesson. Arrows run from a prerequisite to the lesson that needs it. Select a lesson to see its learning path and what it unlocks.</p>
            {stats && (
              <dl className="kg-stats">
                <div>
                  <dt>Lessons</dt>
                  <dd>{stats.lessons}</dd>
                </div>
                <div>
                  <dt>Written</dt>
                  <dd>{stats.written}</dd>
                </div>
                <div>
                  <dt>Prerequisite links</dt>
                  <dd>{stats.prereq}</dd>
                </div>
                <div>
                  <dt>Cross-stage links</dt>
                  <dd>{stats.cross}</dd>
                </div>
              </dl>
            )}
            {mode === 'mastery' && masteryLoaded && stats?.practiced === 0 && (
              <p className="kg-empty kg-notice" role="status">No progress recorded on this device yet. Mastery colors appear as you complete quizzes, exercises and reviews.</p>
            )}
            {graph && (
              <section className="kg-section">
                <div className="kg-section-head">
                  <h3>Stages</h3>
                </div>
                <ul className="kg-list">
                  {graph.stages.map((s) => (
                    <li key={s.number}>
                      <button type="button" className="kg-node-link" data-stage={s.number} aria-pressed={stageFilter === s.number} onClick={() => setStageFilter(stageFilter === s.number ? null : s.number)}>
                        <span className="kg-dot" aria-hidden="true" />
                        <span className="kg-node-link-title">{s.shortTitle}</span>
                        <span className="kg-node-link-code">{graph.nodes.filter((n) => n.stage === s.number).length}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className="kg-section kg-help">
              <h3>How to use it</h3>
              <ul>
                <li>Drag to pan; scroll or pinch to zoom.</li>
                <li>Click a lesson to select it; click it again to open it.</li>
                <li>
                  Keyboard: focus the map, then use arrows, <kbd className="kbd">+</kbd> <kbd className="kbd">-</kbd> and <kbd className="kbd">0</kbd>.
                </li>
              </ul>
              <a className="link kg-alt" href={curriculumHref}>
                Prefer a list? Open the curriculum
                <ArrowRight size={12} strokeWidth={1.75} aria-hidden />
              </a>
            </section>
          </div>
        )}
      </aside>
    </div>
  );
}

