import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { t, tr } from '@furniture-builder/i18n';
import { bindingOf } from '@furniture-builder/core/variables';
import { findInProduct } from '@furniture-builder/core/design';
import { heightDraggable } from '@furniture-builder/core/height';
import { maxResize, sizesAfterResize } from '@furniture-builder/core/partSize';
import { sizeFields } from '@furniture-builder/core/pieceSize';
import { rotationOf } from '@furniture-builder/core/projectMove';
import { parentSplit, sizeOfSpace } from './parts';
import { useDesign } from '../store/designStore';
import { takeMoveAlone } from '../store/useMoveAlone';
import { useUi } from '../store/uiStore';
import { Icon } from '../ui/icons';
import { upOneLevel } from '../ui/upLevel';
import { useAway } from './away';
import { device } from './first';

/** The steps in mm; the turn that goes with each, in degrees. */
const STEPS = [1, 10, 100] as const;
const TURN = { 1: 1, 10: 15, 100: 90 } as const;
type Step = (typeof STEPS)[number];

/**
 * A button that repeats while held. The steps add up beside the finger and are made as one change on release, so one
 * Undo takes the whole hold back; sliding off the button drops them.
 */
function Repeat({
  label,
  children,
  onSteps,
  onCount,
  once,
  disabled,
}: {
  label: string;
  children: ReactNode;
  onSteps: (n: number) => void;
  onCount: (n: number) => void;
  /** Holding does not repeat it. */
  once?: boolean;
  disabled?: boolean;
}) {
  const held = useRef<{ n: number; timer: number } | null>(null);
  /** When a finger last pressed: the click that follows it is not another step. */
  const pressed = useRef(-1000);
  const counts = useRef(onCount);
  useEffect(() => {
    counts.current = onCount;
  });
  const end = (make: boolean) => {
    const h = held.current;
    if (!h) return;
    held.current = null;
    pressed.current = performance.now();
    clearTimeout(h.timer);
    onCount(0);
    if (make) onSteps(h.n);
  };
  // A button that goes away under the finger, or an app that leaves the screen, stops counting and changes nothing.
  useEffect(() => {
    const drop = () => {
      if (!held.current) return;
      clearTimeout(held.current.timer);
      held.current = null;
      pressed.current = -1000;
      counts.current(0);
    };
    document.addEventListener('visibilitychange', drop);
    return () => {
      document.removeEventListener('visibilitychange', drop);
      drop();
    };
  }, []);
  return (
    <button
      type="button"
      className="btn icon outline"
      aria-label={label}
      disabled={disabled}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        pressed.current = Infinity;
        const h = { n: 1, timer: 0 };
        held.current = h;
        const again = (wait: number) => {
          h.timer = window.setTimeout(() => {
            h.n++;
            onCount(h.n);
            device.haptic('tick');
            again(Math.max(45, wait * 0.85));
          }, wait);
        };
        if (!once) again(420);
      }}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < r.left - 24 ||
          e.clientX > r.right + 24 ||
          e.clientY < r.top - 24 ||
          e.clientY > r.bottom + 24
        )
          end(false);
      }}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      onLostPointerCapture={() => end(false)}
      onContextMenu={(e) => e.preventDefault()}
      // A keyboard or a screen reader: no pointer came before, so the click is the step.
      onClick={() => performance.now() - pressed.current > 700 && onSteps(1)}
    >
      {children}
    </button>
  );
}

/** A size typed exactly: Enter or leaving the field keeps it, a number out of range is refused with the range. */
function Exact({
  label,
  value,
  min,
  max,
  pending,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  pending: number;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    if (text === null) return;
    const v = Number(text.trim().replace(',', '.'));
    setText(null);
    if (!text.trim() || v === value) return;
    if (!Number.isFinite(v) || v < min || v > max) {
      useUi.getState().setNotice({
        ok: false,
        text: t('{label}: enter {min} to {max} mm.', { label, min, max }),
      });
      return;
    }
    onChange(Math.round(v));
  };
  return (
    <label className="android-exact">
      <span>{label}</span>
      <input
        type="text"
        inputMode="numeric"
        enterKeyHint="done"
        autoComplete="off"
        disabled={disabled}
        value={text ?? String(value + pending)}
        onFocus={(e) => {
          setText(String(value));
          const el = e.currentTarget;
          el.select();
          // The tap puts its caret after this; a digit already typed is not selected away.
          requestAnimationFrame(() => el.value === String(value) && el.select());
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') {
            e.stopPropagation();
            setText(null);
            requestAnimationFrame(() => (e.target as HTMLElement).blur());
          }
        }}
      />
    </label>
  );
}

function StepButton({
  step,
  onStep,
  deg,
}: {
  step: Step;
  onStep: (s: Step) => void;
  /** The turn that goes with the step. */
  deg?: number;
}) {
  return (
    <button
      type="button"
      className="btn outline android-step"
      aria-label={
        deg
          ? t('Step: {mm} mm, {deg}°. Tap to change it', { mm: step, deg })
          : t('Step: {mm} mm. Tap to change it', { mm: step })
      }
      onClick={() => onStep(STEPS[(STEPS.indexOf(step) + 1) % STEPS.length])}
    >
      <span>{t('{n} mm', { n: step })}</span>
      {deg && <small>{deg}°</small>}
    </button>
  );
}

/**
 * One row under the drawing with what a selection needs most: exact steps instead of a drag (ADR-322). The sheet holds
 * everything else; the row makes no change the sheet or a drag could not make, through the same store actions, so locks,
 * checks and Undo work as they do there.
 */
export function AdjustBar() {
  const inProject = useDesign((s) => !!s.project && !s.editingItemId);
  const drilled = useDesign((s) => !!s.drillItemId && typeof s.selectedId === 'string');
  const some = useDesign((s) =>
    s.project && !s.editingItemId ? s.selectedItemIds.length > 0 : s.selectedId !== undefined,
  );
  const [step, setStep] = useState<Step>(10);
  if (!some) return null;
  return (
    <div className="android-adjust" role="toolbar" aria-label={t('Adjust the selection')}>
      {inProject && !drilled ? (
        <Pieces step={step} onStep={setStep} />
      ) : (
        <Sizes step={step} onStep={setStep} />
      )}
    </div>
  );
}

function Pieces({ step, onStep }: { step: Step; onStep: (s: Step) => void }) {
  const project = useDesign((s) => s.project)!;
  const ids = useDesign((s) => s.selectedItemIds);
  const [count, setCount] = useState(0);
  const [turning, setTurning] = useState(0);
  const [height, setHeight] = useState(false);
  const one = ids.length === 1 ? project.items.find((i) => i.id === ids[0]) : undefined;
  const hangs = !!one && heightDraggable(project, one.id);
  const vertical = height && hangs;
  /** Where the piece is now, read back from the room: locks and walls may have kept it. */
  const say = () => {
    const st = useDesign.getState();
    const piece = st.projectModel?.pieces.find((p) => p.item.id === ids[0]);
    if (!piece) return;
    useAway.setState({
      said: t('{x} mm from the left, {z} mm from the back, {y} mm up, turned {deg}°', {
        x: piece.bounds.x,
        z: piece.bounds.z,
        y: piece.bounds.y,
        deg: rotationOf(piece.item),
      }),
    });
  };
  const move = (dx: number, dz: number) => {
    const st = useDesign.getState();
    const alone = takeMoveAlone();
    if (one) st.moveItemBy(one.id, dx, dz, 1, { alone });
    else st.moveSelectionBy(dx, dz, 1, { alone });
    say();
  };
  const raise = (by: number) => {
    const pl = one?.placement;
    if (one && pl?.kind === 'wall')
      useDesign.getState().setItemHeight(one.id, pl.height + by);
    say();
  };
  const turn = (dir: 1 | -1, n: number) => {
    const st = useDesign.getState();
    if (!one) {
      st.turnSelectionBy(dir);
      say();
      return;
    }
    if (step === 100 && n === 1) st.turnItem(one.id, dir);
    else st.setRotation(one.id, (((rotationOf(one) + dir * n * TURN[step]) % 360) + 360) % 360);
    say();
  };
  const deg = one ? TURN[step] : 90;
  const pending = count ? t('{n} mm', { n: count * step }) : turning ? `${turning * deg}°` : null;
  return (
    <>
      <Repeat
        label={t('Move left by {n} mm', { n: step })}
        onCount={setCount}
        onSteps={(n) => move(-n * step, 0)}
      >
        <Icon name="chevron-left" />
      </Repeat>
      <Repeat
        label={t('Move right by {n} mm', { n: step })}
        onCount={setCount}
        onSteps={(n) => move(n * step, 0)}
      >
        <Icon name="chevron-right" />
      </Repeat>
      <Repeat
        label={
          vertical ? t('Raise by {n} mm', { n: step }) : t('Move to the back by {n} mm', { n: step })
        }
        onCount={setCount}
        onSteps={(n) => (vertical ? raise(n * step) : move(0, -n * step))}
      >
        <Icon name="chevron-up" />
      </Repeat>
      <Repeat
        label={
          vertical
            ? t('Lower by {n} mm', { n: step })
            : t('Move to the front by {n} mm', { n: step })
        }
        onCount={setCount}
        onSteps={(n) => (vertical ? raise(-n * step) : move(0, n * step))}
      >
        <Icon name="chevron-down" />
      </Repeat>
      {hangs && (
        <button
          type="button"
          className={`btn outline android-step ${vertical ? 'on' : ''}`}
          aria-pressed={vertical}
          aria-label={t('{mode}: up and down change the height on the wall', {
            mode: vertical ? t('Height') : t('Floor'),
          })}
          onClick={() => setHeight(!height)}
        >
          <span>{vertical ? t('Height') : t('Floor')}</span>
        </button>
      )}
      {pending ? (
        <output className="android-pending">{pending}</output>
      ) : (
        <StepButton step={step} onStep={onStep} deg={deg} />
      )}
      <Repeat
        label={t('Turn left by {n}°', { n: deg })}
        onCount={setTurning}
        once={!one}
        onSteps={(n) => turn(-1, n)}
      >
        <Icon name="turn-left" />
      </Repeat>
      <Repeat
        label={t('Turn right by {n}°', { n: deg })}
        onCount={setTurning}
        once={!one}
        onSteps={(n) => turn(1, n)}
      >
        <Icon name="turn-right" />
      </Repeat>
    </>
  );
}

function Sizes({ step, onStep }: { step: Step; onStep: (s: Step) => void }) {
  const design = useDesign((s) => s.design);
  const project = useDesign((s) => s.project);
  const drillId = useDesign((s) => s.drillItemId ?? s.editingItemId);
  const selectedId = useDesign((s) => s.selectedId);
  const model = useDesign((s) => s.model);
  const [count, setCount] = useState(0);
  const [axis, setAxis] = useState(0);
  const found =
    typeof selectedId === 'string' ? findInProduct(design.product, selectedId) : undefined;
  const up = (
    <button
      type="button"
      className="btn icon outline"
      aria-label={t('Up one level')}
      onClick={upOneLevel}
    >
      <Icon name="chevron-up" />
    </button>
  );
  const part = found && parentSplit(found.root, found.space.id);
  if (part) {
    const axis = part.split.axis;
    const value = sizeOfSpace(model, found.space.id, axis);
    if (value === undefined) return up;
    const across = axis === 'x';
    const item = project?.items.find((i) => i.id === drillId);
    // A size that follows a variable is changed there.
    const follows = (i: number) => !!item && !!bindingOf(item, `split:${part.split.id}:${i}`);
    const now = part.split.children.map((c) => sizeOfSpace(model, c.id, axis));
    const set = (v: number) =>
      useDesign
        .getState()
        .updateSpace(part.split.id, (s) =>
          s.kind === 'split'
            ? { ...s, sizes: sizesAfterResize(s.sizes, now, part.index, v, follows) }
            : s,
        );
    return (
      <SizeRow
        lead={up}
        label={across ? t('Width') : t('Height')}
        value={value}
        min={1}
        max={maxResize(part.split.sizes, now, part.index, follows)}
        {...{ step, onStep, count, setCount, set }}
        disabled={follows(part.index) || part.split.children.length < 2}
      />
    );
  }
  const fields = sizeFields(design.product);
  if (!fields.length) return up;
  const f = fields[axis % fields.length];
  return (
    <SizeRow
      lead={
        <button
          type="button"
          className="btn outline android-step"
          aria-label={t('{letters}: size changed: {name}. Tap for the next one', {
            letters: fields.map((x) => tr(x.label).slice(0, 1)).join(' · '),
            name: tr(f.label),
          })}
          onClick={() => setAxis((axis + 1) % fields.length)}
        >
          <span>
            {fields.map((x, i) => (
              <Fragment key={x.key}>
                {i > 0 && ' · '}
                <span className={x === f ? 'android-axis-on' : undefined}>
                  {tr(x.label).slice(0, 1)}
                </span>
              </Fragment>
            ))}
          </span>
        </button>
      }
      label={tr(f.label)}
      value={f.value}
      min={f.min}
      max={f.max}
      set={(v) => useDesign.getState().resizePiece(f.key, v)}
      {...{ step, onStep, count, setCount }}
      disabled={design.bindings?.some((b) => b.target === f.key)}
    />
  );
}

function SizeRow({
  lead,
  label,
  value,
  min,
  max,
  step,
  onStep,
  count,
  setCount,
  set,
  disabled,
}: {
  lead: ReactNode;
  label: string;
  value: number;
  min: number;
  max: number;
  step: Step;
  onStep: (s: Step) => void;
  /** Steps held so far, with their sign. */
  count: number;
  setCount: (n: number) => void;
  set: (v: number) => void;
  disabled?: boolean;
}) {
  /** The last whole step inside the limits: the buttons stop there, they do not jump. */
  const within = (n: number) => {
    const v = value + n * step;
    return v < min || v > max ? (n < 0 ? Math.max(min, v) : Math.min(max, v)) - value : n * step;
  };
  const by = (n: number) => {
    const d = within(n);
    if (d) {
      set(value + d);
      useAway.setState({ said: `${label}: ${t('{n} mm', { n: value + d })}` });
    } else {
      device.haptic('reject');
      useAway.setState({ said: t('{label}: enter {min} to {max} mm.', { label, min, max }) });
    }
  };
  return (
    <>
      {lead}
      <Repeat
        label={t('{label}: smaller by {n} mm', { label, n: step })}
        onCount={(n) => setCount(-n)}
        onSteps={(n) => by(-n)}
        disabled={disabled}
      >
        <span aria-hidden="true">−</span>
      </Repeat>
      <Exact
        label={label}
        value={value}
        min={min}
        max={max}
        pending={within(count)}
        disabled={disabled}
        onChange={set}
      />
      <Repeat
        label={t('{label}: larger by {n} mm', { label, n: step })}
        onCount={setCount}
        onSteps={by}
        disabled={disabled}
      >
        <span aria-hidden="true">+</span>
      </Repeat>
      <StepButton step={step} onStep={onStep} />
    </>
  );
}
