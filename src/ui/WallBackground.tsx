import { useEffect, useRef, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import { wallFinish, type Room, type WallFinish } from '@furniture-builder/core/room';
import { pictureRect, rectLabel } from '@furniture-builder/core/wallPicture';
import { importImage } from '../persist/images';
import { useImageUrls } from '../store/useImageUrls';
import { ErrorAlert, MmField, Select } from './controls';
import { MAX_TILE } from '@furniture-builder/core/surface';
import { Icon } from './icons';
import { StraightenPhoto } from './StraightenPhoto';
import { applyWallFinish } from './wallFinishTarget';
import { useUi } from '../store/uiStore';
import { useDesign } from '../store/designStore';
import { heldScanFor } from './roomScanHold';
import { wallFromModel } from './wallFromModel';
import { ColourInput } from './ColourInput';

/** Starting paint colour for a wall: the grey the 3D view shows walls in. */
const WALL_GREY = '#c9cdc8';

/**
 * A wall's background (ADR-145): none, a colour, or a picture from this device, kept like board pictures (ADR-048).
 * A picture covers one rectangle of the wall once (ADR-146): the whole wall to start, moved and stretched in 3D with
 * Adjust wall picture, and straightened here when the photo was taken at an angle.
 */
export function WallBackground({
  room,
  wall,
  projectId,
}: {
  room: Room;
  wall: number;
  projectId: string;
}) {
  const f = wallFinish(room, wall);
  const img = f?.image;
  const urls = useImageUrls(img?.id ?? '');
  const url = img ? urls.get(img.id) : undefined;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Picture chosen but none added yet: the wall keeps what it had until a picture arrives.
  const [wantPicture, setWantPicture] = useState(false);
  const [straightening, setStraightening] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const operation = useRef(0);
  useEffect(
    () => () => {
      operation.current++;
    },
    [],
  );
  const name = t('Wall {n}', { n: wall + 1 });
  const kind = img || wantPicture ? 'picture' : f ? 'colour' : 'none';
  const stale = () =>
    useUi.getState().setNotice({
      ok: false,
      text: t('The prepared picture was not applied because its wall or background changed.'),
    });
  const set = (next: Omit<WallFinish, 'wall'> | undefined) => {
    const applied = applyWallFinish(projectId, room, wall, next);
    if (!applied) stale();
    return applied;
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    const token = ++operation.current;
    setBusy(true);
    setProblem(null);
    const r = await importImage(file);
    // Cancelled by this control (another choice, a new pick) or by unmount: nothing to report (G-372, ADR-200).
    if (token !== operation.current) return;
    setBusy(false);
    if (!r.ok) {
      setProblem(`${r.problem} ${t('{name} keeps its current background.', { name })}`);
      return;
    }
    // A new picture covers the whole wall (ADR-146, G-284).
    set({ colour: r.color, image: { id: r.image.id, name: r.image.name } });
  };
  const held = heldScanFor(projectId, room);
  // The model's own wall as this wall's picture, drawn when asked (the model is held in memory, not saved).
  const fromModel = async () => {
    if (!held) return;
    const token = ++operation.current;
    setDrawing(true);
    setProblem(null);
    const r = await wallFromModel(
      projectId,
      room,
      wall,
      held,
      () => token !== operation.current || useDesign.getState().project?.id !== projectId,
    );
    setDrawing(false);
    // Cancelled by another choice or by unmount: nothing to report.
    if ('stale' in r) return;
    if (!r.ok) setProblem(`${r.problem} ${t('{name} keeps its current background.', { name })}`);
    else if (r.note) useUi.getState().setNotice({ ok: true, text: r.note });
  };
  return (
    <div className="wall-bg">
      <Select
        label={t('{name} background', { name })}
        value={kind}
        options={[
          { value: 'none', label: t('None') },
          { value: 'colour', label: t('Colour') },
          { value: 'picture', label: t('Picture') },
        ]}
        onChange={(v) => {
          operation.current++;
          setBusy(false);
          setDrawing(false);
          setProblem(null);
          setWantPicture(v === 'picture');
          if (v === 'none') set(undefined);
          else if (v === 'colour') set({ colour: f?.colour ?? WALL_GREY });
        }}
      />
      {kind === 'colour' && (
        <label className="wall-colour">
          <span>{t('Colour')}</span>
          <ColourInput
            aria-label={t('{name} colour', { name })}
            value={f!.colour}
            onCommit={(colour) => {
              operation.current++;
              set({ colour });
            }}
          />
        </label>
      )}
      {kind === 'picture' && (
        <div className="mat-picture-row">
          {img && url && url !== 'missing' && (
            <img className="mat-thumb" src={url} alt={t('Picture on {name}', { name })} />
          )}
          <label className={`btn sm outline file-btn${busy ? ' disabled' : ''}`}>
            <Icon name="upload" className="sm" />
            {busy ? t('Preparing picture…') : img ? t('Replace picture') : t('Add a picture')}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              aria-label={
                img
                  ? t('Replace picture for {name}', { name })
                  : t('Add a picture for {name}', { name })
              }
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {img && <span className="hint">{img.name}</span>}
        </div>
      )}
      {img && url === 'missing' && (
        <p className="alert error" role="alert">
          <Icon name="alert-circle" className="sm" />
          <span>
            {t(
              'The picture {file} is not on this device. Its average colour is shown; add the picture again to see it.',
              { file: img.name },
            )}
          </span>
        </p>
      )}
      {held && (
        <button
          type="button"
          className="btn sm outline"
          disabled={drawing || busy}
          aria-label={t("Use the model's wall as background for {name}", { name })}
          onClick={() => void fromModel()}
        >
          {drawing ? t('Drawing the wall…') : t("Use the model's wall as background")}
        </button>
      )}
      <ErrorAlert message={problem} />
      {img && (
        <div className="wall-picture-fit">
          <p className="hint" role="status">
            {t('Covers: {rect}', { rect: rectLabel(pictureRect(room, wall, img)) })}
            {img.straighten ? t(' · straightened') : ''}
          </p>
          {/* The same rectangle Adjust wall picture drags in 3D, typed (WCAG 2.1.1, 2.5.7). */}
          <div
            className="wall-picture-fields"
            role="group"
            aria-label={t('Picture on {name}', { name })}
          >
            {(
              [
                ['x', t('From left'), -MAX_TILE],
                ['y', t('From floor'), -MAX_TILE],
                ['w', t('Width'), 1],
                ['h', t('Height'), 1],
              ] as const
            ).map(([key, label, min]) => (
              <MmField
                key={key}
                label={label}
                min={min}
                max={MAX_TILE}
                value={pictureRect(room, wall, img)[key]}
                onChange={(v) =>
                  set({
                    colour: f!.colour,
                    image: { ...img, fit: { ...pictureRect(room, wall, img), [key]: v } },
                  })
                }
              />
            ))}
          </div>
          <div className="row-actions">
            <button
              type="button"
              className="btn sm outline"
              disabled={!img.fit}
              title={t('Make the picture cover the whole wall')}
              onClick={() => {
                const { fit: _f, ...rest } = img;
                void _f;
                set({ colour: f!.colour, image: rest });
              }}
            >
              {t('Fill wall')}
            </button>
            <button
              type="button"
              className="btn sm outline"
              disabled={!url || url === 'missing'}
              aria-label={t('Straighten photo on {name}', { name })}
              onClick={() => setStraightening(true)}
            >
              {t('Straighten photo')}
            </button>
          </div>
          <p className="hint">
            {t('Move and stretch it on the wall in 3D with Adjust wall picture.')}
          </p>
        </div>
      )}
      {straightening && img && url && url !== 'missing' && (
        <StraightenPhoto
          wallName={name}
          url={url}
          corners={img.straighten}
          onClose={() => setStraightening(false)}
          onApply={(c) => {
            setStraightening(false);
            const { straighten: _s, ...rest } = img;
            void _s;
            set({ colour: f!.colour, image: c ? { ...rest, straighten: c } : rest });
          }}
        />
      )}
    </div>
  );
}
