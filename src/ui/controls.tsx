import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { scrollBehavior } from '../shared/scroll';
import { t } from '@furniture-builder/i18n';
import { clamp } from '@furniture-builder/core/clamp';
import { Icon, type IconName } from './icons';
import { useUi } from '../store/uiStore';
import { useGroupOpen, useShowGroup, type GroupTag } from './DrawerGroups';

/**
 * Escape in a field whose typed text is not saved yet restores the saved value and stops there, so the dialog or sheet
 * around the field stays open; a second Escape, with nothing to restore, closes it.
 */
export function escapeRestores(e: ReactKeyboardEvent, changed: boolean, restore: () => void) {
  if (e.key !== 'Escape' || !changed) return;
  e.preventDefault();
  e.stopPropagation();
  restore();
}

/**
 * Whole-millimetre input. Commits on blur or Enter so typing "1" on the way to "1200" never rebuilds a 1 mm cabinet.
 * What is typed stays on screen until it is valid or Escape restores the saved value (ADR-253, ADR-254, as ADR-199):
 * an invalid draft keeps its error after blur; "." and "," stay in the text, so "2.5" is refused, never read as 25.
 */
export function MmField({
  label,
  value,
  onChange,
  min = 0,
  max = 10000,
  step = 10,
  unit = t('mm'),
  hint,
  info,
  disabled = false,
  trailing,
  commitSame = false,
  error,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: string;
  /** An `InfoTip` shown beside the label (ADR-113). */
  info?: ReactNode;
  /** Shown but not changeable (a size-locked piece, ADR-122). */
  disabled?: boolean;
  /** A control after the field, inside its box (the ƒ bind button, ADR-166). */
  trailing?: ReactNode;
  /** Commit the shown value even when it equals `value` (a group whose pieces differ, ADR-253). */
  commitSame?: boolean;
  /** A problem with the saved value, named at this field (a room size, ADR-257); the range error comes first. */
  error?: string;
}) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  // Value changed from outside (undo, preset, stepper): show it. Adjusting state during render, not in an effect.
  if (seen !== value) {
    setSeen(value);
    setText(String(value));
  }
  const parsed = Number(text);
  const valid = text.trim() !== '' && Number.isInteger(parsed) && parsed >= min && parsed <= max;
  const problem = !valid ? t('Whole number from {min} to {max}.', { min, max }) : error;
  const commit = () => {
    if (valid && (parsed !== value || commitSame)) {
      onChange(parsed);
      // If the parent refuses the edit, display its authoritative value (ADR-199).
      // An accepted update supplies a new value on the next render, as for an external edit.
      setText(String(value));
    }
    // An invalid draft stays, marked, until it is fixed or Escape restores the value (ADR-253).
  };
  // The steppers step from the stored value and clear any draft.
  const bump = (d: number) => {
    setText(String(value));
    onChange(clamp(value + d, min, max));
  };
  return (
    <div className="field">
      {withInfo(<label htmlFor={id}>{label}</label>, info)}
      <div className={`mm ${problem ? 'invalid' : ''} ${trailing ? 'with-trailing' : ''}`}>
        <button
          type="button"
          className="step"
          aria-label={t('Decrease {label}', { label })}
          disabled={disabled || value - step < min}
          onClick={() => bump(-step)}
        >
          −
        </button>
        <input
          id={id}
          // The iOS numeric keypad has no minus key.
          inputMode={min < 0 ? undefined : 'numeric'}
          value={text}
          disabled={disabled}
          aria-invalid={!!problem}
          aria-describedby={problem ? `${id}-err` : undefined}
          onChange={(e) => setText(e.target.value.replace(/[^\d.,-]/g, ''))}
          // Under a finger there is no Ctrl+A: typing replaces the number instead of adding digits to it.
          onFocus={(e) => {
            if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) {
              const el = e.target;
              const was = el.value;
              el.select();
              // The tap puts its caret after this; a digit already typed is not selected away.
              requestAnimationFrame(() => el.value === was && el.select());
            }
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            // Enter leaves the field; the blur commits, once (committing here too made two undo steps).
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            escapeRestores(e, text !== String(value), () => setText(String(value)));
          }}
        />
        <span className="unit">{unit}</span>
        <button
          type="button"
          className="step"
          aria-label={t('Increase {label}', { label })}
          disabled={disabled || value + step > max}
          onClick={() => bump(step)}
        >
          +
        </button>
        {trailing}
      </div>
      {problem && (
        <p className="field-error" id={`${id}-err`} role={valid ? 'alert' : undefined}>
          {problem}
        </p>
      )}
      {!problem && hint && <p className="hint">{hint}</p>}
    </div>
  );
}

/**
 * Roving tab stop of a single-choice group (ADR-202, G-361): only the selected option is a Tab stop, the first when
 * none is selected. `i` is the option's place, `anyOn` whether any option of the group is selected.
 */
export const rovingTab = (on: boolean, i: number, anyOn: boolean): 0 | -1 =>
  on || (!anyOn && i === 0) ? 0 : -1;

/**
 * Arrow keys of a single-choice group (ADR-202): on the group's `onKeyDown`, ←/↑ and →/↓ move to the previous or next
 * enabled option and select it, wrapping; Home and End go to the first and last. Selecting is the option's own click.
 */
export function rovingKeys(e: ReactKeyboardEvent<HTMLElement>): void {
  const step =
    e.key === 'ArrowLeft' || e.key === 'ArrowUp'
      ? -1
      : e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'Home' || e.key === 'End'
          ? 0
          : null;
  if (step === null || e.altKey || e.ctrlKey || e.metaKey) return;
  const options = [
    ...e.currentTarget.querySelectorAll<HTMLButtonElement>(
      ':scope > button[role="radio"], :scope > button[role="tab"]',
    ),
  ].filter((b) => !b.disabled);
  if (!options.length) return;
  const at = options.indexOf(document.activeElement as HTMLButtonElement);
  if (at < 0) return;
  const n = options.length;
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (at + step + n) % n;
  e.preventDefault();
  e.stopPropagation();
  options[next].focus();
  if (next !== at) options[next].click();
}

export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
  info,
  wrap = false,
}: {
  label: string;
  value: T;
  /** `ariaLabel` names an option apart from a same-named one elsewhere (flow cost audit 2026-12-08, P12). */
  options: { value: T; label: ReactNode; title?: string; ariaLabel?: string }[];
  onChange: (v: T) => void;
  info?: ReactNode;
  /** Labels stay whole on one line and the control wraps to a second row when it runs out of room (ADR-202). */
  wrap?: boolean;
}) {
  const id = useId();
  const anyOn = options.some((o) => o.value === value);
  return (
    <div className="field">
      {withInfo(
        <span id={id} className="field-label">
          {label}
        </span>,
        info,
      )}
      <div
        className={wrap ? 'segmented wrap' : 'segmented'}
        role="radiogroup"
        aria-labelledby={id}
        onKeyDown={rovingKeys}
      >
        {options.map((o, i) => (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={o.value === value}
            tabIndex={rovingTab(o.value === value, i, anyOn)}
            title={o.title}
            aria-label={o.ariaLabel}
            className={o.value === value ? 'on' : ''}
            // The checked option does nothing again (mobile review 2026-12-09, F11: Door re-tapped asked a question).
            onClick={() => o.value !== value && onChange(o.value)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  info,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  info?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      {withInfo(<label htmlFor={id}>{label}</label>, info)}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
  info,
  name,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  info?: ReactNode;
  /** The accessible name when the visible label is shortened (ADR-112). */
  name?: string;
  disabled?: boolean;
}) {
  return withInfo(
    <label className="toggle">
      <input
        type="checkbox"
        aria-label={name}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>,
    info,
  );
}

export function Counter({
  label,
  value,
  min,
  max,
  onChange,
  info,
  name,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  info?: ReactNode;
  /** What the − and + buttons name when the visible label is shared, e.g. one counter per compartment (ADR-194). */
  name?: string;
}) {
  const what = (name ?? label).toLowerCase();
  return (
    <div className="field">
      {withInfo(<span className="field-label">{label}</span>, info)}
      <div className="counter">
        <button
          type="button"
          aria-label={t('Fewer {label}', { label: what })}
          disabled={value <= min}
          onClick={() => onChange(value - 1)}
        >
          −
        </button>
        <output aria-live="polite">{value}</output>
        <button
          type="button"
          aria-label={t('More {label}', { label: what })}
          disabled={value >= max}
          onClick={() => onChange(value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

/**
 * Collapsible section, folded the same on a phone and a desktop (ADR-312 brings the folds back to the phone sheet,
 * replacing ADR-295's flat blocks). `id` lets the steps rail open and scroll to it. `openOn`: while it is non-empty the group
 * opens itself, and again whenever it changes (an error it holds is never left folded away, ADR-008, ADR-117).
 */
export function Group({
  title,
  children,
  defaultOpen = true,
  id,
  info,
  openOn,
  locked,
  drawerGroup,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
  /** The drawer group the block belongs to (ADR-313); none = the summary, always shown. */
  drawerGroup?: GroupTag;
  id?: string;
  /** An `InfoTip` on the title row (ADR-113); it sits beside the summary, never inside it. */
  info?: ReactNode;
  openOn?: string;
  /** Why the group's controls are off (a board or construction lock, ADR-211); shown as its hint. */
  locked?: string | null;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (openOn && ref.current) ref.current.open = true;
  }, [openOn]);
  // What the user opened or closed is kept for the session, so a change of selection never refolds it (ADR-267).
  const key = id ?? title;
  const kept = useUi((s) => s.groupOpen[key]);
  const setGroupOpen = useUi((s) => s.setGroupOpen);
  const show = useShowGroup(drawerGroup);
  // Shown as its drawer group's content (ADR-313): open, since the group was asked for.
  const forced = useGroupOpen(drawerGroup);
  const open = forced || (kept ?? defaultOpen);
  if (!show) return null;
  const body = (
    <div className="group-body">
      {locked ? (
        <>
          <p className="hint group-lock-hint" role="note">
            {locked}
          </p>
          <fieldset className="group-locked" disabled>
            {children}
          </fieldset>
        </>
      ) : (
        children
      )}
    </div>
  );
  const group = (
    <details
      ref={ref}
      className="group"
      open={open}
      id={id}
      data-lens-key={info ? undefined : title}
      onToggle={(e) => {
        if (e.currentTarget.open !== open) setGroupOpen(key, e.currentTarget.open);
      }}
    >
      <summary>
        {title}
        <Icon name="chevron-down" className="chev" />
      </summary>
      {body}
    </details>
  );
  if (!info) return group;
  return (
    <div className="group-wrap" data-lens-key={title}>
      {group}
      {info}
    </div>
  );
}

/** Opens a Group by id and scrolls it into view (used by the steps rail). */
export function revealGroup(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (el instanceof HTMLDetailsElement) el.open = true;
  el.scrollIntoView({
    block: 'start',
    behavior: scrollBehavior(),
  });
}

/** A titled block inside the inspector: keeps related controls together. */
export function Section({
  title,
  children,
  aside,
  info,
  drawerGroup,
}: {
  title: string;
  children: ReactNode;
  /** The drawer group the block belongs to (ADR-313); none = the summary, always shown. */
  drawerGroup?: GroupTag;
  aside?: ReactNode;
  /** An `InfoTip` right after the title (ADR-113). */
  info?: ReactNode;
}) {
  const show = useShowGroup(drawerGroup);
  if (!show) return null;
  // data-lens-key: a size tag on the drawing scrolls the sheet to its block (ADR-284, ADR-312).
  return (
    <section className="section" aria-label={title} data-lens-key={title}>
      <div className="card-title">
        {info ? (
          <span className="info-row">
            <span>{title}</span>
            {info}
          </span>
        ) : (
          <span>{title}</span>
        )}
        {aside}
      </div>
      {children}
    </section>
  );
}

/* Steps rail — wizard-ready (docs/ui-design.md). An ordered list of stages with a number, a label and a one-line
   status. Here it is a section map; a guided flow sets `current` and adds Back / Next in a `.wizard-footer`. */
export interface Step {
  id: string;
  label: string;
  meta?: string;
  tone?: 'ok' | 'warn' | 'error';
  done?: boolean;
  disabled?: boolean;
}

export function Steps({
  steps,
  current,
  onSelect,
  label,
}: {
  steps: Step[];
  current?: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  return (
    <ol className="steps" aria-label={label}>
      {steps.map((s, i) => (
        <li key={s.id} className={`${s.tone ?? ''} ${s.done ? 'done' : ''}`}>
          <button
            type="button"
            aria-current={s.id === current ? 'step' : undefined}
            disabled={s.disabled}
            title={s.meta}
            onClick={() => onSelect(s.id)}
          >
            <span className="n" aria-hidden="true">
              {i + 1}
            </span>
            <span className="lbl">{s.label}</span>
            {s.meta && <span className="meta">{s.meta}</span>}
          </button>
        </li>
      ))}
    </ol>
  );
}

/** A label or title with its info button right after it (ADR-113); just the label when there is none. */
function withInfo(label: ReactNode, info: ReactNode) {
  if (!info) return label;
  return (
    <div className="label-row">
      {label}
      {info}
    </div>
  );
}

/** Space kept between an open popover and the screen edge. */
const POP_MARGIN = 16;

/**
 * An info button whose text opens over the content (ADR-080): on hover or keyboard focus with a mouse, on tap with
 * touch. A tap outside, a second tap or Esc closes it. The text is in the page only while open.
 *
 * ADR-113: `align="start"` opens it from the button's left edge (for a button beside a heading on the left); either
 * way it is moved back inside the screen if it would run off an edge. Esc closes only the popover, never the dialog
 * or the selection under it, and focus stays on (or returns to) the button.
 */
export function InfoTip({
  label,
  children,
  align = 'end',
}: {
  label: string;
  children: ReactNode;
  align?: 'start' | 'end';
}) {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLSpanElement>(null);
  const quietFocus = useRef(false);
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const shown = pinned || hover;
  useEffect(() => {
    if (!shown) return;
    const close = () => {
      setPinned(false);
      setHover(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    // Capture phase: runs before a dialog's or the editor's own Esc handling, which then never sees this key.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close();
      const at = document.activeElement;
      if (!at || at === document.body || ref.current?.contains(at)) {
        quietFocus.current = true;
        btn.current?.focus();
        quietFocus.current = false;
      }
    };
    // A modal dialog's own close request on Esc while the popover is open: the dialog stays open.
    const onCancel = (e: Event) => e.preventDefault();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('cancel', onCancel, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('cancel', onCancel, true);
    };
  }, [shown]);
  useLayoutEffect(() => {
    const el = pop.current;
    if (!shown || !el) return;
    el.style.translate = '';
    const r = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    let dx = 0;
    if (r.right > vw - POP_MARGIN) dx = vw - POP_MARGIN - r.right;
    if (r.left + dx < POP_MARGIN) dx = POP_MARGIN - r.left;
    if (dx) el.style.translate = `${Math.round(dx)}px 0`;
  }, [shown]);
  return (
    <span
      className={`info-tip ${shown ? 'open' : ''}`}
      ref={ref}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(false)}
    >
      <button
        ref={btn}
        type="button"
        className="btn icon ghost sm info-btn"
        aria-label={label}
        aria-expanded={shown}
        aria-controls={shown ? id : undefined}
        onClick={() => setPinned((p) => !(p || hover))}
        // Keyboard focus only: a tap also focuses the button, and the tap itself toggles.
        onFocus={(e) => {
          if (!quietFocus.current && e.currentTarget.matches(':focus-visible')) setHover(true);
        }}
        onBlur={() => setHover(false)}
      >
        <Icon name="info" className="sm" />
      </button>
      {shown && (
        <span id={id} ref={pop} role="note" className={`info-pop ${align}`}>
          {children}
        </span>
      )}
    </span>
  );
}

/**
 * ADR-010 guidance behind an info button (ADR-113): named "Guidance: <topic>", and its text starts with "Guidance", so
 * it stays labelled as guidance, one tap away.
 */
export function GuidanceTip({
  topic,
  children,
  align = 'start',
}: {
  topic: string;
  children: ReactNode;
  align?: 'start' | 'end';
}) {
  return (
    <InfoTip label={t('Guidance: {topic}', { topic })} align={align}>
      <span className="info-lead">{t('Guidance')}</span>
      {children}
    </InfoTip>
  );
}

/** An error said in one line with its icon, nothing when there is none (G-570 M6). */
export function ErrorAlert({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p className="alert error" role="alert">
      <Icon name="alert-circle" className="sm" />
      <span>{message}</span>
    </p>
  );
}

/**
 * The body of a list row button (G-614): an optional glyph, a bold heading, an optional sub line, any extra lines,
 * then a chevron. Every other button prop (onClick, drag props, aria, title, disabled) passes through. The class is
 * `row-btn`, or `row-btn <className>` when `className` is given (an empty one keeps the space, as the rows wrote it).
 */
export function RowButton({
  icon,
  media,
  heading,
  sub,
  subNum = false,
  chevron = 'chevron-right',
  className,
  children,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'type'> & {
  /** Drawn in the row's `glyph` box. */
  icon?: IconName;
  /** Drawn as is before the text (a picture or thumbnail). */
  media?: ReactNode;
  heading: ReactNode;
  /** The first sub line; left out when undefined. */
  sub?: ReactNode;
  /** The sub line holds numbers (`sub num`). */
  subNum?: boolean;
  chevron?: IconName;
  /** Extra lines after the sub line, inside the text block. */
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={className === undefined ? 'row-btn' : `row-btn ${className}`}
      {...rest}
    >
      {icon && (
        <span className="glyph">
          <Icon name={icon} />
        </span>
      )}
      {media}
      <span>
        <strong>{heading}</strong>
        {sub !== undefined && <span className={subNum ? 'sub num' : 'sub'}>{sub}</span>}
        {children}
      </span>
      <Icon name={chevron} className="chev sm" />
    </button>
  );
}
