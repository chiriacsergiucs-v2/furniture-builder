/**
 * Room creation by typed walls and wall editing forms (ADR-308). The geometry is in `packages/core/src/roomEdit.ts`; this
 * file only holds the forms. Bad input is shown as a message next to the form, never clamped (ADR-008).
 */
import { useMemo, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import { outlineIssues, wallLength, type Pt, type Room } from '@furniture-builder/core/room';
import { canMergeWalls, walkOutline, type WalkStep } from '@furniture-builder/core/roomEdit';
import { useDesign } from '../store/designStore';
import { Icon } from './icons';
import { MmField, Segmented } from './controls';

/** A small outline of the room being typed, so a wrong turn is seen before the room is made. */
function OutlinePreview({ outline }: { outline: Pt[] }) {
  const xs = outline.map((p) => p[0]),
    zs = outline.map((p) => p[1]);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs);
  const w = Math.max(1, Math.max(...xs) - x0),
    h = Math.max(1, Math.max(...zs) - z0);
  const pad = Math.max(w, h) * 0.08;
  return (
    <svg
      className="walk-preview"
      viewBox={`${x0 - pad} ${z0 - pad} ${w + 2 * pad} ${h + 2 * pad}`}
      role="img"
      aria-label={t('Outline of the typed walls')}
    >
      <polygon
        points={outline.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth={Math.max(w, h) / 80}
        strokeLinejoin="round"
      />
      <circle cx={outline[0][0]} cy={outline[0][1]} r={Math.max(w, h) / 40} fill="currentColor" />
    </svg>
  );
}

/**
 * Type the walls the way they are measured with a tape (ADR-308): the first wall runs along the back, each wall says
 * where it turns, and the last wall closes the room, so its length is shown and not typed.
 */
export function WalkWalls({
  start,
  onDone,
}: {
  /** The starting width and depth, from the suggested size (ADR-232). */
  start: { width: number; depth: number };
  onDone: () => void;
}) {
  const make = useDesign((s) => s.setRoomFromWalls);
  const [steps, setSteps] = useState<WalkStep[]>([
    { length: start.width, turn: 'right' },
    { length: start.depth, turn: 'right' },
    { length: start.width, turn: 'right' },
  ]);
  const walk = useMemo(() => walkOutline(steps), [steps]);
  const closing = useMemo(
    () =>
      walk.issues.length
        ? null
        : wallLength({ height: 0, features: [], outline: walk.outline }, walk.outline.length - 1),
    [walk],
  );
  const set = (k: number, patch: Partial<WalkStep>) =>
    setSteps(steps.map((s, j) => (j === k ? { ...s, ...patch } : s)));
  return (
    <section className="group walk" aria-label={t('Type the walls')}>
      <div className="card-title">
        <span>{t('Type the walls')}</span>
      </div>
      <p className="hint">
        {t(
          'Type each wall as you measure it and say which way it turns. The last wall closes the room.',
        )}
      </p>
      <ol className="walk-list">
        {steps.map((s, k) => (
          <li key={k}>
            <MmField
              label={t('Wall {n}', { n: k + 1 })}
              value={s.length}
              min={1}
              max={30000}
              onChange={(v) => set(k, { length: v })}
            />
            {k < steps.length - 1 && (
              <Segmented<WalkStep['turn']>
                label={t('Then turn')}
                value={s.turn}
                options={[
                  { value: 'left', label: t('Left') },
                  { value: 'right', label: t('Right') },
                ]}
                onChange={(v) => set(k, { turn: v })}
              />
            )}
          </li>
        ))}
      </ol>
      <div className="split-actions">
        <button
          type="button"
          className="btn ghost"
          onClick={() => setSteps([...steps, { length: 1000, turn: 'right' }])}
        >
          <Icon name="plus" className="sm" />
          {t('Add a wall')}
        </button>
        <button
          type="button"
          className="btn ghost"
          disabled={steps.length <= 3}
          onClick={() => setSteps(steps.slice(0, -1))}
        >
          {t('Remove the last wall')}
        </button>
      </div>
      <OutlinePreview outline={walk.outline} />
      {closing !== null ? (
        <p className="hint" role="status">
          {t('Wall {n} closes the room: {len} mm', { n: walk.outline.length, len: closing })}
        </p>
      ) : (
        walk.issues.map((m) => (
          <p key={m} className="hint warn" role="alert">
            {m}
          </p>
        ))
      )}
      <div className="split-actions">
        <button
          type="button"
          className="btn"
          disabled={walk.issues.length > 0}
          onClick={() => {
            if (make(steps)) onDone();
          }}
        >
          {t('Make the room')}
        </button>
        <button type="button" className="btn ghost" onClick={onDone}>
          {t('Cancel')}
        </button>
      </div>
    </section>
  );
}

/**
 * The tools for the selected wall (ADR-308): move it into or out of the room by a typed amount, split it at a
 * distance from its start, join it to the next wall when they line up. A refused edit says why.
 */
export function WallTools({ room, wall }: { room: Room; wall: number }) {
  const edit = useDesign((s) => s.editRoomWall);
  const len = wallLength(room, wall);
  const [by, setBy] = useState(100);
  const [at, setAt] = useState(Math.round(len / 20) * 10);
  const [why, setWhy] = useState<string | null>(null);
  const run = (op: 'move' | 'split' | 'merge', value: number) => setWhy(edit(op, wall, value));
  const issues = outlineIssues(room.outline);
  return (
    <div className="wall-tools" role="group" aria-label={t('Edit wall {n}', { n: wall + 1 })}>
      <MmField label={t('Move by')} value={by} min={1} max={30000} onChange={setBy} />
      <div className="split-actions">
        <button type="button" className="btn outline" onClick={() => run('move', by)}>
          {t('Move in')}
        </button>
        <button type="button" className="btn outline" onClick={() => run('move', -by)}>
          {t('Move out')}
        </button>
      </div>
      <MmField
        label={t('Split at (mm from the start)')}
        value={at}
        min={1}
        max={30000}
        onChange={setAt}
      />
      <div className="split-actions">
        <button type="button" className="btn outline" onClick={() => run('split', at)}>
          {t('Split the wall')}
        </button>
        {canMergeWalls(room, wall) && (
          <button type="button" className="btn outline" onClick={() => run('merge', 0)}>
            {t('Join with the next wall')}
          </button>
        )}
      </div>
      {why && (
        <p className="hint warn" role="alert">
          {why}
        </p>
      )}
      {issues.map((m) => (
        <p key={m} className="hint warn" role="alert">
          {m}
        </p>
      ))}
    </div>
  );
}
