/**
 * Fill the room (ADR-173): a room (its shape and sizes, or the open project's room), which walls to fill, then
 * suggested whole-room mixes built on Fill a wall (ADR-103/104) with a corner cabinet at each inside corner. Refine
 * narrows them; "Use this mix" saves and opens a project, or adds the pieces to the open project. The mixes are
 * worked out in `src/core/roomfill.ts`; this file only collects the answers and shows the result.
 */
import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import {
  BASE_HEIGHT,
  TALL_HEIGHT,
  WALL_DEPTH,
  WALL_HEIGHT,
  MIXES_FIRST,
  WALL_DEFAULTS,
  type TallPosition,
  type WallField,
  type WallRow,
} from '../core/wallfill';
import { CURRENCY_ID, DEFAULT_CURRENCY, formatMoney, parseMoney } from '../core/prices';
import { builtInStyles, yourStyles, type Style } from '../core/styles';
import { listProjects, saveProject } from '../store/libraryStore';
import { usePrices } from '../store/priceStore';
import {
  checkRoom,
  isRectangle,
  suggestRoomMixes,
  type CornerKind,
  type RoomInput,
  type RoomIssue,
  type RoomMix,
} from '../core/roomfill';
import {
  checkRoomSizes,
  DEFAULT_ROOM_HEIGHT,
  shapeOutline,
  wallLength,
  type Room,
  type RoomFeature,
  type RoomShape,
  type RoomSizeField,
  type ShapeSizes,
} from '../core/room';
import { familySize, type RoomUse } from '../core/roomFamilies';
import { useDesign } from '../store/designStore';
import { ErrorAlert, Segmented, Steps } from './controls';
import { Dialog } from './Dialogs';
import { Icon } from './icons';
import { RoomFeatures } from './RoomFeatures';
import {
  FillFooter,
  Field,
  MixCardFrame,
  mixPicture,
  RefineFields,
  RowAndTallChoices,
  Problems,
  ResultProblems,
  num,
  opt,
} from './fillParts';

type StepId = 'room' | 'walls' | 'mixes' | 'refine';
const STEPS: { id: StepId; label: string }[] = [
  { id: 'room', label: t('Room') },
  { id: 'walls', label: t('Walls') },
  { id: 'mixes', label: t('Suggestions') },
  { id: 'refine', label: t('Refine') },
];

/** What the user typed, kept as text so a wrong entry shows as a problem instead of vanishing (ADR-008). */
interface Form {
  /** What the room is (G-446): kitchen cabinets, wardrobes, or bookcases and a desk. */
  use: RoomUse;
  shape: RoomShape;
  width: string;
  depth: string;
  cutWidth: string;
  cutDepth: string;
  offset: string;
  roomHeight: string;
  pieceDepth: string;
  tallDepth: string;
  minWidth: string;
  maxWidth: string;
  baseHeight: string;
  tallCount: string;
  tallPosition: TallPosition | 'auto';
  shelves: string;
  drawers: string;
  door: string;
  wallRow: WallRow;
  wallHeight: string;
  corner: CornerKind;
  /** Tall cabinet height and wall cabinet depth (ADR-204). */
  tallHeight: string;
  wallDepth: string;
  /** The room's doors, windows and other features (ADR-204). */
  features: RoomFeature[];
  /** Budget ceiling as typed (empty = none), the style's id ('' = Any), an island or a peninsula and its walkway. */
  ceiling: string;
  style: string;
  island: boolean;
  peninsula: boolean;
  walkway: string;
}

const START: Form = {
  use: 'kitchen',
  shape: 'rectangle',
  width: '3600',
  depth: '3000',
  cutWidth: '1500',
  cutDepth: '1500',
  offset: '0',
  roomHeight: String(DEFAULT_ROOM_HEIGHT),
  pieceDepth: '560',
  tallDepth: '',
  minWidth: String(WALL_DEFAULTS.minWidth),
  maxWidth: String(WALL_DEFAULTS.maxWidth),
  baseHeight: String(BASE_HEIGHT),
  tallCount: '',
  tallPosition: 'auto',
  shelves: '',
  drawers: '',
  door: '',
  wallRow: 'always',
  wallHeight: String(WALL_HEIGHT),
  corner: 'blind',
  tallHeight: String(TALL_HEIGHT),
  wallDepth: String(WALL_DEPTH),
  features: [],
  ceiling: '',
  style: '',
  island: false,
  peninsula: false,
  // No prefilled walkway: the user's own size (ADR-010, ADR-073).
  walkway: '',
};

/** The cabinet depth and height a room type starts with: the kitchen's, or its family template's (G-446). */
const startSizes = (use: RoomUse): Pick<Form, 'pieceDepth' | 'tallHeight'> => {
  if (use === 'kitchen') return { pieceDepth: START.pieceDepth, tallHeight: START.tallHeight };
  const s = familySize(use);
  return { pieceDepth: String(s.depth), tallHeight: String(s.height) };
};
/** Another room type: the sizes still at their starting values follow it, a size the user typed stays. */
function withUse(f: Form, use: RoomUse): Form {
  const was = startSizes(f.use),
    now = startSizes(use);
  return {
    ...f,
    use,
    pieceDepth: f.pieceDepth === was.pieceDepth ? now.pieceDepth : f.pieceDepth,
    tallHeight: f.tallHeight === was.tallHeight ? now.tallHeight : f.tallHeight,
  };
}

const sizesOf = (f: Form): ShapeSizes => ({
  width: num(f.width),
  depth: num(f.depth),
  cutWidth: num(f.cutWidth),
  cutDepth: num(f.cutDepth),
  offset: num(f.offset),
});

/** The form field a problem names (ADR-193): a room size, or one of Fill a wall's answers. */
const SIZE_FIELD: Record<RoomSizeField, keyof Form> = {
  width: 'width',
  depth: 'depth',
  height: 'roomHeight',
  cutWidth: 'cutWidth',
  cutDepth: 'cutDepth',
  offset: 'offset',
};
const WALL_FIELD: Partial<Record<WallField, keyof Form>> = {
  depth: 'pieceDepth',
  tallDepth: 'tallDepth',
  minWidth: 'minWidth',
  maxWidth: 'maxWidth',
  baseHeight: 'baseHeight',
  wallHeight: 'wallHeight',
  tallHeight: 'tallHeight',
  wallDepth: 'wallDepth',
  tallCount: 'tallCount',
  shelves: 'shelves',
  drawers: 'drawers',
  door: 'door',
};
/** The step that asks about the field a problem names; ticked walls and the cabinet depths are on Walls. */
function stepOf(d: RoomIssue): StepId {
  if (d.code === 'room-size') return 'room';
  // The island's and the peninsula's walkway is asked on Refine (ADR-210, G-445).
  if (d.code.startsWith('room-island') || d.code.startsWith('room-peninsula')) return 'refine';
  const f = fieldOf(d);
  return !f || f === 'pieceDepth' || f === 'tallDepth' ? 'walls' : 'refine';
}

function fieldOf(d: RoomIssue): keyof Form | undefined {
  if (!d.field) return undefined;
  // The island's walkway (ADR-248).
  if (d.field === 'walkway') return 'walkway';
  return d.code === 'room-size'
    ? SIZE_FIELD[d.field as RoomSizeField]
    : WALL_FIELD[d.field as WallField];
}

/** The room from the form: a ready shape and its sizes (ADR-059), with its doors, windows and features (ADR-204). */
function roomOf(f: Form): Room {
  const sizes = sizesOf(f);
  return {
    height: num(f.roomHeight),
    outline: shapeOutline(f.shape, sizes),
    features: f.features,
    shape: { kind: f.shape, sizes },
  };
}

/** What Fill the room needs beyond the form (ADR-210): the styles to pick from and the prices to estimate with. */
interface Extras {
  styles: Style[];
  prices: RoomInput['prices'];
}

function toInput(f: Form, room: Room, walls: number[], extras?: Extras): RoomInput {
  const ceiling = f.ceiling.trim() ? parseMoney(f.ceiling) : null;
  const style = f.style ? extras?.styles.find((s) => s.id === f.style) : undefined;
  const shared = {
    ...(ceiling !== null ? { ceiling } : {}),
    ...(style ? { style } : {}),
    prices: extras?.prices ?? [],
    room,
    walls,
    depth: num(f.pieceDepth),
    minWidth: opt(f.minWidth),
    maxWidth: opt(f.maxWidth),
    tallHeight: opt(f.tallHeight),
  };
  // Only the answers its steps ask for (G-446): a kitchen answer left wrong never blocks a bedroom.
  if (f.use !== 'kitchen') return { ...shared, use: f.use };
  return {
    ...shared,
    // Only a rectangle room takes an island (ADR-210): the tick is kept but not sent for another shape.
    ...(f.island && isRectangle(room) ? { island: { walkway: opt(f.walkway) } } : {}),
    ...(f.peninsula ? { peninsula: { walkway: opt(f.walkway) } } : {}),
    tallDepth: opt(f.tallDepth),
    baseHeight: opt(f.baseHeight),
    tallCount: opt(f.tallCount),
    tallPosition: f.tallPosition === 'auto' ? undefined : f.tallPosition,
    atLeast: { shelves: opt(f.shelves), drawers: opt(f.drawers), door: opt(f.door) },
    wallRow: f.wallRow,
    wallHeight: opt(f.wallHeight),
    wallDepth: opt(f.wallDepth),
    corner: f.corner,
  };
}

function MixCard({
  m,
  onUse,
  label,
  currency,
}: {
  m: RoomMix;
  onUse: () => void;
  label: string;
  currency: string;
}) {
  const src = useMemo(() => mixPicture(m), [m]);
  return (
    <MixCardFrame
      src={src}
      alt={t('Room mix: {summary}', { summary: m.summary })}
      warnings={m.warnings}
      label={label}
      onUse={onUse}
    >
      {m.walls.map((w) => (
        <span key={w.wall} className="wz-card-label num">
          {t('Wall {n}: {w} mm', { n: w.wall + 1, w: w.widths })}
        </span>
      ))}
      <span className="wz-card-label">
        {m.corners
          ? t('{summary} · {n|# corner cabinet|# corner cabinets}', {
              summary: m.summary,
              n: m.corners,
            })
          : m.summary}
      </span>
      {m.island && (
        <span className="wz-card-label">{t('Island: {summary}', { summary: m.island })}</span>
      )}
      {m.peninsula && (
        <span className="wz-card-label">{t('Peninsula: {summary}', { summary: m.peninsula })}</span>
      )}
      <span className="wz-card-label num">
        {t('Estimate {total} {currency}', { total: formatMoney(m.estimate.total), currency })}
        {m.estimate.missing.length > 0 &&
          ` · ${t('{n|# line|# lines} without a price', { n: m.estimate.missing.length })}`}
      </span>
    </MixCardFrame>
  );
}

export function RoomFillDialog({
  open,
  onClose,
  onOpened,
  addTo = false,
}: {
  open: boolean;
  onClose: () => void;
  onOpened: () => void;
  /** Fill the open project's room and add the pieces to it (Project ⋯ → Fill the room…). */
  addTo?: boolean;
}) {
  return (
    <Dialog open={open} onClose={onClose} title={t('Fill the room')} wide>
      {open && <RoomFill onClose={onClose} onOpened={onOpened} addTo={addTo} />}
    </Dialog>
  );
}

function RoomFill({
  onClose,
  onOpened,
  addTo,
}: {
  onClose: () => void;
  onOpened: () => void;
  addTo: boolean;
}) {
  const openProject = useDesign((s) => s.openProject);
  const projectRoom = useDesign((s) => (addTo ? s.project?.room : undefined));
  // Add mode: the mixes are checked with the open project's pieces (ADR-248).
  const intoProject = useDesign((s) => (addTo ? (s.project ?? undefined) : undefined));
  const fillRoom = useDesign((s) => s.fillRoom);
  const uid = useId();
  const [form, setForm] = useState<Form>(START);
  // The answers the cards were made from; none until they are first applied (ADR-193).
  const [applied, setApplied] = useState<{ form: Form; walls: number[] } | null>(null);
  const [step, setStep] = useState<StepId>(projectRoom ? 'walls' : 'room');
  const [problems, setProblems] = useState<RoomIssue[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const room = useMemo(() => projectRoom ?? roomOf(form), [projectRoom, form]);
  const [walls, setWalls] = useState<number[] | null>(null);
  const ticked = walls ?? room.outline.map((_, i) => i);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  // Styles (ADR-123): the built-in ones and yours, from your saved projects (ADR-210).
  const [mine, setMine] = useState<Style[]>([]);
  useEffect(() => {
    let live = true;
    listProjects()
      .then(
        (rows) => live && setMine(yourStyles(rows.flatMap((r) => (r.project ? [r.project] : [])))),
      )
      .catch(() => live && setMine([]));
    return () => {
      live = false;
    };
  }, []);
  const styles = useMemo(() => [...builtInStyles(), ...mine], [mine]);
  // The user's prices for each mix's estimate (ADR-172, ADR-210).
  const prices = usePrices((s) => s.prices);
  const loadPrices = usePrices((s) => s.load);
  useEffect(() => loadPrices(), [loadPrices]);
  const currency = useMemo(
    () => prices.find((p) => p.id === CURRENCY_ID)?.text ?? DEFAULT_CURRENCY,
    [prices],
  );
  const result = useMemo(
    () =>
      applied
        ? suggestRoomMixes({
            ...toInput(applied.form, projectRoom ?? roomOf(applied.form), applied.walls, {
              styles,
              prices,
            }),
            ...(intoProject ? { into: intoProject } : {}),
          })
        : null,
    [applied, projectRoom, intoProject, styles, prices],
  );
  const badCeiling = form.ceiling.trim() !== '' && parseMoney(form.ceiling) === null;
  const rectangle = isRectangle(room);
  const problemId = (i: number) => `${uid}-problem-${i}`;
  const problem = (k: keyof Form) =>
    problems
      .map((d, i) => (fieldOf(d) === k ? problemId(i) : ''))
      .filter(Boolean)
      .join(' ') || undefined;
  // Leaving the Room step checks its sizes first; a wrong one keeps the user there, named (ADR-008, ADR-193).
  const go = (s: StepId) => {
    if (step === 'room' && s !== 'room' && !projectRoom) {
      const bad = checkRoomSizes(form.shape, sizesOf(form), num(form.roomHeight));
      if (bad.length) {
        setProblems(bad);
        return;
      }
    }
    setProblems([]);
    setStep(s);
    document.querySelector('.dialog[open] .dialog-body')?.scrollTo({ top: 0 });
  };
  const suggest = () => {
    const bad = checkRoom(toInput(form, room, ticked));
    if (bad.length) {
      setProblems(bad);
      // Suggestions has no fields: the user goes to the step that holds the first problem.
      if (step === 'mixes') setStep(stepOf(bad[0]));
      return;
    }
    setApplied({ form, walls: ticked });
    go('mixes');
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 'room') go('walls');
    else if (step === 'mixes') go('refine');
    else suggest();
  };
  const use = async (m: RoomMix) => {
    try {
      if (addTo) fillRoom(m.project);
      else {
        await saveProject(m.project);
        openProject(m.project);
      }
      onClose();
      onOpened();
    } catch {
      setSaveError(t('The project could not be saved in this browser’s storage.'));
    }
  };
  const shapes: { value: RoomShape; label: string }[] = [
    { value: 'rectangle', label: t('Rectangle') },
    { value: 'l-shape', label: t('L') },
    { value: 'u-shape', label: t('U') },
    { value: 'alcove', label: t('Alcove') },
  ];
  const kitchen = form.use === 'kitchen';
  const roomType = (
    <>
      <Segmented<RoomUse>
        label={t('Room type')}
        value={form.use}
        onChange={(v) => setForm((f) => withUse(f, v))}
        options={[
          { value: 'kitchen', label: tr('Kitchen') },
          { value: 'bedroom', label: tr('Bedroom') },
          { value: 'office', label: tr('Home office') },
        ]}
      />
      <p className="hint">
        {
          {
            kitchen: t(
              'Kitchen cabinets on every filled wall, with a corner cabinet at each inside corner.',
            ),
            bedroom: t(
              'Wardrobes on every filled wall; no corner cabinets, and corners stay clear so the doors open.',
            ),
            office: t('Bookcases on every filled wall and one desk; no corner cabinets.'),
          }[form.use]
        }
      </p>
    </>
  );
  return (
    <form className="wizard wall-fill room-fill" onSubmit={submit} noValidate>
      <Steps
        label={t('Fill the room steps')}
        current={step}
        onSelect={(id) => (id === 'mixes' ? suggest() : go(id as StepId))}
        steps={STEPS.filter((s) => s.id !== 'room' || !projectRoom).map((s) => ({
          ...s,
          // The Room step is left only with its sizes right; Walls is done once the answers are applied (ADR-193).
          done: (s.id === 'room' && step !== 'room') || (s.id === 'walls' && applied !== null),
        }))}
      />
      {step === 'room' && !projectRoom && (
        <section aria-label={t('Room')}>
          <h3>{t('Room')}</h3>
          <p className="hint">
            {t('A ready shape and its sizes, in mm, with its doors, windows and other features.')}
          </p>
          {roomType}
          <Segmented
            label={t('Shape')}
            value={form.shape}
            onChange={(v) => {
              setForm((f) => ({ ...f, shape: v }));
              // Another shape has other walls: every wall is ticked again (ADR-193).
              setWalls(null);
            }}
            options={shapes}
          />
          <div className="wf-grid">
            <Field
              label={t('Width')}
              value={form.width}
              onChange={set('width')}
              problem={problem('width')}
            />
            <Field
              label={t('Depth')}
              value={form.depth}
              onChange={set('depth')}
              problem={problem('depth')}
            />
            <Field
              label={t('Room height')}
              value={form.roomHeight}
              onChange={set('roomHeight')}
              problem={problem('roomHeight')}
            />
            {form.shape !== 'rectangle' && (
              <>
                <Field
                  label={t('Cut width')}
                  value={form.cutWidth}
                  onChange={set('cutWidth')}
                  problem={problem('cutWidth')}
                />
                <Field
                  label={t('Cut depth')}
                  value={form.cutDepth}
                  onChange={set('cutDepth')}
                  problem={problem('cutDepth')}
                />
                <Field
                  label={t('Cut offset')}
                  value={form.offset}
                  onChange={set('offset')}
                  problem={problem('offset')}
                />
              </>
            )}
          </div>
          <RoomFeatures
            room={room}
            onChange={(r) => setForm((f) => ({ ...f, features: r.features }))}
          />
          <Problems list={problems} idOf={problemId} />
        </section>
      )}
      {step === 'walls' && (
        <section aria-label={t('Walls')}>
          <h3>{t('Walls')}</h3>
          <p className="hint">
            {projectRoom
              ? t('This project’s room, with its doors and windows. Tick the walls to fill.')
              : t('Tick the walls to fill; every wall is ticked to start with.')}
          </p>
          <ul className="wf-walls" role="group" aria-label={t('Walls to fill')}>
            {room.outline.map((_, i) => (
              <li key={i}>
                <label>
                  <input
                    type="checkbox"
                    checked={ticked.includes(i)}
                    onChange={(e) =>
                      setWalls(
                        e.target.checked
                          ? [...ticked, i].sort((a, b) => a - b)
                          : ticked.filter((w) => w !== i),
                      )
                    }
                  />{' '}
                  {t('Wall {n}, {len} mm', { n: i + 1, len: wallLength(room, i) })}
                </label>
              </li>
            ))}
          </ul>
          {/* The cabinet depths come before the cards, as in Fill a wall (ADR-193). */}
          <h4>{t('Cabinets')}</h4>
          {projectRoom && roomType}
          <div className="wf-grid">
            <Field
              label={t('Depth')}
              value={form.pieceDepth}
              onChange={set('pieceDepth')}
              problem={problem('pieceDepth')}
            />
            {kitchen && (
              <Field
                label={t('Tall cabinet depth')}
                value={form.tallDepth}
                onChange={set('tallDepth')}
                placeholder={t('same as depth')}
                problem={problem('tallDepth')}
              />
            )}
          </div>
          <Problems list={problems} idOf={problemId} />
        </section>
      )}
      {step === 'refine' && (
        <section aria-label={t('Refine')}>
          <h3>{t('Refine')}</h3>
          <p className="hint">
            {t(
              'Leave a field empty for any. Applied to every ticked wall; shelves wider than the shelf-span guidance get a centre divider.',
            )}
          </p>
          {kitchen ? (
            <RefineFields form={form} set={set} problem={problem} />
          ) : (
            <div className="wf-grid">
              <Field
                label={t('Min piece width')}
                value={form.minWidth}
                onChange={set('minWidth')}
                problem={problem('minWidth')}
              />
              <Field
                label={t('Max piece width')}
                value={form.maxWidth}
                onChange={set('maxWidth')}
                problem={problem('maxWidth')}
              />
              <Field
                label={t('Tall cabinet height')}
                value={form.tallHeight}
                onChange={set('tallHeight')}
                problem={problem('tallHeight')}
              />
            </div>
          )}
          {kitchen && (
            <>
              <Segmented
                label={t('Corner cabinet')}
                value={form.corner}
                onChange={(v) => setForm((f) => ({ ...f, corner: v }))}
                options={[
                  { value: 'blind', label: t('Blind corner') },
                  { value: 'l-shape', label: t('L corner') },
                  { value: 'none', label: t('None') },
                ]}
              />
              <RowAndTallChoices form={form} onChange={(p) => setForm((f) => ({ ...f, ...p }))} />
            </>
          )}
          <div className="wf-grid">
            <Field
              label={t('Budget ceiling')}
              value={form.ceiling}
              onChange={set('ceiling')}
              problem={badCeiling ? `${uid}-ceiling` : undefined}
              unit={currency}
              placeholder={t('none')}
              hint={t('Mixes whose estimate is above it are hidden.')}
            />
            <div className="field">
              <label htmlFor="room-fill-style">{t('Style')}</label>
              <select
                id="room-fill-style"
                value={form.style}
                onChange={(e) => setForm((f) => ({ ...f, style: e.target.value }))}
              >
                <option value="">{t('Any')}</option>
                {styles.map((st) => (
                  <option key={st.id} value={st.id}>
                    {tr(st.name)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {badCeiling && (
            <p id={`${uid}-ceiling`} className="alert error" role="alert">
              <Icon name="alert-circle" className="sm" />
              <span>{t('The budget ceiling is not an amount; it is not applied.')}</span>
            </p>
          )}
          {kitchen && (
            <>
              <label className="toggle small">
                <input
                  type="checkbox"
                  checked={form.island && rectangle}
                  disabled={!rectangle}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      island: e.target.checked,
                      peninsula: f.peninsula && !e.target.checked,
                    }))
                  }
                />
                <span>{t('Add an island')}</span>
              </label>
              {!rectangle && <p className="hint">{t('An island needs a rectangle room.')}</p>}
              {/* One or the other: ticking one unticks the other (G-445). */}
              <label className="toggle small">
                <input
                  type="checkbox"
                  checked={form.peninsula}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      peninsula: e.target.checked,
                      island: f.island && !e.target.checked,
                    }))
                  }
                />
                <span>{t('Add a peninsula')}</span>
              </label>
              {form.peninsula && (
                <p className="hint">
                  {t(
                    'Base cabinets square to the end of a wall’s run. The wall beside that end is not filled.',
                  )}
                </p>
              )}
              {((form.island && rectangle) || form.peninsula) && (
                <Field
                  label={t('Walkway width')}
                  value={form.walkway}
                  onChange={set('walkway')}
                  problem={problem('walkway')}
                  hint={
                    form.peninsula
                      ? t(
                          'Your walkway around the peninsula: in front of it, behind it and past its end.',
                        )
                      : t('Your walkway around the island, in front of it and behind it.')
                  }
                />
              )}
            </>
          )}
          <Problems list={problems} idOf={problemId} />
        </section>
      )}
      {step === 'mixes' && result && (
        <section className="wz-suggest" aria-label={t('Suggested room mixes')}>
          <div className="card-title">
            <span>{t('Suggested room mixes')}</span>
            <span className="hint">
              {t('{n|# wall|# walls} · best {k}, each checked for problems', {
                n: applied?.walls.length ?? 0,
                k: MIXES_FIRST,
              })}
            </span>
          </div>
          {!!result.overBudget && result.mixes.length > 0 && (
            <p className="alert info" role="status">
              <Icon name="info" className="sm" />
              <span>{t('{n|# mix|# mixes} over the budget hidden', { n: result.overBudget })}</span>
            </p>
          )}
          {!!result.overBudget && !result.mixes.length && (
            <p className="alert error" role="status">
              <Icon name="alert-circle" className="sm" />
              <span>
                {t('No mix fits the budget; the cheapest is {total}.', {
                  total: `${formatMoney(result.cheapest ?? 0)} ${currency}`,
                })}
              </span>
            </p>
          )}
          <ResultProblems problems={result.problems} />
          {result.mixes.length > 0 && (
            <ul className="wz-cards wf-cards">
              {result.mixes.map((m) => (
                <MixCard
                  key={m.key}
                  m={m}
                  label={addTo ? t('Add this mix') : t('Use this mix')}
                  currency={currency}
                  onUse={() => void use(m)}
                />
              ))}
            </ul>
          )}
          <ErrorAlert message={saveError} />
        </section>
      )}
      <FillFooter
        backDisabled={step === 'room' || (step === 'walls' && !!projectRoom)}
        // Back to Suggestions with nothing applied yet makes them from the typed answers (ADR-193).
        onBack={() =>
          step === 'refine' && !applied
            ? suggest()
            : go(step === 'refine' ? 'mixes' : step === 'mixes' ? 'walls' : 'room')
        }
        onClose={onClose}
        submit={
          step === 'room'
            ? t('Next')
            : step === 'walls'
              ? t('Show suggestions')
              : step === 'mixes'
                ? t('Refine')
                : t('Suggest again')
        }
      />
    </form>
  );
}
