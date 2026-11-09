/**
 * /review/ application (SPEC 10.2): today's queue, the review session, the deck browser,
 * statistics and preferences. Client-only (all learner data is local). OWNER: review.
 *
 * Start-up: fetch /review/deck.json (lesson cards + HTML) → add cards of opened lessons
 * (when enabled) and refresh unedited card text → load today's queue.
 * URL state: ?tab=today|cards|stats|settings, ?filter=<CardFilter> for the deck browser.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, CircleAlert, Clock, Flame, Layers, Plus, Sparkles, Target } from 'lucide-react';
import type { FlashcardRecord, ReviewRecord } from '../../../lib/db/schema';
import type { CardFilter } from '../../../lib/srs/cards';
import { seedsFromDeckLesson } from '../../../lib/srs/cards';
import { formatDuration, percent, relativeDay } from '../../../lib/srs/format';
import { forecast, queueCounts, startOfDay } from '../../../lib/srs/queue';
import type { Srs } from '../../../lib/srs/scheduler';
import { deckCounts, reviewStreak, reviewsPerDay, trueRetention } from '../../../lib/srs/stats';
import type { DeckCard, DeckFile, DeckLesson } from '../../../lib/srs/types';
import type { QueueSnapshot } from '../../../lib/srs/store';
import { loadSrsStore, readLocal, useDeckVersion, writeLocal } from '../shared';
import ReviewSettingsForm from '../ReviewSettingsForm';
import BarChart from './BarChart';
import CardBrowser from './CardBrowser';
import CardEditor, { type EditorTarget } from './CardEditor';
import ReviewSession, { type SessionSummary } from './ReviewSession';

type Tab = 'today' | 'cards' | 'stats' | 'settings';
const TABS: { id: Tab; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'cards', label: 'Cards' },
  { id: 'stats', label: 'Statistics' },
  { id: 'settings', label: 'Preferences' },
];

interface Data {
  snapshot: QueueSnapshot;
  cards: FlashcardRecord[];
  logs: ReviewRecord[];
  srs: Srs;
  added: number;
}

export default function ReviewApp({ deckUrl, curriculumHref }: { deckUrl: string; curriculumHref: string }) {
  const [tab, setTab] = useState<Tab>('today');
  const [filter, setFilter] = useState<CardFilter>('all');
  const [deck, setDeck] = useState<DeckFile | null>(null);
  const [deckError, setDeckError] = useState(false);
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState(false);
  const [lastSession, setLastSession] = useState<SessionSummary | null>(null);
  const [editor, setEditor] = useState<EditorTarget | null>(null);
  const [onEditorSaved, setOnEditorSaved] = useState<((c: FlashcardRecord) => void) | null>(null);
  const version = useDeckVersion();

  // URL state.
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const t = p.get('tab') as Tab | null;
    const f = p.get('filter') as CardFilter | null;
    if (f) {
      setFilter(f);
      setTab('cards');
    } else if (t && TABS.some((x) => x.id === t)) setTab(t);
    else {
      const saved = readLocal('sea:review-tab') as Tab | null;
      if (saved && saved !== 'today' && TABS.some((x) => x.id === saved)) setTab(saved);
    }
  }, []);

  function selectTab(t: Tab) {
    setTab(t);
    writeLocal('sea:review-tab', t);
    const url = new URL(location.href);
    url.searchParams.delete('filter');
    if (t === 'today') url.searchParams.delete('tab');
    else url.searchParams.set('tab', t);
    history.replaceState(null, '', url);
  }

  // Deck (lesson content) — once.
  useEffect(() => {
    fetch(deckUrl)
      .then((r) => (r.ok ? (r.json() as Promise<DeckFile>) : Promise.reject(new Error(String(r.status)))))
      .then(setDeck)
      .catch(() => {
        setDeckError(true);
        setDeck({ format: 'se-academy-deck', generatedAt: '', lessons: [] });
      });
  }, [deckUrl]);

  const load = useCallback(
    async (sync: boolean) => {
      try {
        const store = await loadSrsStore();
        let added = 0;
        if (sync && deck) {
          const settings = await store.getReviewSettings();
          const opened = new Set(await store.openedLessonIds());
          for (const l of deck.lessons) {
            const seeds = seedsFromDeckLesson(l);
            if (settings.autoAddCards && opened.has(l.lessonId)) added += (await store.syncLessonCards(seeds)).added;
            else await store.refreshLessonCards(seeds);
          }
        }
        const now = Date.now();
        const [snapshot, cards, logs, srs] = await Promise.all([store.loadQueue(now), store.getAllCards(), store.getReviewLogs(startOfDay(now) - 60 * 86_400_000), store.getSrs()]);
        setData((prev) => ({ snapshot, cards, logs, srs, added: sync ? added : (prev?.added ?? 0) }));
        setError(null);
      } catch (e) {
        setError((e as Error).message || 'Browser storage is unavailable.');
      }
    },
    [deck],
  );

  useEffect(() => {
    if (deck) void load(true);
  }, [deck, load]);

  useEffect(() => {
    if (deck && data && !session) void load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const deckCards = useMemo(() => {
    const m = new Map<string, DeckCard>();
    for (const l of deck?.lessons ?? []) for (const c of l.cards) m.set(c.id, c);
    return m;
  }, [deck]);
  const deckLessons = useMemo(() => new Map((deck?.lessons ?? []).map((l) => [l.lessonId, l] as [string, DeckLesson])), [deck]);

  async function saveCard(draft: Parameters<NonNullable<React.ComponentProps<typeof CardEditor>['onSave']>>[0], card?: FlashcardRecord) {
    const store = await loadSrsStore();
    const saved = card ? await store.editCard(card.id, draft) : await store.addCustomCard(draft);
    onEditorSaved?.(saved);
  }

  async function revertCard(card: FlashcardRecord) {
    const l = card.lessonId ? deckLessons.get(card.lessonId) : undefined;
    const seed = l ? seedsFromDeckLesson(l).find((s) => s.id === card.id) : undefined;
    if (!seed) return;
    const store = await loadSrsStore();
    const saved = await store.revertCard(card.id, seed);
    onEditorSaved?.(saved);
  }

  const openEditor = (target: EditorTarget, cb?: (c: FlashcardRecord) => void) => {
    setOnEditorSaved(() => cb ?? null);
    setEditor(target);
  };

  if (error) {
    return (
      <div className="empty-state" role="alert">
        <span className="empty-state-icon" aria-hidden>
          <CircleAlert size={20} />
        </span>
        <p className="text-md font-semibold text-fg">Your review deck could not be opened</p>
        <p className="max-w-[52ch] text-ui text-fg-muted">Spaced review keeps your cards in this browser's storage, which is unavailable right now (a private window, blocked site data, or a full disk). Nothing has been lost.</p>
        <p className="code-chip">{error}</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => void load(true)}>
          Try again
        </button>
      </div>
    );
  }

  if (!data) return <ReviewSkeleton />;

  const editorEl = <CardEditor target={editor} lessons={deck?.lessons ?? []} onClose={() => setEditor(null)} onSave={saveCard} onRevert={revertCard} />;

  if (session) {
    return (
      <>
        <ReviewSession
          queue={data.snapshot.queue}
          srs={data.srs}
          deckCards={deckCards}
          deckLessons={deckLessons}
          onEdit={(card, cb) => openEditor({ mode: 'edit', card }, cb)}
          onEnd={(s) => {
            setSession(false);
            setLastSession(s.reviewed ? s : null);
            void load(false);
            requestAnimationFrame(() => document.getElementById('review-tab-today')?.focus());
          }}
        />
        {editorEl}
      </>
    );
  }

  return (
    <div className="review-app">
      {deckError && (
        <p className="review-notice" role="status">
          <CircleAlert size={14} aria-hidden /> Lesson card content could not be loaded (offline before this page was cached?). Your cards still work; lesson cards show their plain text.
        </p>
      )}
      <div className="review-tabs" role="tablist" aria-label="Review sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            id={`review-tab-${t.id}`}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            aria-controls={`review-panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            className="review-tab"
            onClick={() => selectTab(t.id)}
            onKeyDown={(e) => {
              const i = TABS.findIndex((x) => x.id === tab);
              const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? TABS.length - 1 : null;
              if (n === null) return;
              e.preventDefault();
              const next = TABS[(n + TABS.length) % TABS.length]!;
              selectTab(next.id);
              document.getElementById(`review-tab-${next.id}`)?.focus();
            }}
          >
            {t.label}
            {t.id === 'cards' && <span className="review-tab-count">{data.cards.length}</span>}
          </button>
        ))}
      </div>

      <div id={`review-panel-${tab}`} role="tabpanel" aria-labelledby={`review-tab-${tab}`} className="review-panel">
        {tab === 'today' && <TodayPanel data={data} lastSession={lastSession} curriculumHref={curriculumHref} onStart={() => (setLastSession(null), setSession(true))} onCreate={() => openEditor({ mode: 'create' })} onBrowse={() => selectTab('cards')} />}
        {tab === 'cards' && (
          <CardBrowser
            cards={data.cards}
            lessons={deckLessons}
            initialFilter={filter}
            onEdit={(card) => openEditor({ mode: 'edit', card })}
            onCreate={() => openEditor({ mode: 'create' })}
            onSuspend={async (c, s) => (await loadSrsStore()).setSuspended(c.id, s)}
            onReset={async (c) => (await loadSrsStore()).resetCard(c.id)}
            onDelete={async (c) => (await loadSrsStore()).deleteCard(c.id)}
          />
        )}
        {tab === 'stats' && <StatsPanel data={data} />}
        {tab === 'settings' && (
          <div className="review-section">
            <h2 className="review-h2">Review preferences</h2>
            <ReviewSettingsForm onSaved={() => void load(false)} />
          </div>
        )}
      </div>
      {editorEl}
    </div>
  );
}

function ReviewSkeleton() {
  return (
    <div className="review-app" aria-busy="true" aria-label="Loading your review deck">
      <div className="skeleton h-9 w-72" />
      <div className="review-today">
        <div className="skeleton h-56 w-full" />
        <div className="skeleton h-56 w-full" />
      </div>
    </div>
  );
}

function TodayPanel({ data, lastSession, curriculumHref, onStart, onCreate, onBrowse }: { data: Data; lastSession: SessionSummary | null; curriculumHref: string; onStart: () => void; onCreate: () => void; onBrowse: () => void }) {
  const { queue, settings, today } = data.snapshot;
  const counts = queueCounts(queue);
  const now = Date.now();
  const streak = reviewStreak(data.logs, now);
  const fc = forecast(data.cards, now, 7);
  const upcoming = data.cards.filter((c) => !c.suspended && c.fsrs.state !== 0 && c.fsrs.due > now).sort((a, b) => a.fsrs.due - b.fsrs.due)[0];

  useEffect(() => {
    if (!counts.total) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t !== document.body) return;
      e.preventDefault();
      onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [counts.total, onStart]);

  if (!data.cards.length) {
    return (
      <div className="empty-state">
        <span className="empty-state-icon" aria-hidden>
          <Layers size={20} />
        </span>
        <p className="text-md font-semibold text-fg">Your review deck is empty</p>
        <p className="max-w-[56ch] text-ui text-fg-muted">Every lesson turns its key points into flashcards. Open a lesson and its cards join your deck; you will review each one on an expanding schedule (FSRS), a little every day.</p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <a className="btn btn-primary" href={curriculumHref}>
            Browse the curriculum
          </a>
          <button type="button" className="btn btn-secondary" onClick={onCreate}>
            <Plus size={14} aria-hidden /> Write your own card
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="review-today">
      <section className="review-hero card" aria-labelledby="review-hero-title">
        {counts.total > 0 ? (
          <>
            <p className="eyebrow">Due today</p>
            <h2 id="review-hero-title" className="review-hero-number">
              {counts.total} <span>{counts.total === 1 ? 'card' : 'cards'}</span>
            </h2>
            <dl className="review-breakdown">
              <div data-kind="fresh">
                <dt>New</dt>
                <dd>{counts.fresh}</dd>
              </div>
              <div data-kind="learning">
                <dt>Learning</dt>
                <dd>{counts.learning}</dd>
              </div>
              <div data-kind="review">
                <dt>Review</dt>
                <dd>{counts.review}</dd>
              </div>
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" className="btn btn-primary btn-lg" onClick={onStart} autoFocus>
                Start review
              </button>
              <span className="hint">
                About {Math.max(1, Math.round((counts.review * 8 + counts.learning * 8 + counts.fresh * 20) / 60))} min · <kbd className="kbd">Enter</kbd>
              </span>
            </div>
            {(queue.newOverflow > 0 || queue.reviewOverflow > 0) && (
              <p className="hint">
                {queue.newOverflow > 0 && `${queue.newOverflow} more new ${queue.newOverflow === 1 ? 'card waits' : 'cards wait'} for the coming days (limit ${settings.newCardsPerDay} a day). `}
                {queue.reviewOverflow > 0 && `${queue.reviewOverflow} due ${queue.reviewOverflow === 1 ? 'review is' : 'reviews are'} over today's limit.`}
              </p>
            )}
          </>
        ) : (
          <div className="review-done">
            <span className="review-done-icon" aria-hidden>
              <CalendarCheck size={22} />
            </span>
            <h2 id="review-hero-title" className="text-xl font-semibold text-fg">
              {lastSession ? 'Session complete' : 'All caught up'}
            </h2>
            <p className="text-ui text-fg-muted">
              {lastSession
                ? `You reviewed ${lastSession.reviewed} ${lastSession.reviewed === 1 ? 'card' : 'cards'} in ${formatDuration(lastSession.durationMs)}. `
                : today.total
                  ? `You reviewed ${today.total} ${today.total === 1 ? 'card' : 'cards'} today. `
                  : 'Nothing is due right now. '}
              {queue.waiting.length > 0
                ? `${queue.waiting.length} learning ${queue.waiting.length === 1 ? 'card comes' : 'cards come'} back later today.`
                : upcoming
                  ? `Next review ${relativeDay(upcoming.fsrs.due, now).toLowerCase()}.`
                  : ''}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onBrowse}>
                Browse cards
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onCreate}>
                <Plus size={13} aria-hidden /> New card
              </button>
            </div>
          </div>
        )}
        {data.added > 0 && (
          <p className="review-added" role="status">
            <Sparkles size={13} aria-hidden /> {data.added} new {data.added === 1 ? 'card' : 'cards'} from lessons you opened joined your deck.
          </p>
        )}
      </section>

      <aside className="review-side">
        <div className="review-tiles">
          <Tile icon={<Target size={14} />} label="Reviewed today" value={String(today.total)} sub={today.total ? `${today.total - today.again} recalled` : 'None yet'} />
          <Tile icon={<Flame size={14} />} label="Streak" value={`${streak}`} sub={streak === 1 ? 'day' : 'days'} />
          <Tile icon={<Clock size={14} />} label="Time today" value={today.durationMs ? formatDuration(today.durationMs) : '0s'} sub="answering" />
          <Tile icon={<Layers size={14} />} label="In deck" value={String(data.cards.length)} sub={`${deckCounts(data.cards).fresh} not started`} />
        </div>
        <div className="card review-section-card">
          <BarChart
            title="Due in the next 7 days"
            unit={['card', 'cards']}
            height={72}
            bars={fc.map((v, i) => ({ value: v, label: i === 0 ? 'Today' : relativeDay(startOfDay(now) + i * 86_400_000 + 3_600_000, now), tick: i === 0 ? 'Today' : i === 6 ? '+6d' : '', emphasis: i === 0 }))}
          />
        </div>
      </aside>
    </div>
  );
}

function Tile({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub: string }) {
  return (
    <div className="review-tile card">
      <span className="review-tile-label">
        <span aria-hidden>{icon}</span> {label}
      </span>
      <span className="review-tile-value">{value}</span>
      <span className="hint">{sub}</span>
    </div>
  );
}

function StatsPanel({ data }: { data: Data }) {
  const now = Date.now();
  const counts = deckCounts(data.cards);
  const ret = trueRetention(data.logs, now, 30);
  const per = reviewsPerDay(data.logs, now, 30);
  const fc = forecast(data.cards, now, 30);
  const dayLabel = (offset: number) => new Date(startOfDay(now) + offset * 86_400_000 + 3_600_000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const states: [string, number, string][] = [
    ['New', counts.fresh, 'Not studied yet'],
    ['Learning', counts.learning, 'In short learning steps'],
    ['Review', counts.review, `${counts.mature} mature (21+ day interval)`],
    ['Suspended', counts.suspended, 'Skipped until resumed'],
  ];
  return (
    <div className="review-stats">
      <div className="review-tiles review-tiles-wide">
        <div className="review-tile card">
          <span className="review-tile-label">True retention · 30 days</span>
          <span className="review-tile-value">{ret.rate === null ? '—' : percent(ret.rate)}</span>
          <span className="hint">{ret.reviews ? `${ret.reviews} mature-state reviews; target ${percent(data.snapshot.settings.desiredRetention)}` : 'Appears after your first reviews of graduated cards'}</span>
        </div>
        {states.map(([label, n, sub]) => (
          <div key={label} className="review-tile card">
            <span className="review-tile-label">{label}</span>
            <span className="review-tile-value">{n}</span>
            <span className="hint">{sub}</span>
          </div>
        ))}
        <div className="review-tile card">
          <span className="review-tile-label">Hard cards</span>
          <span className="review-tile-value">{counts.leeches}</span>
          <span className="hint">{counts.leeches ? <a className="link" href="?filter=leech">Rewrite them in your own words</a> : '4+ lapses; none so far'}</span>
        </div>
      </div>
      <div className="review-charts">
        <div className="card review-section-card">
          <BarChart title="Forecast: due per day, next 30 days" unit={['card', 'cards']} bars={fc.map((v, i) => ({ value: v, label: i === 0 ? 'Today (incl. overdue)' : dayLabel(i), tick: i === 0 ? 'Today' : i === 14 ? dayLabel(14) : i === 29 ? dayLabel(29) : '', emphasis: i === 0 }))} />
        </div>
        <div className="card review-section-card">
          <BarChart title="Reviews per day, last 30 days" unit={['review', 'reviews']} bars={per.map((v, i) => ({ value: v, label: i === 29 ? 'Today' : dayLabel(i - 29), tick: i === 0 ? dayLabel(-29) : i === 15 ? dayLabel(-14) : i === 29 ? 'Today' : '', emphasis: i === 29 }))} />
        </div>
      </div>
      <p className="hint">Scheduling uses FSRS-6 (ts-fsrs) with learning steps of 1 and 10 minutes. Statistics are computed on this device only.</p>
    </div>
  );
}
