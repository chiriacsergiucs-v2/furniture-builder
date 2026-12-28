import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ledger from '../../docs/adr/GAPS.md?raw';
import {
  decisionsText,
  filterGaps,
  gapMarksFile,
  readGapMarksFile,
  gapCounts,
  hasConflict,
  isMarked,
  parseGaps,
  RATING_KEYS,
  RATING_LABEL,
  RATING_SCALE,
  ratingCounts,
  STATUS_KINDS,
  STATUS_LABEL,
  type Gap,
  type GapMark,
  type GapRating,
  type GapStatusKind,
  type RatingFilter,
  type RatingKey,
} from '@furniture-builder/core/gaps';
import { listGapMarks, saveGapMark, saveGapMarks } from '../store/libraryStore';
import { download } from './shell/files';
import { MAX_IMPORT_BYTES } from './shell/importFile';
import { Icon } from './icons';

/** The ledger as it was when this app was built (ADR-101); the file in the repo stays the source of truth. */
const GAPS = parseGaps(ledger);
const actionable = (g: Gap) => g.kind === 'open' || g.kind === 'adr';
/** How long a note waits after the last key before it is written to the device. */
const NOTE_SAVE_MS = 400;
const DEFAULT_KINDS: GapStatusKind[] = ['open'];
const GAP_IDS = new Set(GAPS.map((g) => g.id));

/**
 * The Gaps page (ADR-101): the gaps ledger (ADR-082) with counts, search, a status filter and every field of each
 * gap, with rough Work, Impact and Necessity filters and each gap's Issue, Fix and Conflicts lines (ADR-187). The
 * user marks gaps on this device (Acknowledge, Make ADR, a note) and copies the decisions to paste to
 * Claude, who applies them to `docs/adr/GAPS.md`. Nothing here changes the ledger itself (ADR-002).
 */
const SAVE_FAILED = 'Your mark could not be saved on this device.';

export function GapsPage({
  onDone,
  designOpen = true,
}: {
  onDone: () => void;
  /** Back to the editor only with a design open, as the Catalog (ADR-120, ADR-211). */
  designOpen?: boolean;
}) {
  const [marks, setMarks] = useState<Record<string, GapMark>>({});
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [kinds, setKinds] = useState<GapStatusKind[]>(DEFAULT_KINDS);
  const [ratings, setRatings] = useState<RatingFilter>({});
  const [showDecisions, setShowDecisions] = useState(false);
  // Marks can be changed only once the stored ones were read, so a quick tap never writes over a stored note.
  const [ready, setReady] = useState(false);
  const pending = useRef(new Map<string, { mark: GapMark; timer: number }>());

  useEffect(() => {
    listGapMarks()
      .then((rows) => {
        setMarks((m) => ({ ...Object.fromEntries(rows.map((r) => [r.gapId, r])), ...m }));
        setReady(true);
      })
      .catch(() =>
        setError('Your marks could not be read on this device, so they cannot be changed.'),
      );
  }, []);

  // The banner for a failed save goes only once every mark that failed is saved; another failure keeps it (ADR-266).
  // Marks whose save failed are written again with the next save.
  const unsaved = useRef(new Map<string, GapMark>());
  const saveOne = useCallback(
    (mark: GapMark) =>
      saveGapMark(mark).then(
        () => {
          if (unsaved.current.get(mark.gapId) === mark) unsaved.current.delete(mark.gapId);
          if (!unsaved.current.size) setError((e) => (e === SAVE_FAILED ? null : e));
        },
        () => {
          unsaved.current.set(mark.gapId, mark);
          setError(SAVE_FAILED);
        },
      ),
    [],
  );
  const write = useCallback(
    (mark: GapMark) => {
      unsaved.current.delete(mark.gapId);
      const again = [...unsaved.current.values()];
      return Promise.all([saveOne(mark), ...again.map(saveOne)]).then(() => undefined);
    },
    [saveOne],
  );
  // A note still waiting for its timer is written when the page closes or goes away.
  useEffect(() => {
    const queue = pending.current;
    const flush = () => {
      for (const { mark, timer } of queue.values()) {
        window.clearTimeout(timer);
        void write(mark);
      }
      queue.clear();
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [write]);

  const counts = useMemo(() => gapCounts(GAPS), []);
  // Rating counts follow the status filter and the search, so each level says how many it would show.
  const levels = useMemo(() => ratingCounts(filterGaps(GAPS, query, kinds)), [query, kinds]);
  const shown = useMemo(() => filterGaps(GAPS, query, kinds, ratings), [query, kinds, ratings]);
  const decisions = decisionsText(GAPS, marks);
  const markedCount = GAPS.filter((g) => actionable(g) && isMarked(marks[g.id])).length;

  const change = (gapId: string, patch: Partial<Pick<GapMark, 'decision' | 'note'>>) => {
    const old = marks[gapId] ?? { gapId, decision: null, note: '', updatedAt: '' };
    const mark: GapMark = { ...old, ...patch, updatedAt: new Date().toISOString() };
    setMarks((m) => ({ ...m, [gapId]: mark }));
    const queued = pending.current.get(gapId);
    if (queued) window.clearTimeout(queued.timer);
    if (patch.note === undefined) {
      pending.current.delete(gapId);
      void write(mark);
      return;
    }
    const timer = window.setTimeout(() => {
      pending.current.delete(gapId);
      void write(mark);
    }, NOTE_SAVE_MS);
    pending.current.set(gapId, { mark, timer });
  };
  const toggleKind = (k: GapStatusKind) =>
    setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const toggleRating = (k: RatingKey, l: GapRating) =>
    setRatings((r) => {
      const now = r[k] ?? [];
      return { ...r, [k]: now.includes(l) ? now.filter((x) => x !== l) : [...now, l] };
    });
  const clearFilters = () => {
    setQuery('');
    setKinds(DEFAULT_KINDS);
    setRatings({});
  };
  // Marks in a file (ADR-212, G-100): the page is not translated (user 2026-10-29).
  const [fileMsg, setFileMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const exportMarks = () => {
    const now = new Date().toISOString();
    const file = gapMarksFile(Object.values(marks), now);
    download(
      `gap-marks-${now.slice(0, 10)}.json`,
      JSON.stringify(file, null, 2),
      'application/json',
    );
  };
  const importMarks = async (f: File) => {
    if (f.size > MAX_IMPORT_BYTES) {
      setFileMsg({ ok: false, text: 'That file is too large to import (over 20 MB).' });
      return;
    }
    let text: string;
    try {
      text = await f.text();
    } catch {
      setFileMsg({ ok: false, text: `${f.name} could not be read.` });
      return;
    }
    const r = readGapMarksFile(text, GAP_IDS, marks);
    if (r.problem) {
      setFileMsg({ ok: false, text: r.problem });
      return;
    }
    try {
      if (r.apply.length) await saveGapMarks(r.apply);
    } catch {
      setFileMsg({ ok: false, text: 'The marks could not be saved on this device.' });
      return;
    }
    for (const m of r.apply) {
      const queued = pending.current.get(m.gapId);
      if (queued) {
        window.clearTimeout(queued.timer);
        pending.current.delete(m.gapId);
      }
    }
    setMarks((cur) => {
      const next = { ...cur };
      for (const m of r.apply)
        if (!next[m.gapId] || m.updatedAt > next[m.gapId].updatedAt) next[m.gapId] = m;
      return next;
    });
    setFileMsg({
      ok: r.skipped === 0,
      // Only the marks really applied count as imported; older ones are said as kept (ADR-266).
      text: `Imported ${r.apply.length} ${r.apply.length === 1 ? 'mark' : 'marks'}, kept ${r.kept} (yours are newer), skipped ${r.skipped}.`,
    });
  };
  const copy = () => {
    setShowDecisions(true);
    if (decisions) navigator.clipboard?.writeText(decisions).catch(() => undefined);
  };

  return (
    <main className="catalog-page gaps-page" aria-label="Gaps" lang="en">
      <header className="catalog-head">
        <div>
          <h1>Gaps</h1>
          <p className="hint">
            <strong className="num">{GAPS.length} gaps</strong> in the ledger built into this
            version of the app: things asked for or implied that were not built. Marks stay on this
            device; Copy decisions gives the text to paste to Claude, who updates the ledger.
          </p>
        </div>
        {designOpen && (
          <button type="button" className="btn outline" onClick={onDone}>
            <Icon name="chevron-left" className="sm" />
            Back to the editor
          </button>
        )}
      </header>
      {error && (
        <p className="alert warning" role="status">
          <Icon name="alert-triangle" className="sm" />
          <span>{error}</span>
        </p>
      )}
      {fileMsg && (
        <p className={`alert ${fileMsg.ok ? 'info' : 'warning'}`} role="status">
          <Icon name={fileMsg.ok ? 'info' : 'alert-triangle'} className="sm" />
          <span>{fileMsg.text}</span>
        </p>
      )}
      <section className="tiles" aria-label="Totals">
        {STATUS_KINDS.map((k) => (
          <div key={k} className="tile">
            <strong className="num">{counts[k]}</strong>
            <span>{STATUS_LABEL[k]}</span>
          </div>
        ))}
        <div className="tile">
          <strong className="num">{markedCount}</strong>
          <span>Marked by you</span>
        </div>
      </section>
      <div className="catalog-toolbar gaps-toolbar">
        <label className="search">
          <Icon name="search" className="sm" />
          <input
            type="search"
            placeholder="Search, e.g. G-012, drawer, ADR-072"
            aria-label="Search the gaps"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <div className="chips" role="group" aria-label="Status">
          {STATUS_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              className="chip filter"
              aria-pressed={kinds.includes(k)}
              onClick={() => toggleKind(k)}
            >
              {STATUS_LABEL[k]} ({counts[k]})
            </button>
          ))}
        </div>
        <div className="gaps-copy">
          <button type="button" className="btn primary" onClick={copy}>
            <Icon name="copy" className="sm" />
            Copy decisions ({markedCount})
          </button>
          <button
            type="button"
            className="btn outline"
            onClick={exportMarks}
            disabled={!ready}
            title="Download your marks as a file, to import on another device"
          >
            <Icon name="download" className="sm" />
            Export marks
          </button>
          <label className={`btn outline file-btn${ready ? '' : ' disabled'}`}>
            <Icon name="upload" className="sm" />
            Import marks
            <input
              type="file"
              accept=".json,application/json"
              aria-label="Import marks"
              disabled={!ready}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importMarks(f);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>
      <section className="gaps-filters" aria-label="Rough ratings">
        {RATING_KEYS.map((k) => (
          <div key={k} className="gaps-filter">
            <span className="gaps-filter-label" id={`gaps-filter-${k}`}>
              {RATING_LABEL[k]}
            </span>
            <div className="chips" role="group" aria-labelledby={`gaps-filter-${k}`}>
              {RATING_SCALE.map((l) => (
                <button
                  key={l}
                  type="button"
                  className="chip filter"
                  aria-pressed={!!ratings[k]?.includes(l)}
                  onClick={() => toggleRating(k, l)}
                >
                  {l} ({levels[k][l]})
                </button>
              ))}
            </div>
          </div>
        ))}
        <button type="button" className="btn sm ghost" onClick={clearFilters}>
          Clear filters
        </button>
      </section>
      {showDecisions && (
        <section className="gaps-decisions" aria-label="Decisions to paste to Claude">
          <h2 id="gaps-decisions-title">Decisions to paste to Claude</h2>
          {decisions ? (
            <textarea
              aria-labelledby="gaps-decisions-title"
              readOnly
              rows={Math.min(12, decisions.split('\n').length + 1)}
              value={decisions}
            />
          ) : (
            <p className="hint">Nothing marked yet: Acknowledge, Make ADR or a note on a gap.</p>
          )}
        </section>
      )}
      <p className="hint" role="status">
        {shown.length} of {GAPS.length} shown
      </p>
      <ul className="gaps-list">
        {shown.map((g) => (
          <GapRow
            key={g.id}
            gap={g}
            mark={marks[g.id]}
            ready={ready}
            onChange={(p) => change(g.id, p)}
          />
        ))}
      </ul>
    </main>
  );
}

function GapRow({
  gap: g,
  mark,
  ready,
  onChange,
}: {
  gap: Gap;
  mark: GapMark | undefined;
  ready: boolean;
  onChange: (patch: Partial<Pick<GapMark, 'decision' | 'note'>>) => void;
}) {
  const decide = (d: 'acknowledge' | 'adr') =>
    onChange({ decision: mark?.decision === d ? null : d });
  return (
    <li className="family gap">
      <details>
        <summary>
          <span className="gap-title">
            <strong>{g.id}</strong> {g.title}{' '}
            <span className={`chip ${g.kind === 'open' ? '' : 'subtle'}`}>{g.status}</span>
            {mark?.decision === 'acknowledge' && (
              <span className="chip edited">You: acknowledge</span>
            )}
            {mark?.decision === 'adr' && <span className="chip edited">You: make ADR</span>}
          </span>
          {g.issue && (
            <span className="gap-line">
              <span className="gap-line-key">Issue:</span> {g.issue}
            </span>
          )}
          {g.fix && (
            <span className="gap-line">
              <span className="gap-line-key">Fix:</span> {g.fix}
            </span>
          )}
          {(RATING_KEYS.some((k) => g[k]) || hasConflict(g)) && (
            <span className="chips gap-ratings">
              {RATING_KEYS.map(
                (k) =>
                  g[k] && (
                    <span key={k} className="chip subtle">
                      {RATING_LABEL[k]}: {g[k]}
                    </span>
                  ),
              )}
              {hasConflict(g) && (
                <span className="chip safety gap-conflict">Conflicts: {g.conflicts}</span>
              )}
            </span>
          )}
        </summary>
        <dl className="pairs">
          <dt>Status</dt>
          <dd>{g.status}</dd>
          <dt>Origin</dt>
          <dd>{g.origin}</dd>
          <dt>Missing</dt>
          <dd>{g.missing}</dd>
          <dt>Request</dt>
          <dd>{g.request}</dd>
          <dt>Questions</dt>
          <dd>{g.questions}</dd>
          <dt>Suggested pick</dt>
          <dd>{g.pick}</dd>
          {g.conflicts && (
            <>
              <dt>Conflicts</dt>
              <dd>{g.conflicts}</dd>
            </>
          )}
          {g.notes.map((n, i) => (
            <FragmentNote key={i} note={n} />
          ))}
        </dl>
        {actionable(g) && (
          <div className="gap-actions">
            <button
              type="button"
              className="btn outline"
              aria-pressed={mark?.decision === 'acknowledge'}
              disabled={!ready}
              onClick={() => decide('acknowledge')}
            >
              Acknowledge
            </button>
            <button
              type="button"
              className="btn outline"
              aria-pressed={mark?.decision === 'adr'}
              disabled={!ready}
              onClick={() => decide('adr')}
            >
              Make ADR
            </button>
            <label className="gap-note">
              Your note
              <textarea
                rows={2}
                value={mark?.note ?? ''}
                disabled={!ready}
                onChange={(e) => onChange({ note: e.target.value })}
              />
            </label>
          </div>
        )}
      </details>
    </li>
  );
}

function FragmentNote({ note }: { note: string }) {
  return (
    <>
      <dt>Note</dt>
      <dd>{note}</dd>
    </>
  );
}
