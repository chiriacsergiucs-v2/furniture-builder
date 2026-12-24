import { useEffect, useRef, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import { Icon } from './icons';
import { useAsk } from '../store/confirmStore';

/**
 * The app's own confirmation and text prompts (ADR-030); the question on screen lives in `useAsk` (src/store).
 */

export const askConfirm = (
  message: string,
  opts: {
    confirmLabel?: string;
    cancelLabel?: string;
    danger?: boolean;
    cancelFirst?: boolean;
  } = {},
): Promise<boolean> =>
  new Promise((resolve) =>
    useAsk.setState({
      ask: {
        message,
        confirmLabel: opts.confirmLabel ?? t('OK'),
        cancelLabel: opts.cancelLabel,
        danger: !!opts.danger,
        cancelFirst: !!opts.cancelFirst,
        resolve: (v) => resolve(v === true),
      },
    }),
  );

/**
 * A choice of two answers and Cancel (N501): resolves 'confirm' for the confirm button, 'alt' for the other answer,
 * and null for Cancel or Escape, so a dismissed question changes nothing.
 */
export const askChoice = (
  message: string,
  opts: { confirmLabel: string; altLabel: string },
): Promise<'confirm' | 'alt' | null> =>
  new Promise((resolve) =>
    useAsk.setState({
      ask: {
        message,
        confirmLabel: opts.confirmLabel,
        altLabel: opts.altLabel,
        danger: false,
        resolve: (v) => resolve(v === true ? 'confirm' : v === 'alt' ? 'alt' : null),
      },
    }),
  );

export const askText = (
  message: string,
  initial = '',
  confirmLabel = t('Save'),
): Promise<string | null> =>
  new Promise((resolve) =>
    useAsk.setState({
      ask: {
        message,
        confirmLabel,
        danger: false,
        input: initial,
        resolve: (v) => resolve(typeof v === 'string' ? v : null),
      },
    }),
  );

/** One of several named answers and Cancel (ADR-294): resolves the picked value, or null for Cancel or Escape. */
export const askOption = <T extends string>(
  message: string,
  opts: { name: string; initial: T; items: { value: T; label: string }[]; confirmLabel: string },
): Promise<T | null> =>
  new Promise((resolve) =>
    useAsk.setState({
      ask: {
        message,
        confirmLabel: opts.confirmLabel,
        danger: false,
        options: { name: opts.name, initial: opts.initial, items: opts.items },
        resolve: (v) => resolve(opts.items.find((o) => o.value === v)?.value ?? null),
      },
    }),
  );

export function ConfirmHost() {
  const ask = useAsk((s) => s.ask);
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState('');
  const opener = useRef<Element | null>(null);
  const cancelBtn = useRef<HTMLButtonElement>(null);
  const okBtn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (ask && !d.open) {
      opener.current = document.activeElement;
      setText(ask.input ?? ask.options?.initial ?? '');
      d.showModal();
      // The default answer takes the focus, so Enter gives it: Keep when the safe answer is the default (G-469).
      if (ask.input === undefined) (ask.cancelFirst ? cancelBtn : okBtn).current?.focus();
    }
    if (!ask && d.open) d.close();
  }, [ask]);
  const done = (v: string | boolean | null | 'alt') => {
    ask?.resolve(v);
    useAsk.setState({ ask: null });
    (opener.current as HTMLElement | null)?.focus?.();
  };
  return (
    <dialog
      ref={ref}
      className="dialog confirm"
      aria-label={t('Confirm')}
      aria-describedby={ask ? 'confirm-msg' : undefined}
      onCancel={(e) => {
        e.preventDefault();
        done(ask?.input !== undefined ? null : false);
      }}
    >
      {ask && (
        <form
          method="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            done(ask.options ? text : ask.input !== undefined ? text.trim() || null : true);
          }}
        >
          <div className="dialog-body">
            <p className="confirm-msg" id="confirm-msg">
              {ask.danger && <Icon name="alert-triangle" className="sm" />}
              {ask.message}
            </p>
            {ask.options && (
              <div className="ask-options" role="radiogroup" aria-label={ask.options.name}>
                {ask.options.items.map((o) => (
                  <label key={o.value} className="toggle">
                    <input
                      type="radio"
                      name="ask-option"
                      checked={text === o.value}
                      onChange={() => setText(o.value)}
                    />
                    <span>{o.label}</span>
                  </label>
                ))}
              </div>
            )}
            {ask.input !== undefined && (
              <input
                id="ask-text"
                aria-label={ask.message}
                value={text}
                autoFocus
                // The suggested name is selected, so typing replaces it (mobile review 2026-12-09, F12: "New
                // projectKitchen").
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => setText(e.target.value)}
              />
            )}
          </div>
          <div className="dialog-footer">
            <button
              type="button"
              className="btn outline"
              ref={cancelBtn}
              onClick={() => done(ask.input !== undefined ? null : false)}
            >
              {ask.cancelLabel ?? t('Cancel')}
            </button>
            {ask.altLabel && (
              <button type="button" className="btn outline" onClick={() => done('alt')}>
                {ask.altLabel}
              </button>
            )}
            <button
              type="submit"
              className={`btn ${ask.danger ? 'danger solid' : 'primary'}`}
              ref={okBtn}
            >
              {ask.confirmLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
