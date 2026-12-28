import { useEffect, useMemo, useRef, useState } from 'react';
import { useUi } from '../store/uiStore';
import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { kerfOf, newId, sheetOf } from '@furniture-builder/core/design';
import type {
  BoardFinish,
  Material,
  MaterialKind,
  MaterialMaker,
} from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { MAX_IMPORT_BYTES } from './shell/importFile';
import {
  BAND_COLUMNS,
  DECOR_COLUMNS,
  decorPatch,
  KINDS,
  MAKERS,
  parseBandList,
  parseDecorList,
  type Band,
  type Decor,
} from '@furniture-builder/core/materials';
import { newProject } from '@furniture-builder/core/project';
import { roomPresets } from '@furniture-builder/core/catalog/roomPresets';
import { projectFromTemplate, type ProjectTemplate } from '@furniture-builder/core/projectTemplate';
import {
  clearBands,
  clearDecors,
  listBands,
  listDecors,
  replaceBands,
  replaceDecors,
  saveProject,
} from '../store/libraryStore';
import { useDesign } from '../store/designStore';
import {
  ErrorAlert,
  Group,
  InfoTip,
  MmField,
  RowButton,
  Segmented,
  Select,
  Toggle,
} from './controls';
import { Icon } from './icons';
import { BoardBand } from './BoardBand';
import { BoardProduct } from './SellerLinks';
import { StartFrom } from './Catalog';
import { askConfirm } from './Confirm';
import { importImage } from '../persist/images';
import { useImageUrls } from '../store/useImageUrls';
import { FINISHES, MAX_TILE } from '@furniture-builder/core/surface';
import { usePieceLockHint } from './pieceLockHint';
import { Dialog } from './Dialog';
import { ColourInput } from './ColourInput';
import { confirmLeaveTemplate, leavingTemplate } from './leaveTemplate';

// The modal shell lives in ./Dialog, so a dialog shown from this file imports it without a cycle (G-485).
export { Dialog };

const FINISH_LABEL: Record<BoardFinish, string> = {
  matte: t('Matte'),
  satin: t('Satin'),
  gloss: t('Gloss'),
};
const KIND_LABEL: Record<MaterialKind, string> = {
  pal: t('PAL'),
  mdf: t('MDF'),
  worktop: t('Kitchen worktop'),
  other: t('Other'),
};
/** Quick picks for the usual PAL thicknesses; the Thickness field still takes any whole mm. */
const COMMON_BOARD_THICKNESS = [16, 18, 22].map((v) => ({ value: v, label: String(v) }));
const FINISH_OPTIONS = FINISHES.map((f) => ({ ...f, label: FINISH_LABEL[f.value] }));
const MAKER_OPTIONS = MAKERS.map((m) => (m.value === 'other' ? { ...m, label: t('Other') } : m));
const KIND_OPTIONS = KINDS.map((k) => ({ ...k, label: KIND_LABEL[k.value] }));

export function NewDialog({
  open,
  onClose,
  onBrowse,
  onWizard,
  onFillWall,
  onFillRoom,
  onOpened,
}: {
  open: boolean;
  onClose: () => void;
  onBrowse?: () => void;
  onWizard?: () => void;
  onFillWall?: () => void;
  /** Fill the room (ADR-173): every wall of a drawn room, with corner cabinets. */
  onFillRoom?: () => void;
  onOpened?: () => void;
}) {
  const load = useDesign((s) => s.load);
  const openProject = useDesign((s) => s.openProject);
  const [saveError, setSaveError] = useState<string | null>(null);
  // A failed save is said only while the dialog stays open: each opening starts without it.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setSaveError(null);
  }
  // Set from the tap that saves a new project until the dialog closes or the save fails.
  const saving = useRef(false);
  useEffect(() => {
    if (open) saving.current = false;
  }, [open]);
  // A phone's cards say less, so the ready items below stay in reach.
  const phone = useMediaQuery(PHONE);
  const opened = () => {
    onClose();
    onOpened?.();
  };
  // ADR-193: the new project is saved before it opens; a storage failure is said here and nothing opens. Another
  // tap while it saves, or before the dialog has closed, does nothing, so one tap makes one project.
  const newProjectOpened = async () => {
    if (!(await confirmLeaveTemplate())) return;
    if (saving.current) return;
    saving.current = true;
    const p = newProject();
    try {
      await saveProject(p);
    } catch {
      saving.current = false;
      setSaveError(t('The project could not be saved in this browser’s storage.'));
      return;
    }
    setSaveError(null);
    openProject(p);
    opened();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t('Start something new')}
      info={
        <InfoTip label={t('About starting something new')} align="start">
          {t('What you have open now is already saved on this device.')}
        </InfoTip>
      }
    >
      {onWizard && (
        <RowButton
          onClick={onWizard}
          icon="plus"
          heading={t('New piece, step by step')}
          sub={
            phone
              ? t('Size, type and a few questions. Saved to the Catalog.')
              : t(
                  'Size, type, then only the questions that apply (dividers, shelves, drawers, doors, base), with suggested combinations. Saved to the Catalog.',
                )
          }
        />
      )}
      <RowButton
        onClick={() => void newProjectOpened()}
        icon="project"
        heading={t('Project with several pieces')}
        sub={
          phone
            ? t('Place pieces; get one parts list.')
            : t(
                'A kitchen, a bedroom or a room: place pieces, then get one parts list and one set of sheets.',
              )
        }
      />
      <ErrorAlert message={saveError} />
      {onFillWall && (
        <RowButton
          onClick={onFillWall}
          icon="wall"
          heading={t('Fill a wall')}
          sub={
            phone
              ? t('Cabinet mixes that fill a wall exactly.')
              : t(
                  "Enter a wall's width, depth and height; get suggested mixes of tall and base cabinets that fill it exactly, then refine them.",
                )
          }
        />
      )}
      {onFillRoom && (
        <RowButton
          onClick={onFillRoom}
          icon="room-plan"
          heading={t('Fill the room')}
          sub={
            phone
              ? t('Cabinet mixes for every wall.')
              : t(
                  'Pick a room shape and type; get suggested mixes for every wall at once, then refine them.',
                )
          }
        />
      )}
      <RoomPresets open={open} onOpened={opened} />
      {open && (
        <StartFrom
          onPick={(d) =>
            leavingTemplate(() => {
              load(d);
              opened();
            })
          }
          onBrowse={onBrowse}
        />
      )}
    </Dialog>
  );
}

/**
 * New… → Room preset (ADR-210): the shipped room presets; one becomes a project with its room, saved on this device and
 * opened (ADR-060). Presets are built when the row opens.
 */
function RoomPresets({ open, onOpened }: { open: boolean; onOpened: () => void }) {
  const openProject = useDesign((s) => s.openProject);
  const phone = useMediaQuery(PHONE);
  const saving = useRef(false);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A failed save is said only while the dialog stays open: each opening starts without it (ADR-248).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setError(null);
  }
  // The guard below is lifted each time the dialog opens, as the New dialog's own (ADR-193).
  useEffect(() => {
    if (open) saving.current = false;
  }, [open]);
  const presets = useMemo(() => (shown ? roomPresets() : []), [shown]);
  // One tap makes one project (ADR-193, ADR-248): a second tap while it saves does nothing, and a retry after a failed
  // save saves the same project again.
  const made = useRef<{
    template: ProjectTemplate;
    project: ReturnType<typeof projectFromTemplate>;
  } | null>(null);
  const use = async (template: ProjectTemplate) => {
    if (!(await confirmLeaveTemplate())) return;
    if (saving.current) return;
    saving.current = true;
    try {
      const p =
        made.current?.template === template ? made.current.project : projectFromTemplate(template);
      made.current = { template, project: p };
      await saveProject(p);
      made.current = null;
      setError(null);
      openProject(p);
      onOpened();
      // Stays set until the dialog opens again: a late second tap makes nothing more.
    } catch {
      saving.current = false;
      setError(t('The project could not be saved in this browser’s storage.'));
    }
  };
  return (
    <>
      <RowButton
        aria-expanded={shown}
        onClick={() => setShown((v) => !v)}
        icon="project"
        heading={t('Room preset')}
        sub={
          phone
            ? t('A ready room with its pieces.')
            : t(
                'A ready room with its pieces against the walls: a bedroom, a home office, a kitchen and desk.',
              )
        }
        chevron={shown ? 'chevron-down' : 'chevron-right'}
      />
      {shown && (
        <ul className="home-list" aria-label={t('Room presets')}>
          {presets.map((pr) => (
            <li key={pr.id}>
              <RowButton
                onClick={() => void use(pr.template)}
                icon="project"
                heading={tr(pr.name)}
                sub={
                  <>
                    {t('{n|# piece|# pieces}', { n: pr.template.items.length })}
                    {t(', with the room')}
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}

/**
 * Every board in this piece, the saw cut and the user's decor list (ADR-049), shown inline under Settings
 * (ADR-079; it was the Materials dialog).
 */
export function MaterialsPanel() {
  const materials = useDesign((s) => s.design.materials);
  const boardsLock = usePieceLockHint('boards');
  const setMaterialOpen = useUi((s) => s.setMaterialOpen);
  const setSettingsOpen = useUi((s) => s.setSettingsOpen);
  const kerf = useDesign((s) => kerfOf(s.design));
  const setKerf = useDesign((s) => s.setKerf);
  const update = useDesign((s) => s.updateMaterial);
  const add = useDesign((s) => s.addMaterial);
  const remove = useDesign((s) => s.removeMaterial);
  const [why, setWhy] = useState<{ id: string; text: string } | null>(null);
  const [nameMsg, setNameMsg] = useState<{ id: string; text: string } | null>(null);
  // The user's decor list (ADR-049): the decor choice appears only once a list has been imported.
  const [decors, setDecors] = useState<Decor[]>([]);
  const [decorMsg, setDecorMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // A failed read says so, never "none".
  const [decorUnread, setDecorUnread] = useState(false);
  const [bandUnread, setBandUnread] = useState(false);
  useEffect(() => {
    listDecors()
      .then(setDecors)
      .catch(() => setDecorUnread(true));
  }, []);
  // The user's band list (ADR-212, G-038): offered in each board's band editor once imported.
  const [bands, setBands] = useState<Band[]>([]);
  const [bandMsg, setBandMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    listBands()
      .then(setBands)
      .catch(() => setBandUnread(true));
  }, []);
  const importBands = async (f: File) => {
    if (f.size > MAX_IMPORT_BYTES) {
      setBandMsg({ ok: false, text: t('That file is too large to import (over 20 MB).') });
      return;
    }
    let text: string;
    try {
      text = await f.text();
    } catch {
      setBandMsg({ ok: false, text: t('{file} could not be read.', { file: f.name }) });
      return;
    }
    const r = parseBandList(text, f.name);
    if (!r.bands.length) {
      setBandMsg({
        ok: false,
        text: t('No bands imported. {problems}', { problems: r.problems.slice(0, 4).join(' ') }),
      });
      return;
    }
    try {
      await replaceBands(r.bands);
    } catch {
      setBandMsg({ ok: false, text: t('The band list could not be saved on this device.') });
      return;
    }
    setBands(r.bands);
    setBandUnread(false);
    setBandMsg({
      ok: r.problems.length === 0,
      text: `${t('{n|# band|# bands} imported from {file}.', { n: r.bands.length, file: f.name })}${r.problems.length ? ` ${t('{n|# row|# rows} skipped: {problems}', { n: r.problems.length, problems: r.problems.slice(0, 4).join(' ') })}` : ''}`,
    });
  };
  const importDecors = async (f: File) => {
    if (f.size > MAX_IMPORT_BYTES) {
      setDecorMsg({ ok: false, text: t('That file is too large to import (over 20 MB).') });
      return;
    }
    let text: string;
    try {
      text = await f.text();
    } catch {
      setDecorMsg({ ok: false, text: t('{file} could not be read.', { file: f.name }) });
      return;
    }
    const r = parseDecorList(text, f.name);
    if (!r.decors.length) {
      setDecorMsg({
        ok: false,
        text: t('No decors imported. {problems}', { problems: r.problems.slice(0, 4).join(' ') }),
      });
      return;
    }
    try {
      await replaceDecors(r.decors);
    } catch {
      setDecorMsg({ ok: false, text: t('The decor list could not be saved on this device.') });
      return;
    }
    setDecors(r.decors);
    setDecorUnread(false);
    setDecorMsg({
      ok: r.problems.length === 0,
      text: `${t('{n|# decor|# decors} imported from {file}.', { n: r.decors.length, file: f.name })}${r.problems.length ? ` ${t('{n|# row|# rows} skipped: {problems}', { n: r.problems.length, problems: r.problems.slice(0, 4).join(' ') })}` : ''}`,
    });
  };
  const decorOptions = [
    { value: '', label: t('Not from the list') },
    ...decors.map((d) => ({
      value: d.id,
      label: t('{maker} {code} {name}, {n} mm', {
        maker: d.makerText,
        code: d.code,
        name: d.name,
        n: d.thickness,
      }),
    })),
  ];
  const decorOf = (m: Material) =>
    decors.find(
      (d) =>
        m.decor &&
        d.code === m.decor.code &&
        d.list === m.decor.list &&
        d.thickness === m.thickness,
    )?.id ?? '';
  return (
    <Group
      title={t('Boards, sheets and saw cut')}
      id="g-boards"
      defaultOpen={false}
      locked={boardsLock}
      info={
        <InfoTip label={t('About boards and sheets')}>
          {t(
            'Changing a thickness rebuilds every part made from that board. Colours and pictures only change how the board looks on screen.',
          )}
        </InfoTip>
      }
    >
      {/* Choosing a board for parts, with the force update, is the Material control. */}
      <button
        type="button"
        className="btn outline"
        onClick={() => {
          setSettingsOpen(false);
          setMaterialOpen(true);
        }}
      >
        <Icon name="swatch" className="sm" />
        {t('Choose a board for parts…')}
      </button>
      <MmField
        label={t('Saw cut (kerf)')}
        value={kerf}
        min={0}
        max={20}
        step={1}
        onChange={setKerf}
        info={
          <InfoTip label={t('About the saw cut')} align="start">
            {t('Material lost in every cut. Sheet length runs along the grain.')}
          </InfoTip>
        }
      />
      <div className="decor-list">
        <p className="hint">
          {decors.length
            ? t('Decor list: {list}, {n|# decor|# decors}.', {
                list: decors[0].list,
                n: decors.length,
              })
            : decorUnread
              ? t('The decor list could not be read from this browser.')
              : t('Decor list: none.')}{' '}
          <InfoTip label={t('About the decor list')} align="start">
            {decors.length
              ? t('Choose one on any board below.')
              : t(
                  'Import your own CSV with the columns {columns} (whole mm, #rrggbb) to choose decors on the boards.',
                  { columns: DECOR_COLUMNS },
                )}
          </InfoTip>
        </p>
        <div className="mat-picture-row">
          <label className="btn sm outline file-btn">
            <Icon name="upload" className="sm" />
            {t('Import decor list (CSV)')}
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              aria-label={t('Import decor list (CSV)')}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importDecors(f);
                e.target.value = '';
              }}
            />
          </label>
          {decors.length > 0 && (
            <button
              type="button"
              className="btn sm ghost"
              onClick={async () => {
                if (
                  !(await askConfirm(
                    t(
                      'Remove the decor list from this device? Boards keep their names, colours and labels.',
                    ),
                    { confirmLabel: t('Remove list'), danger: true },
                  ))
                )
                  return;
                try {
                  await clearDecors();
                } catch {
                  setDecorMsg({
                    ok: false,
                    text: t('The decor list could not be removed on this device.'),
                  });
                  return;
                }
                setDecors([]);
                setDecorMsg(null);
              }}
            >
              {t('Remove decor list')}
            </button>
          )}
        </div>
        {decorMsg && (
          <p
            className={`alert ${decorMsg.ok ? 'info' : 'error'}`}
            role={decorMsg.ok ? 'status' : 'alert'}
          >
            <Icon name={decorMsg.ok ? 'info' : 'alert-circle'} className="sm" />
            <span>{decorMsg.text}</span>
          </p>
        )}
      </div>
      <div className="decor-list">
        <p className="hint">
          {bands.length
            ? t('Band list: {list}, {n|# band|# bands}.', {
                list: bands[0].list,
                n: bands.length,
              })
            : bandUnread
              ? t('The band list could not be read from this browser.')
              : t('Band list: none.')}{' '}
          <InfoTip label={t('About the band list')} align="start">
            {t(
              'Import your own CSV with the columns {columns} (thickness in mm with one decimal, width whole mm, #rrggbb; decor optional) to pick bands in each board’s edge band.',
              { columns: BAND_COLUMNS },
            )}
          </InfoTip>
        </p>
        <div className="mat-picture-row">
          <label className="btn sm outline file-btn">
            <Icon name="upload" className="sm" />
            {t('Import band list (CSV)')}
            <input
              type="file"
              accept=".csv,text/csv,text/plain"
              aria-label={t('Import band list (CSV)')}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importBands(f);
                e.target.value = '';
              }}
            />
          </label>
          {/* The band list can be removed, as the decor list can (ADR-255). */}
          {bands.length > 0 && (
            <button
              type="button"
              className="btn sm ghost"
              onClick={async () => {
                if (
                  !(await askConfirm(
                    t(
                      'Remove the band list from this device? Boards keep the bands already picked.',
                    ),
                    { confirmLabel: t('Remove list'), danger: true },
                  ))
                )
                  return;
                try {
                  await clearBands();
                } catch {
                  setBandMsg({
                    ok: false,
                    text: t('The band list could not be removed on this device.'),
                  });
                  return;
                }
                setBands([]);
                setBandMsg(null);
              }}
            >
              {t('Remove band list')}
            </button>
          )}
        </div>
        {bandMsg && (
          <p
            className={`alert ${bandMsg.ok ? 'info' : 'error'}`}
            role={bandMsg.ok ? 'status' : 'alert'}
          >
            <Icon name={bandMsg.ok ? 'info' : 'alert-circle'} className="sm" />
            <span>{bandMsg.text}</span>
          </p>
        )}
      </div>
      <ul className="materials">
        {materials.map((m: Material) => (
          // Each board's fields are found and announced within their board (ADR-255).
          <li key={m.id} role="group" aria-label={t('Board {name}', { name: tr(m.name) })}>
            <ColourInput
              aria-label={t('{name} colour', { name: tr(m.name) })}
              value={m.color}
              onCommit={(color) => update(m.id, { color })}
            />
            <input
              className="mat-name"
              aria-label={t('Name')}
              defaultValue={m.name}
              key={m.name}
              onBlur={(e) => {
                const v = e.target.value.trim();
                // An empty name goes back to the stored one, and the row says so (ADR-008, ADR-255).
                if (!v) {
                  e.target.value = m.name;
                  setNameMsg({
                    id: m.id,
                    text: t('A board needs a name; it keeps {name}.', { name: tr(m.name) }),
                  });
                  return;
                }
                setNameMsg(null);
                if (v !== m.name) update(m.id, { name: v });
              }}
            />
            {nameMsg?.id === m.id && (
              <p className="hint" role="status">
                {nameMsg.text}
              </p>
            )}
            <MmField
              label={t('Thickness')}
              value={m.thickness}
              min={1}
              max={60}
              step={1}
              onChange={(v) => update(m.id, { thickness: v })}
            />
            <Segmented
              label={t('Common thickness (mm)')}
              value={m.thickness}
              options={COMMON_BOARD_THICKNESS}
              onChange={(v) => update(m.id, { thickness: v })}
            />
            <Toggle
              label={t('Has grain')}
              checked={m.grain}
              onChange={(v) => update(m.id, { grain: v })}
            />
            <Segmented
              label={t('Finish')}
              value={m.finish ?? 'matte'}
              options={FINISH_OPTIONS}
              onChange={(v) => update(m.id, { finish: v })}
            />
            <BoardProduct m={m} />
            <div className="sheet-fields">
              <Select
                label={t('Manufacturer')}
                value={m.maker ?? ''}
                options={[{ value: '', label: t('Not set') }, ...MAKER_OPTIONS]}
                onChange={(v) =>
                  update(m.id, { maker: (v || undefined) as MaterialMaker | undefined })
                }
              />
              <Select
                label={t('Type')}
                value={m.kind ?? ''}
                options={[{ value: '', label: t('Not set') }, ...KIND_OPTIONS]}
                onChange={(v) =>
                  update(m.id, { kind: (v || undefined) as MaterialKind | undefined })
                }
              />
              {decors.length > 0 && (
                <Select
                  label={t('Decor from your list')}
                  value={decorOf(m)}
                  options={decorOptions}
                  onChange={(v) => {
                    const d = decors.find((x) => x.id === v);
                    update(m.id, d ? decorPatch(d) : { decor: undefined });
                  }}
                />
              )}
            </div>
            <div className="sheet-fields">
              <MmField
                label={t('Sheet length')}
                value={sheetOf(m).length}
                min={300}
                max={6000}
                onChange={(v) => update(m.id, { sheet: { ...sheetOf(m), length: v } })}
              />
              <MmField
                label={t('Sheet width')}
                value={sheetOf(m).width}
                min={300}
                max={3000}
                onChange={(v) => update(m.id, { sheet: { ...sheetOf(m), width: v } })}
              />
              <MmField
                label={t('Trim each edge')}
                value={sheetOf(m).trim}
                min={0}
                max={50}
                step={1}
                onChange={(v) => update(m.id, { sheet: { ...sheetOf(m), trim: v } })}
              />
              <MmField
                label={t('Sheets in stock')}
                unit=""
                value={sheetOf(m).count ?? 0}
                min={0}
                max={999}
                step={1}
                hint={t('0 = buy as needed')}
                onChange={(v) =>
                  update(m.id, { sheet: { ...sheetOf(m), count: v === 0 ? null : v } })
                }
              />
            </div>
            <BoardBand key={`${m.id}-band`} m={m} bands={bands} />
            <MaterialPicture m={m} />
            <div className="mat-actions">
              <button
                type="button"
                className="btn sm outline"
                onClick={() => {
                  const r = remove(m.id);
                  setWhy(r ? { id: m.id, text: r } : null);
                }}
              >
                <Icon name="trash" className="sm" />
                {t('Remove board')}
              </button>
              {why?.id === m.id && (
                <p className="alert error" role="alert">
                  <Icon name="alert-circle" className="sm" />
                  <span>{why.text}</span>
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn outline"
        onClick={() =>
          add({ id: newId(), name: t('New board'), thickness: 18, grain: false, color: '#d8d4cc' })
        }
      >
        <Icon name="plus" />
        {t('Add a board')}
      </button>
    </Group>
  );
}

/**
 * ADR-048: any picture from this device as the board's look. It is scaled down and kept on this device only; the
 * plain colour becomes the picture's average colour and is shown wherever the picture cannot be.
 */
function MaterialPicture({ m }: { m: Material }) {
  const update = useDesign((s) => s.updateMaterial);
  const urls = useImageUrls(m.image?.id ?? '');
  const url = m.image ? urls.get(m.image.id) : undefined;
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setProblem(null);
    const r = await importImage(file);
    setBusy(false);
    if (!r.ok) {
      setProblem(
        `${r.problem} ${m.image ? t('The board keeps its current picture.') : t('The board keeps its plain colour.')}`,
      );
      return;
    }
    update(m.id, { color: r.color, image: { ...r.image, turn: m.image?.turn } });
  };
  const img = m.image;
  return (
    <div className="mat-picture">
      <div className="mat-picture-row">
        {img && url && url !== 'missing' && (
          <img className="mat-thumb" src={url} alt={t('Picture of {name}', { name: tr(m.name) })} />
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
                ? t('Replace picture for {name}', { name: tr(m.name) })
                : t('Add a picture for {name}', { name: tr(m.name) })
            }
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {img && (
          <button
            type="button"
            className="btn sm ghost"
            onClick={() => update(m.id, { image: undefined })}
          >
            {t('Remove picture')}
          </button>
        )}
        {img && <span className="hint">{img.name}</span>}
      </div>
      {img && url === 'missing' && (
        <p className="alert error" role="alert">
          <Icon name="alert-circle" className="sm" />
          <span>
            {t(
              'The picture {name} is not on this device. The plain colour is shown; add the picture again to see it.',
              { name: img.name },
            )}
          </span>
        </p>
      )}
      <ErrorAlert message={problem} />
      {img && (
        <div className="sheet-fields">
          <MmField
            label={t('One picture covers, along the grain')}
            value={img.tileLength}
            min={1}
            max={MAX_TILE}
            onChange={(v) => update(m.id, { image: { ...img, tileLength: v } })}
          />
          <MmField
            label={t('One picture covers, across')}
            value={img.tileWidth}
            min={1}
            max={MAX_TILE}
            onChange={(v) => update(m.id, { image: { ...img, tileWidth: v } })}
          />
          <Toggle
            label={t('Turn picture 90°')}
            checked={!!img.turn}
            onChange={(v) => update(m.id, { image: { ...img, turn: v } })}
          />
        </div>
      )}
    </div>
  );
}
