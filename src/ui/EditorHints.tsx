import { useEffect, useRef, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import { readLocal, writeLocal } from '../persist/localPrefs';

/** Kept from the canvas editor's hints (ADR-289): a device that finished them is not shown them again. */
const COACH_KEY = 'fb:canvas-coach';
const STEP_COUNT = 3;

/** True until the first-run hints were finished or skipped on this device. */
function coachDue(): boolean {
  return readLocal(COACH_KEY, (v) => v !== 'done', false);
}

/** First-run hints for the phone editor (ADR-289, ADR-312): three steps, once per device, skippable. */
export function EditorHints({ on }: { on: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(0);
  const [due, setDue] = useState(coachDue);
  const show = on && due;
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (show && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    } else if (!show && d.open) d.close();
  }, [show]);
  const finish = () => {
    writeLocal(COACH_KEY, 'done'); // private mode: shown again next time
    setDue(false);
  };
  const titles = [t('Tap to select'), t('Sizes and handles'), t('The editor sheet')];
  const bodies = [
    t(
      'Tap the drawing to select: each tap goes one space deeper. Up one level in the sheet goes back.',
    ),
    t('Yellow sizes open their field. A green + divides a space; drag a divider to resize.'),
    t(
      'Selecting opens the sheet below the drawing. Drag its handle for more room; What goes here comes first.',
    ),
  ];
  return (
    <dialog ref={ref} className="canvas-hints" aria-label={t('Getting started')}
      // A close while still shown is Escape; hiding by navigation closes too and must not finish.
      onClose={() => {
        if (show) finish();
      }}
    >
      {step < STEP_COUNT && (
        <>
          <p className="hint">{t('Step {i} of {n}', { i: step + 1, n: STEP_COUNT })}</p>
          <h3>{titles[step]}</h3>
          <p>{bodies[step]}</p>
          <div className="hint-actions">
            <button type="button" className="btn ghost" onClick={finish}>
              {t('Skip')}
            </button>
            <button
              type="button"
              className="btn primary"
              onClick={() => (step < STEP_COUNT - 1 ? setStep(step + 1) : finish())}
            >
              {step < STEP_COUNT - 1 ? t('Next') : t('Start')}
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}
