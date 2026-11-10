/**
 * Code playground (SPEC Part 5 §5): Python / SQL / TypeScript editor with projects of several
 * files saved locally (IndexedDB via src/lib/runners/playground-store.ts), output console,
 * stdin, readable errors, pytest-style `test_*` runner, example projects, and download as a
 * file or a .zip. "Open in playground" links from lesson cells arrive as #open=… fragments.
 * Owner: runners.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Check,
  Download,
  FilePlus2,
  FileCode2,
  FlaskConical,
  FolderPlus,
  Loader2,
  Pencil,
  Play,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { RunLang } from '../../../lib/runners/types';
import type { SeedInfo } from '../../../lib/runners/seeds';
import { decodeSnippet, EXT, langOfFile } from '../../../lib/runners/share';
import { makeFile, openPlaygroundStore, uniqueName, validateFileName, type PlaygroundFile, type PlaygroundStore } from '../../../lib/runners/playground-store';
import CodeEditor from '../editor/CodeEditor';
import Console from '../Console';
import TestResults from '../TestResults';
import { useRunner } from '../useRunner';
import { EXAMPLES, type ExampleProject } from './examples';
import '../runners.css';
import './playground.css';

const LANG_LABEL: Record<RunLang, string> = { python: 'Python', sql: 'SQL', ts: 'TypeScript' };
const DEFAULT_PROJECT = 'My project';
const SEED_RE = /^--\s*seed:\s*([\w-]+)\s*$/m;
const LAST_KEY = 'sea:playground:last';

interface Props {
  runtimeBase: string;
  seeds: SeedInfo[];
}

type SaveState = 'saved' | 'saving' | 'error';
type Tab = 'output' | 'tests' | 'input';

function readLast(): { project?: string; file?: string } {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') as { project?: string; file?: string };
  } catch {
    return {};
  }
}
function writeLast(v: { project: string; file?: string }) {
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify(v));
  } catch {
    /* per-viewer convenience only */
  }
}

function download(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';

function filesFromExample(ex: ExampleProject, folder: string): PlaygroundFile[] {
  return ex.files.map((f) => {
    const lang = langOfFile(f.name) ?? ex.lang;
    const content = lang === 'sql' && ex.seed && !SEED_RE.test(f.content) ? `-- seed: ${ex.seed}\n${f.content}` : f.content;
    return makeFile(folder, f.name, lang, content);
  });
}

export default function Playground({ runtimeBase, seeds }: Props) {
  const [store, setStore] = useState<PlaygroundStore | null>(null);
  const [files, setFiles] = useState<PlaygroundFile[]>([]);
  const [project, setProject] = useState<string>(DEFAULT_PROJECT);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [save, setSave] = useState<SaveState>('saved');
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('output');
  const [stdinText, setStdinText] = useState('');
  const [creating, setCreating] = useState<null | { kind: 'file' | 'project' | 'rename-project' | 'rename-file'; value: string; error?: string }>(null);
  const [confirmDelete, setConfirmDelete] = useState<null | { kind: 'file' | 'project'; id: string }>(null);
  const [lastMode, setLastMode] = useState<'run' | 'test'>('run');
  const { state, run, stop, submitInput, clear } = useRunner(runtimeBase);
  const pending = useRef(new Map<string, PlaygroundFile>());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---------------------------------------------------------------- load
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const st = await openPlaygroundStore();
      let all = await st.list();
      const created: PlaygroundFile[] = [];
      if (!all.length) created.push(...filesFromExample(EXAMPLES[0]!, DEFAULT_PROJECT));
      const snippet = decodeSnippet(location.hash);
      let openId: string | undefined;
      let openProject: string | undefined;
      if (snippet) {
        openProject = snippet.from ? 'From lessons' : 'Scratch';
        const taken = [...all, ...created].filter((f) => f.folder === openProject).map((f) => f.name);
        const name = uniqueName(snippet.name && langOfFile(snippet.name) === snippet.lang ? snippet.name : `snippet.${EXT[snippet.lang]}`, taken);
        const content = snippet.lang === 'sql' && snippet.setup ? `-- seed: ${snippet.setup}\n${snippet.code}` : snippet.code;
        const f = makeFile(openProject, name, snippet.lang, content);
        created.push(f);
        openId = f.id;
        history.replaceState(null, '', location.pathname + location.search);
      }
      for (const f of created) await st.put(f);
      all = [...all, ...created];
      if (cancelled) return;
      const last = readLast();
      const proj = openProject ?? (last.project && all.some((f) => f.folder === last.project) ? last.project : (all[0]?.folder ?? DEFAULT_PROJECT));
      const inProject = all.filter((f) => f.folder === proj).sort((a, b) => a.createdAt - b.createdAt);
      setStore(st);
      setFiles(all);
      setProject(proj);
      setActiveId(openId ?? (inProject.find((f) => f.id === last.file) ?? inProject[0])?.id ?? null);
      const opened = created.find((f) => f.id === openId);
      if (snippet && opened) setNotice(`Opened ${opened.name}${snippet.from ? ' from the lesson' : ''}. It is saved in the project "${opened.folder}".`);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const projects = useMemo(() => [...new Set(files.map((f) => f.folder ?? DEFAULT_PROJECT))].sort((a, b) => a.localeCompare(b)), [files]);
  const projectFiles = useMemo(() => files.filter((f) => (f.folder ?? DEFAULT_PROJECT) === project).sort((a, b) => a.createdAt - b.createdAt || a.name.localeCompare(b.name)), [files, project]);
  const active = projectFiles.find((f) => f.id === activeId) ?? projectFiles[0] ?? null;
  const lang: RunLang = active ? (langOfFile(active.name) ?? active.lang) : 'python';
  const seed = lang === 'sql' && active ? SEED_RE.exec(active.content)?.[1] : undefined;
  const busy = state.phase === 'loading' || state.phase === 'running' || state.phase === 'input';

  useEffect(() => {
    if (store && active) writeLast({ project, file: active.id });
  }, [store, project, active]);

  // ---------------------------------------------------------------- persistence
  const flush = useCallback(async () => {
    if (!store) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const batch = [...pending.current.values()];
    pending.current.clear();
    if (!batch.length) return;
    try {
      for (const f of batch) await store.put(f);
      setSave('saved');
    } catch {
      setSave('error');
    }
  }, [store]);

  const queueSave = useCallback(
    (f: PlaygroundFile) => {
      pending.current.set(f.id, f);
      setSave('saving');
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void flush(), 500);
    },
    [flush],
  );

  useEffect(() => {
    const onHide = () => void flush();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [flush]);

  const updateFile = useCallback(
    (id: string, patch: Partial<PlaygroundFile>) => {
      setFiles((all) =>
        all.map((f) => {
          if (f.id !== id) return f;
          const next = { ...f, ...patch, updatedAt: Date.now() };
          queueSave(next);
          return next;
        }),
      );
    },
    [queueSave],
  );

  const addFiles = useCallback(
    async (list: PlaygroundFile[]) => {
      setFiles((all) => [...all, ...list]);
      try {
        for (const f of list) await store?.put(f);
      } catch {
        setSave('error');
      }
    },
    [store],
  );

  // ---------------------------------------------------------------- running
  const doRun = useCallback(
    (mode: 'run' | 'test') => {
      if (!active || busy) return;
      void flush();
      setLastMode(mode);
      setTab(mode === 'test' ? 'tests' : 'output');
      const stdin = stdinText ? stdinText.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n') : [];
      if (lang === 'python') {
        const runFiles = projectFiles.filter((f) => langOfFile(f.name) === 'python').map((f) => ({ name: f.name, content: f.content }));
        void run({ lang, files: runFiles, entry: active.name, mode, timeoutMs: 30_000 }, stdin);
      } else {
        void run({ lang, files: [{ name: active.name, content: active.content }], entry: active.name, setup: seed, timeoutMs: lang === 'sql' ? 10_000 : 10_000 });
      }
    },
    [active, busy, flush, lang, projectFiles, run, seed, stdinText],
  );

  // Global shortcuts: Ctrl/Cmd+S saves now (the playground also autosaves).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void flush();
        setNotice('Saved in this browser.');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flush]);

  // ---------------------------------------------------------------- project & file actions
  const switchProject = (name: string) => {
    void flush();
    setProject(name);
    const first = files.filter((f) => f.folder === name).sort((a, b) => a.createdAt - b.createdAt)[0];
    setActiveId(first?.id ?? null);
    clear();
    setConfirmDelete(null);
  };

  const submitCreate = async () => {
    if (!creating) return;
    const value = creating.value.trim();
    if (creating.kind === 'file' || creating.kind === 'rename-file') {
      const taken = projectFiles.filter((f) => creating.kind === 'file' || f.id !== active?.id).map((f) => f.name);
      const error = validateFileName(value, taken);
      if (error) return setCreating({ ...creating, error });
      if (creating.kind === 'file') {
        const l = langOfFile(value)!;
        const f = makeFile(project, value, l, l === 'sql' ? '-- seed: shop\n' : '');
        await addFiles([f]);
        setActiveId(f.id);
      } else if (active) updateFile(active.id, { name: value, lang: langOfFile(value)! });
    } else {
      if (!value) return setCreating({ ...creating, error: 'Enter a project name.' });
      if (value.length > 48) return setCreating({ ...creating, error: 'Keep the name under 48 characters.' });
      if (projects.includes(value) && value !== project) return setCreating({ ...creating, error: 'A project with this name exists.' });
      if (creating.kind === 'project') {
        const f = makeFile(value, 'main.py', 'python', '');
        await addFiles([f]);
        setProject(value);
        setActiveId(f.id);
        clear();
      } else {
        for (const f of projectFiles) updateFile(f.id, { folder: value });
        setProject(value);
      }
    }
    setCreating(null);
  };

  const deleteConfirmed = async () => {
    if (!confirmDelete || !store) return;
    const ids = confirmDelete.kind === 'file' ? [confirmDelete.id] : projectFiles.map((f) => f.id);
    for (const id of ids) pending.current.delete(id);
    try {
      for (const id of ids) await store.remove(id);
    } catch {
      setSave('error');
    }
    const remaining = files.filter((f) => !ids.includes(f.id));
    setFiles(remaining);
    if (confirmDelete.kind === 'project') {
      const next = [...new Set(remaining.map((f) => f.folder ?? DEFAULT_PROJECT))].sort()[0];
      if (next) switchProject(next);
      else {
        const fresh = filesFromExample(EXAMPLES[0]!, DEFAULT_PROJECT);
        await addFiles(fresh);
        setProject(DEFAULT_PROJECT);
        setActiveId(fresh[0]!.id);
      }
      setNotice(`Deleted the project.`);
    } else {
      const next = projectFiles.find((f) => f.id !== confirmDelete.id);
      setActiveId(next?.id ?? null);
    }
    setConfirmDelete(null);
    clear();
  };

  const openExample = async (ex: ExampleProject) => {
    void flush();
    const name = uniqueName(ex.title, projects);
    const list = filesFromExample(ex, name);
    await addFiles(list);
    setProject(name);
    setActiveId(list[0]!.id);
    clear();
    setNotice(`Created the project "${name}" from the example.`);
  };

  const downloadZip = async () => {
    const { zipSync, strToU8 } = await import('fflate');
    const entries = Object.fromEntries(projectFiles.map((f) => [f.name, strToU8(f.content)]));
    download(`${slug(project)}.zip`, zipSync(entries, { level: 6 }) as BlobPart, 'application/zip');
  };

  const setSeed = (id: string) => {
    if (!active) return;
    const content = SEED_RE.test(active.content) ? active.content.replace(SEED_RE, id ? `-- seed: ${id}` : '') : id ? `-- seed: ${id}\n${active.content}` : active.content;
    updateFile(active.id, { content: content.replace(/^\n/, '') });
  };

  // ---------------------------------------------------------------- render
  if (!store) {
    return (
      <div className="pg pg-loading" aria-busy="true">
        <div className="pg-toolbar">
          <span className="skeleton pg-skel-bar" />
        </div>
        <div className="pg-body">
          <div className="skeleton pg-skel" />
          <div className="skeleton pg-skel" />
        </div>
        <span className="sr-only">Loading your playground files…</span>
      </div>
    );
  }

  const testsRun = lastMode === 'test' && state.result?.tests;
  const statusText =
    state.phase === 'loading'
      ? lang === 'python'
        ? 'Loading Python (first run only)…'
        : `Loading ${LANG_LABEL[lang]}…`
      : state.phase === 'running'
        ? lastMode === 'test'
          ? 'Running tests…'
          : 'Running…'
        : state.phase === 'input'
          ? 'Waiting for input'
          : state.result
            ? state.result.status === 'ok'
              ? `Finished in ${Math.max(1, Math.round(state.result.durationMs))} ms`
              : state.result.status === 'timeout'
                ? 'Stopped: time limit'
                : state.result.status === 'stopped'
                  ? 'Stopped'
                  : state.result.status === 'unavailable'
                    ? 'Runtime unavailable'
                    : 'Finished with an error'
            : 'Ready';

  return (
    <div className="pg" data-playground-ready data-run-phase={state.phase}>
      {/* ------------------------------------------------ toolbar */}
      <div className="pg-toolbar" role="toolbar" aria-label="Playground">
        <div className="pg-toolbar-group">
          <label className="sr-only" htmlFor="pg-project">
            Project
          </label>
          <select id="pg-project" className="select pg-project" value={project} onChange={(e) => switchProject(e.target.value)}>
            {projects.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <button type="button" className="icon-btn" title="New project" aria-label="New project" onClick={() => setCreating({ kind: 'project', value: '' })}>
            <FolderPlus size={16} aria-hidden />
          </button>
          <button type="button" className="icon-btn" title="Rename project" aria-label="Rename project" onClick={() => setCreating({ kind: 'rename-project', value: project })}>
            <Pencil size={15} aria-hidden />
          </button>
          <button type="button" className="icon-btn" title="Download project as .zip" aria-label="Download project as .zip" onClick={() => void downloadZip()}>
            <Archive size={16} aria-hidden />
          </button>
          <button type="button" className="icon-btn pg-danger" title="Delete project" aria-label="Delete project" onClick={() => setConfirmDelete({ kind: 'project', id: project })}>
            <Trash2 size={15} aria-hidden />
          </button>
        </div>
        <div className="pg-toolbar-group pg-toolbar-run">
          {lang === 'sql' && (
            <>
              <label className="pg-seed-label" htmlFor="pg-seed">
                Database
              </label>
              <select id="pg-seed" className="select pg-seed" value={seed ?? ''} onChange={(e) => setSeed(e.target.value)}>
                <option value="">Empty database</option>
                {seeds.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.id})
                  </option>
                ))}
              </select>
            </>
          )}
          {active && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => download(active.name, active.content, 'text/plain;charset=utf-8')} title={`Download ${active.name}`}>
              <Download size={14} aria-hidden /> <span className="pg-hide-sm" aria-hidden="true">.{active.name.split('.').pop()}</span>
              <span className="sr-only">Download {active.name}</span>
            </button>
          )}
          {lang === 'python' && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => doRun('test')} disabled={busy || !active} title="Run test_* functions (Ctrl/Cmd+Shift+Enter)" aria-label="Run tests">
              <FlaskConical size={14} aria-hidden /> <span className="pg-hide-sm">Run tests</span>
            </button>
          )}
          {busy ? (
            <button type="button" className="btn btn-secondary btn-sm pg-run" onClick={stop}>
              <Square size={12} aria-hidden /> Stop
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-sm pg-run" onClick={() => doRun('run')} disabled={!active} title="Run (Ctrl/Cmd+Enter)">
              <Play size={14} aria-hidden /> Run
            </button>
          )}
        </div>
      </div>

      {creating && (
        <form
          className="pg-inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submitCreate();
          }}
        >
          <label className="label" htmlFor="pg-create">
            {creating.kind === 'file' ? 'New file name' : creating.kind === 'rename-file' ? 'Rename file' : creating.kind === 'project' ? 'New project name' : 'Rename project'}
          </label>
          <div className="pg-inline-row">
            <input
              id="pg-create"
              className="input"
              value={creating.value}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              placeholder={creating.kind === 'file' ? 'utils.py' : 'Project name'}
              aria-invalid={creating.error ? true : undefined}
              aria-describedby={creating.error ? 'pg-create-error' : undefined}
              onChange={(e) => setCreating({ ...creating, value: e.target.value, error: undefined })}
              onKeyDown={(e) => e.key === 'Escape' && setCreating(null)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Check size={14} aria-hidden /> {creating.kind.startsWith('rename') ? 'Rename' : 'Create'}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCreating(null)}>
              Cancel
            </button>
          </div>
          {creating.error && (
            <p id="pg-create-error" className="pg-error" role="alert">
              {creating.error}
            </p>
          )}
        </form>
      )}

      {confirmDelete && (
        <div className="pg-confirm" role="alertdialog" aria-labelledby="pg-confirm-text">
          <p id="pg-confirm-text">
            {confirmDelete.kind === 'project'
              ? `Delete the project "${project}" and its ${projectFiles.length} file${projectFiles.length === 1 ? '' : 's'}?`
              : `Delete ${files.find((f) => f.id === confirmDelete.id)?.name ?? 'this file'}?`}{' '}
            It disappears from the playground; your next backup records the deletion.
          </p>
          <div className="pg-inline-row">
            <button type="button" className="btn btn-danger btn-sm" onClick={() => void deleteConfirmed()} autoFocus>
              <Trash2 size={14} aria-hidden /> Delete
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="pg-notice" role="status">
          <span>{notice}</span>
          <button type="button" className="icon-btn icon-btn-sm" aria-label="Dismiss" onClick={() => setNotice(null)}>
            <X size={14} aria-hidden />
          </button>
        </div>
      )}

      <div className="pg-body">
        {/* ------------------------------------------------ files */}
        <nav className="pg-files" aria-label="Files in this project">
          <div className="pg-panel-head">
            <span>Files</span>
            <button type="button" className="icon-btn icon-btn-sm" title="New file" aria-label="New file" onClick={() => setCreating({ kind: 'file', value: '' })}>
              <FilePlus2 size={15} aria-hidden />
            </button>
          </div>
          {projectFiles.length ? (
            <ul className="pg-file-list">
              {projectFiles.map((f) => (
                <li key={f.id} className="pg-file" data-active={f.id === active?.id || undefined}>
                  <button type="button" className="pg-file-btn" aria-current={f.id === active?.id ? 'true' : undefined} onClick={() => (setActiveId(f.id), setConfirmDelete(null))}>
                    <FileCode2 size={14} aria-hidden className="pg-file-icon" data-lang={langOfFile(f.name) ?? 'python'} />
                    <span className="pg-file-name">{f.name}</span>
                  </button>
                  {f.id === active?.id && (
                    <span className="pg-file-actions">
                      <button type="button" className="icon-btn icon-btn-sm" title={`Rename ${f.name}`} aria-label={`Rename ${f.name}`} onClick={() => setCreating({ kind: 'rename-file', value: f.name })}>
                        <Pencil size={13} aria-hidden />
                      </button>
                      <button type="button" className="icon-btn icon-btn-sm pg-danger" title={`Delete ${f.name}`} aria-label={`Delete ${f.name}`} onClick={() => setConfirmDelete({ kind: 'file', id: f.id })}>
                        <Trash2 size={13} aria-hidden />
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="pg-files-empty">This project has no files yet.</p>
          )}
          <details className="pg-examples">
            <summary>Examples</summary>
            <ul>
              {EXAMPLES.map((ex) => (
                <li key={ex.id}>
                  <button type="button" className="pg-example" onClick={() => void openExample(ex)}>
                    <span className="pg-example-title">
                      {ex.title} <span className="badge badge-outline">{LANG_LABEL[ex.lang]}</span>
                    </span>
                    <span className="pg-example-summary">{ex.summary}</span>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </nav>

        {/* ------------------------------------------------ editor */}
        <section className="pg-editor" aria-label="Editor">
          <div className="pg-panel-head">
            <span className="pg-editor-title">
              {active ? (
                <>
                  <span className="badge badge-outline">{LANG_LABEL[lang]}</span>
                  <span className="pg-mono">{active.name}</span>
                </>
              ) : (
                'No file open'
              )}
            </span>
            <span className="pg-save" data-state={save} aria-live="polite">
              {!store.persistent ? 'Not saved: browser storage is unavailable' : save === 'saving' ? 'Saving…' : save === 'error' ? 'Could not save' : 'Saved locally'}
            </span>
          </div>
          {active ? (
            <div className="pg-editor-scroll">
              <CodeEditor
                key={active.id}
                value={active.content}
                onChange={(v) => updateFile(active.id, { content: v })}
                lang={lang}
                label={`${LANG_LABEL[lang]} code, ${active.name}`}
                onRun={() => doRun('run')}
                onRunTests={lang === 'python' ? () => doRun('test') : undefined}
                errorLine={state.result?.error?.file === active.name ? state.result.error.line : null}
                minLines={18}
                className="pg-ed"
              />
            </div>
          ) : (
            <div className="empty-state pg-empty">
              <p>Create a file to start.</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCreating({ kind: 'file', value: 'main.py' })}>
                <FilePlus2 size={14} aria-hidden /> New file
              </button>
            </div>
          )}
        </section>

        {/* ------------------------------------------------ output */}
        <section className="pg-output" aria-label="Output">
          <div className="pg-panel-head pg-tabs" role="tablist" aria-label="Output panels">
            {(['output', 'tests', 'input'] as Tab[])
              .filter((t) => t !== 'tests' || lang === 'python')
              .filter((t) => t !== 'input' || lang === 'python')
              .map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  id={`pg-tab-${t}`}
                  aria-selected={tab === t}
                  aria-controls={`pg-panel-${t}`}
                  tabIndex={tab === t ? 0 : -1}
                  className="pg-tab"
                  onClick={() => setTab(t)}
                  onKeyDown={(e) => {
                    const order: Tab[] = lang === 'python' ? ['output', 'tests', 'input'] : ['output'];
                    const i = order.indexOf(t);
                    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                      const next = order[(i + (e.key === 'ArrowRight' ? 1 : order.length - 1)) % order.length]!;
                      setTab(next);
                      document.getElementById(`pg-tab-${next}`)?.focus();
                    }
                  }}
                >
                  {t === 'output' ? 'Output' : t === 'tests' ? 'Tests' : 'Input'}
                  {t === 'tests' && testsRun && (
                    <span className={`pg-count${state.result!.tests!.some((x) => !x.passed) ? ' pg-count-fail' : ''}`}>
                      {state.result!.tests!.filter((x) => x.passed).length}/{state.result!.tests!.length}
                    </span>
                  )}
                  {t === 'input' && stdinText.trim() && <span className="pg-count">{stdinText.replace(/\n$/, '').split('\n').length}</span>}
                </button>
              ))}
            <span className="pg-run-status" aria-live="polite">
              {busy && <Loader2 size={12} className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {statusText}
            </span>
          </div>
          <div className="pg-output-body">
            <div id="pg-panel-output" role="tabpanel" aria-labelledby="pg-tab-output" hidden={tab !== 'output'}>
              {state.phase === 'idle' ? (
                <p className="rc-empty">
                  Press <kbd className="kbd">Run</kbd> or <kbd className="kbd">Ctrl</kbd> + <kbd className="kbd">Enter</kbd>. Code runs in your browser; nothing is uploaded.
                </p>
              ) : state.phase === 'loading' ? (
                <div className="rc-loading" aria-hidden="true">
                  <span className="skeleton" />
                  <span className="skeleton" />
                </div>
              ) : (
                <Console lang={lang} state={state} onSubmitInput={submitInput} className="pg-console" emptyText={lastMode === 'test' ? '(no output; see the Tests tab)' : '(no output)'} />
              )}
            </div>
            <div id="pg-panel-tests" role="tabpanel" aria-labelledby="pg-tab-tests" hidden={tab !== 'tests'}>
              {testsRun ? (
                <TestResults tests={state.result!.tests!} />
              ) : (
                <p className="rc-empty">
                  {lastMode === 'test' && busy ? 'Running tests…' : 'Run tests collects every function named test_* in the current file (and Test* classes) and runs them pytest-style: assert, pytest.raises, pytest.approx and pytest.mark.parametrize work.'}
                </p>
              )}
            </div>
            <div id="pg-panel-input" role="tabpanel" aria-labelledby="pg-tab-input" hidden={tab !== 'input'} className="pg-input-panel">
              <label className="label" htmlFor="pg-stdin">
                Input lines for input()
              </label>
              <textarea id="pg-stdin" className="textarea pg-stdin" rows={6} value={stdinText} onChange={(e) => setStdinText(e.target.value)} spellCheck={false} placeholder={'Ada\n36'} />
              <p className="hint">One line per input() call, used in order. When they run out, the program asks you in the Output tab.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
