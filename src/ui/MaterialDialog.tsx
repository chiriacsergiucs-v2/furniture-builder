import { PHONE, useMediaQuery } from '../store/useMediaQuery';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { boardChoices, projectBands } from '@furniture-builder/core/boards';
import { bandKey } from '@furniture-builder/core/cutlist';
import type { CommonPanel } from '@furniture-builder/core/projectDoc';
import { commonPartRows, partRows } from '@furniture-builder/core/partRows';
import {
  itemRoles,
  materialTargets,
  runPartsOf,
  runRoleOf,
  RUN_ROLES,
  type FinishScope,
  type MaterialRole,
  type MaterialScope,
  type RunRole,
} from '@furniture-builder/core/finish';
import { MATERIAL_ROLES } from '@furniture-builder/core/roles';
import { t, tr } from '@furniture-builder/i18n';
import {
  BAND_KINDS,
  bandProblems,
  bandText,
  parseTenths,
  type Decor,
} from '@furniture-builder/core/materials';
import {
  bandFromOffer,
  bandOffers,
  boardOffers,
  boardPatch,
  type Offer,
  type SellerCatalog,
} from '@furniture-builder/core/sellers';
import { materialKey, runOf } from '@furniture-builder/core/project';
import type { Design, EdgeBand, EdgeBandKind, Material } from '@furniture-builder/core/types';
import { listDecors } from '../store/libraryStore';
import { useDesign } from '../store/designStore';
import { InfoTip, MmField, rovingKeys, rovingTab, Select } from './controls';
import { Dialog } from './Dialogs';
import { StyleSuggestions } from './History';
import { useUi } from '../store/uiStore';
import { Icon } from './icons';
import { ProductPicker } from './ProductPicker';
import { sellerPicture } from './SellerLinks';

const ROLE_LABEL: Record<MaterialRole, () => string> = {
  front: () => t('Fronts@@role'),
  body: () => t('Carcass@@role'),
  top: () => t('Top@@role'),
  bottom: () => t('Bottom@@role'),
  side: () => t('Sides'),
  shelf: () => t('Shelves@@role'),
  divider: () => t('Dividers@@role'),
  back: () => t('Back@@role'),
  'drawer-box': () => t('Drawer boxes'),
  'drawer-bottom': () => t('Drawer bottoms'),
  worktop: () => t('Worktop@@role'),
};
const RUN_LABEL: Record<RunRole, () => string> = {
  'run-worktop': () => t('Run worktop'),
  'run-filler': () => t('Fillers and covers'),
  'run-plinth': () => t('Run plinth'),
  'run-trim': () => t('Trims@@role'),
};
const KEEP = '';
const OWN = 'own';
/** The band picked in the product picker (G-584). */
const PICKED = 'picked';
/** The board picked from a seller in this dialog (N472); it joins the project when it is applied. */
const SELLER = 'seller';

/**
 * One Material control (ADR-163), opened from the header bar everywhere: a board on one part, the item, the group
 * (the selected items, else the item's run) or the whole project, on any combination of part roles.
 */
export function MaterialDialog() {
  const phone = useMediaQuery(PHONE);
  const open = useUi((s) => s.materialOpen);
  const setOpen = useUi((s) => s.setMaterialOpen);
  return (
    <Dialog
      inSheet={phone}
      open={open}
      onClose={() => setOpen(false)}
      title={t('Material')}
      info={
        <InfoTip label={t('About the material')} align="start">
          {t(
            'Pick the parts, the board and how far it reaches. Every piece stays its own copy; change it again any time.',
          )}
        </InfoTip>
      }
    >
      {open && <MaterialFields />}
    </Dialog>
  );
}

/** The Material control's fields (ADR-163), for the dialog and the drawer's Material group (ADR-313). */
export function MaterialFields() {
  const project = useDesign((s) => s.project);
  const editingItemId = useDesign((s) => s.editingItemId);
  const selectedItemId = useDesign((s) => s.selectedItemId);
  const selectedIds = useDesign((s) => s.selectedItemIds);
  const design = useDesign((s) => s.design);
  const highlight = useDesign((s) => s.highlight);
  const apply = useDesign((s) => s.applyMaterial);
  const clearPart = useDesign((s) => s.clearPartBoard);
  const setCommonBand = useDesign((s) => s.setCommonBand);
  const inProject = !!project && !editingItemId;
  const itemId = inProject ? selectedItemId : null;
  const item = inProject ? project.items.find((i) => i.id === itemId) : null;
  // The piece whose parts and roles are shown: the selected project item, else the open piece.
  const target: Design | null = inProject ? (item?.design ?? null) : design;

  const [scope, setScope] = useState<MaterialScope>('item');
  const [roles, setRoles] = useState<(MaterialRole | RunRole)[]>([]);
  // The part selected in the parts list or 3D view is preset when the dialog opens (project ids carry the item id).
  const [partId, setPartId] = useState(() => {
    const h = highlight[0] ?? '';
    if (h.startsWith('common:')) return h.split('/')[0];
    return itemId && h.startsWith(`${itemId}:`) ? h.slice(itemId.length + 1) : h;
  });
  const [boardKey, setBoardKey] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [force, setForce] = useState(false);
  const [decors, setDecors] = useState<Decor[]>([]);
  const [decorUnread, setDecorUnread] = useState(false);
  useEffect(() => {
    listDecors()
      .then(setDecors)
      .catch(() => setDecorUnread(true));
  }, []);
  // Edge band (ADR-188): keep the board's, a band of the project, one picked from a seller, or your own.
  const [bandChoice, setBandChoice] = useState(KEEP);
  const [own, setOwn] = useState<{
    kind: EdgeBandKind;
    thickness: string;
    width: number;
    code: string;
  }>({
    kind: 'abs',
    thickness: '',
    width: 22,
    code: '',
  });
  // A seller's band is picked in the product picker ("Band from a seller"), never listed in the select (G-584).
  const [picker, setPicker] = useState(false);
  const [picked, setPicked] = useState<{ b: EdgeBand; name: string } | null>(null);

  const run = useMemo(
    () => (inProject && itemId ? runOf(project, itemId) : null),
    [inProject, project, itemId],
  );
  const groupOk = inProject && (selectedIds.length > 1 || (run?.length ?? 0) > 1);
  const targets: Design[] = useMemo(() => {
    if (!inProject) return target ? [target] : [];
    if (scope === 'project') return project.items.map((i) => i.design);
    if (scope === 'group' && itemId)
      return (materialTargets(project, itemId, 'group', selectedIds) ?? []).map((i) => i.design);
    return target ? [target] : [];
  }, [inProject, project, scope, itemId, selectedIds, target]);
  // Run parts made from a reached item (ADR-188).
  const reachedRuns = useMemo(() => {
    if (!inProject) return [];
    const ids =
      scope === 'project'
        ? project.items.map((i) => i.id)
        : scope === 'group' && itemId
          ? (materialTargets(project, itemId, 'group', selectedIds) ?? []).map((i) => i.id)
          : itemId
            ? [itemId]
            : [];
    return runPartsOf(project, new Set(ids));
  }, [inProject, project, scope, itemId, selectedIds]);
  const available = useMemo(() => {
    const set = new Set<MaterialRole | RunRole>();
    for (const d of targets) for (const r of itemRoles(d)) set.add(r);
    for (const rp of reachedRuns) set.add(runRoleOf(rp));
    return [...MATERIAL_ROLES, ...RUN_ROLES].filter((r) => set.has(r));
  }, [targets, reachedRuns]);
  // Whole project starts with every part ticked, so a project-wide board is one tap less per part on a phone
  // (G-704, mobile review F18); the parts can still be unticked.
  const allParts = useRef(false);
  useEffect(() => {
    if (scope !== 'project' || !allParts.current) return;
    allParts.current = false;
    setRoles(available);
  }, [scope, available]);
  const parts = useMemo(() => {
    const own = target ? partRows(target) : [];
    if (!inProject) return own;
    // Common tops and bottoms (ADR-329) follow; they belong to the project, not to one item.
    const commons = commonPartRows(project);
    if (!itemId) return [...own, ...commons];
    // The item's run parts follow its own parts in the Part list.
    const runs = runPartsOf(project, new Set([itemId])).map((rp) => ({
      id: `run:${rp.id}`,
      label: `${t('Run: {part}', { part: tr(rp.label) })} — ${t('{name}, {t} mm', {
        name: tr(rp.material.name),
        t: rp.material.thickness,
      })}`,
      materialId: '',
      material: rp.material,
    }));
    return [...own, ...runs, ...commons];
  }, [target, inProject, project, itemId]);
  const part = parts.find((p) => p.id === partId) ?? parts[0];
  const common =
    scope === 'part' && part && 'common' in part ? (part.common as CommonPanel) : undefined;
  // Part boards whose part the piece no longer builds (ADR-151): kept and warned about until cleared here.
  const lost = useMemo(
    () => Object.keys(target?.partMaterials ?? {}).filter((id) => !parts.some((p) => p.id === id)),
    [target, parts],
  );
  const current = part
    ? 'material' in part
      ? (part.material as Material)
      : target?.materials.find((m) => m.id === part.materialId)
    : undefined;
  // A seller's board picked here is one more choice, chosen at once (N472).
  const [sellerOpen, setSellerOpen] = useState(false);
  const [sellerBoard, setSellerBoard] = useState<Material | null>(null);
  const [sellerNote, setSellerNote] = useState<{ busy: boolean; text: string } | null>(null);
  const choices = useMemo(() => {
    const list = boardChoices(inProject ? project : null, target, decors, current);
    return sellerBoard
      ? [
          ...list,
          {
            key: SELLER,
            label: t('{name}, {thickness} mm (seller)', {
              name: tr(sellerBoard.name),
              thickness: sellerBoard.thickness,
            }),
            board: sellerBoard,
          },
        ]
      : list;
  }, [inProject, project, target, decors, current, sellerBoard]);
  const chosenKey =
    boardKey && choices.some((c) => c.key === boardKey)
      ? boardKey
      : current && choices.some((c) => c.key === materialKey(current))
        ? materialKey(current)
        : (choices[0]?.key ?? '');
  const chosen = choices.find((c) => c.key === chosenKey);
  const bands = useMemo(
    () => projectBands(inProject ? project : null, target),
    [inProject, project, target],
  );
  const badThickness = own.thickness.trim() !== '' && parseTenths(own.thickness) === null;
  const ownBand: EdgeBand | null = (() => {
    const th = parseTenths(own.thickness);
    if (th === null) return null;
    const b: EdgeBand = {
      kind: own.kind,
      thickness: th,
      width: own.width,
      ...(own.code.trim() ? { code: own.code.trim() } : {}),
    };
    return bandProblems(b).length ? null : b;
  })();
  // A common panel with its own band (ADR-329) starts on that band, not on "Keep the board's band".
  const ownCommonBand = common?.band;
  const bandList =
    ownCommonBand && !bands.some((b) => bandKey(b) === bandKey(ownCommonBand))
      ? [ownCommonBand, ...bands]
      : bands;
  const shownChoice =
    bandChoice === KEEP && ownCommonBand ? `band:${bandKey(ownCommonBand)}` : bandChoice;
  const band: EdgeBand | undefined | null =
    shownChoice === KEEP
      ? undefined
      : bandChoice === OWN
        ? ownBand
        : bandChoice === PICKED
          ? picked?.b
          : bandList.find((b) => `band:${bandKey(b)}` === shownChoice);
  const board = chosen?.board;
  const pickerOffers = useCallback(
    (c: SellerCatalog[], q: string) => (board ? bandOffers(c, board, q) : []),
    [board],
  );
  const sellerOffers = useCallback(
    (c: SellerCatalog[], q: string) => (board ? boardOffers(c, board, q) : []),
    [board],
  );
  // Only the latest pick's reply may set the picture or re-enable Apply.
  const sellerRequest = useRef(0);
  const pickSeller = async (o: Offer) => {
    if (!board) return;
    // As a decor is (boards.ts): grain and sheet trim stay, the seller states the rest; the look follows its picture.
    const picked = {
      id: SELLER,
      grain: board.grain,
      color: board.color,
      ...boardPatch(o, board),
    } as Material;
    setSellerBoard(picked);
    setBoardKey(SELLER);
    setMsg(null);
    setSellerNote(o.p.i ? { busy: true, text: t('Loading the seller’s picture…') } : null);
    const id = ++sellerRequest.current;
    const r = await sellerPicture(o);
    if (id !== sellerRequest.current) return;
    if ('text' in r) return setSellerNote({ busy: false, text: r.text });
    setSellerBoard((b) => (b && b.product?.id === picked.product?.id ? { ...b, ...r } : b));
    setSellerNote(null);
  };
  const needsItem = scope !== 'project' && inProject && !item && !common;
  const canApply =
    !!chosen &&
    !sellerNote?.busy &&
    band !== null &&
    !needsItem &&
    (scope === 'part' ? !!part : roles.length > 0) &&
    (common ? !!band : targets.length > 0 || reachedRuns.length > 0);

  const go = () => {
    if (!chosen) return;
    if (common) {
      if (!band) return;
      setCommonBand(common.id, band);
      setMsg(t('{part}: edge band set.', { part: tr(part.label.split(' — ')[0]) }));
      return;
    }
    const id = inProject ? (itemId ?? project.items[0]?.id ?? null) : null;
    const r = apply(
      id,
      roles,
      chosen.board,
      scope,
      scope === 'part' ? part?.id : undefined,
      band ?? undefined,
      scope !== 'part' && force,
    );
    const said =
      scope === 'part'
        ? r.applied.length
          ? t('{part}: board set.', { part: part ? tr(part.label.split(' — ')[0]) : '' })
          : r.skipped.length
            ? t('Nothing changed: {why}.', { why: r.skipped.join('; ') })
            : t('No piece is selected. Tap a piece first.')
        : r.applied.length
          ? `${t('Applied to {n|# item|# items}', { n: r.applied.length })}${r.skipped.length ? t(', {n} skipped: {list}', { n: r.skipped.length, list: r.skipped.join('; ') }) : ''}.`
          : t('Nothing changed: {why}.', { why: r.skipped.join('; ') || t('no piece reached') });
    // A board on the whole project: the Cut list's Sheets tab opens on the new boards, the dialog closes and the
    // result shows as a notice (G-715, user pick 2026-12-09 "After Apply, show Sheets").
    if (scope === 'project' && r.applied.length) {
      if (location.hash !== '#editor') location.hash = 'editor';
      useUi.getState().setMode('build');
      useDesign.getState().setTab('sheets');
      useUi.getState().setNotice({ ok: true, text: said });
      useUi.getState().setMaterialOpen(false);
      return;
    }
    setMsg(said);
  };
  const toggleRole = (r: MaterialRole | RunRole) =>
    setRoles((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]));
  const scopes: {
    value: MaterialScope;
    label: string;
    disabled?: boolean;
    title?: string;
    ariaLabel?: string;
  }[] = [
    { value: 'part', label: t('Part@@scope') },
    { value: 'item', label: t('Item@@scope') },
    ...(inProject
      ? [
          {
            value: 'group' as const,
            label: t('Group@@scope'),
            ariaLabel: t('Material for: Group'),
            disabled: !groupOk,
            title: groupOk
              ? t('Group: the selected items, or the run this item stands in')
              : t('Not in a run: select two or more pieces to make a group'),
          },
          { value: 'project' as const, label: t('Whole project') },
        ]
      : []),
  ];
  const styleScope: FinishScope =
    scope === 'project'
      ? 'project'
      : scope === 'group' && selectedIds.length > 1
        ? 'selection'
        : scope === 'group'
          ? 'run'
          : 'piece';
  if (inProject && !project.items.length)
    return (
      <div className="material-fields empty center">
        <p>{t('No pieces yet. Add a piece to choose its board.')}</p>
        <button
          type="button"
          className="btn primary"
          onClick={() => {
            useUi.getState().setMaterialOpen(false);
            useUi.getState().askAddPiece();
          }}
        >
          <Icon name="plus" className="sm" />
          {t('Add a piece')}
        </button>
      </div>
    );
  return (
    <div className="material-fields">
      <div className="field">
        <span className="field-label" id="material-scope">
          {t('Apply to')}
        </span>
        <div
          className="segmented"
          role="radiogroup"
          aria-labelledby="material-scope"
          onKeyDown={rovingKeys}
        >
          {scopes.map((s, i) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={scope === s.value}
              tabIndex={rovingTab(
                scope === s.value,
                i,
                scopes.some((x) => x.value === scope),
              )}
              className={scope === s.value ? 'on' : ''}
              disabled={s.disabled}
              title={s.title}
              aria-label={s.ariaLabel}
              aria-describedby={s.disabled && s.title ? 'material-scope-why' : undefined}
              onClick={() => {
                if (s.value === 'project' && scope !== 'project') allParts.current = true;
                setScope(s.value);
                setMsg(null);
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        {/* Why a scope is off, as visible text a touch screen can read (ADR-255). */}
        {scopes
          .filter((x) => x.disabled && x.title)
          .map((x) => (
            <p key={x.value} id="material-scope-why" className="hint">
              {x.title}
            </p>
          ))}
      </div>
      {needsItem && (
        <p className="hint">{t('No piece is selected. Tap a piece, or choose Whole project.')}</p>
      )}
      {scope === 'part' ? (
        <Select
          label={t('Part@@scope')}
          value={part?.id ?? ''}
          options={parts.map((p) => ({ value: p.id, label: p.label }))}
          onChange={(v) => {
            setPartId(v);
            setBoardKey('');
            setMsg(null);
          }}
          info={
            <InfoTip label={t('About the part')} align="start">
              {t('The part is shown with the board it uses now.')}
            </InfoTip>
          }
        />
      ) : null}
      {/* A part with its own board can go back to its group's board (ADR-151, ADR-246). */}
      {scope === 'part' && part && target?.partMaterials?.[part.id] && (
        <p className="hint">
          <button
            type="button"
            className="btn outline sm"
            onClick={() => {
              // A refused change is said as refused (ADR-244, ADR-255).
              const why = clearPart(inProject ? itemId : null, part.id);
              setMsg(
                why
                  ? t('Nothing changed: {why}.', { why: tr(why) })
                  : t("{part}: back to its group's board.", {
                      part: tr(part.label.split(' — ')[0]),
                    }),
              );
            }}
          >
            {t("Use its group's board again")}
          </button>
        </p>
      )}
      {common && (
        <p className="hint">
          {t("Its board is the leftmost item's; only its edge band is set here.")}
        </p>
      )}
      {common?.band && (
        <p className="hint">
          <button
            type="button"
            className="btn outline sm"
            onClick={() => {
              setCommonBand(common.id);
              setMsg(null);
            }}
          >
            {t("Use the board's band again")}
          </button>
        </p>
      )}
      {/* Parts the piece no longer builds: no internal id is shown (ADR-255). */}
      {scope === 'part' &&
        lost.map((id, i) => (
          <p key={id} className="alert warning">
            <span>
              {t('A part this piece no longer builds has its own board; it is not used.')}
              {lost.length > 1 ? ` (${i + 1})` : ''}{' '}
              <button
                type="button"
                className="btn outline sm"
                aria-label={
                  lost.length > 1
                    ? `${t('Clear the board of a removed part')} (${i + 1})`
                    : t('Clear the board of a removed part')
                }
                onClick={() => {
                  const why = clearPart(inProject ? itemId : null, id);
                  setMsg(why ? t('Nothing changed: {why}.', { why: tr(why) }) : null);
                }}
              >
                {t('Clear')}
              </button>
            </span>
          </p>
        ))}
      {/* No chip group when there is no part to tick (no item selected). */}
      {scope !== 'part' && available.length > 0 && (
        <div className="field">
          <span className="field-label" id="material-parts">
            {t('Parts@@material')}
          </span>
          <div
            className="segmented multi material-chips"
            role="group"
            aria-labelledby="material-parts"
          >
            {available.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={roles.includes(r)}
                className={roles.includes(r) ? 'on' : ''}
                onClick={() => {
                  toggleRole(r);
                  setMsg(null);
                }}
              >
                {r in RUN_LABEL ? RUN_LABEL[r as RunRole]() : ROLE_LABEL[r as MaterialRole]()}
              </button>
            ))}
          </div>
          {!roles.length && <p className="hint">{t('Pick at least one part.')}</p>}
        </div>
      )}
      {scope !== 'part' && (
        <label className="toggle">
          <input
            type="checkbox"
            checked={force}
            onChange={(e) => {
              setForce(e.target.checked);
              setMsg(null);
            }}
          />{' '}
          {t('Replace parts with their own board too')}
        </label>
      )}
      {!common && (
        <>
          <Select
            label={t('Board')}
            value={chosenKey}
            options={choices.map((c) => ({ value: c.key, label: c.label }))}
            onChange={(v) => {
              setBoardKey(v);
              setMsg(null);
            }}
          />
          {board && (
            <div className="seller-row">
              <button type="button" className="btn sm outline" onClick={() => setSellerOpen(true)}>
                <Icon name="search" className="sm" />
                {t('Board from a seller')}
              </button>
              {sellerNote && (
                <p className={sellerNote.busy ? 'hint' : 'alert info'} role="status">
                  {!sellerNote.busy && <Icon name="info" className="sm" />}
                  <span>{sellerNote.text}</span>
                </p>
              )}
              <ProductPicker
                open={sellerOpen}
                title={t('Product from a seller for {name}', { name: tr(board.name) })}
                hint={t(
                  'Boards and worktops, {n} mm first. The pick sets the name, thickness, sheet size, labels and the seller’s picture as the board’s look; grain stays.',
                  { n: board.thickness },
                )}
                offers={sellerOffers}
                onClose={() => setSellerOpen(false)}
                onPick={(o: Offer) => {
                  setSellerOpen(false);
                  void pickSeller(o);
                }}
              />
            </div>
          )}
        </>
      )}
      <Select
        label={t('Edge band')}
        value={shownChoice}
        options={[
          ...(ownCommonBand ? [] : [{ value: KEEP, label: t("Keep the board's band") }]),
          ...bandList.map((b) => ({ value: `band:${bandKey(b)}`, label: bandText(b) })),
          ...(picked
            ? [
                {
                  value: PICKED,
                  label: t('{band} (seller: {name})', {
                    band: bandText(picked.b),
                    name: picked.name,
                  }),
                },
              ]
            : []),
          { value: OWN, label: t('Your own band…') },
        ]}
        onChange={(v) => {
          setBandChoice(v);
          setMsg(null);
        }}
      />
      {board && (
        <div className="seller-row">
          <button type="button" className="btn sm outline" onClick={() => setPicker(true)}>
            <Icon name="search" className="sm" />
            {t('Band from a seller')}
          </button>
          <ProductPicker
            open={picker}
            title={t('Edge band from a seller for {name}', { name: tr(board.name) })}
            hint={t(
              'Bands at least {n} mm wide, the same decor code first. The pick sets type, thickness, width and code.',
              { n: board.thickness },
            )}
            offers={pickerOffers}
            onClose={() => setPicker(false)}
            onPick={(o: Offer) => {
              const b = bandFromOffer(o);
              setPicker(false);
              if (!b) {
                setMsg(t('The seller states no thickness or width for this band.'));
                return;
              }
              setPicked({ b, name: o.p.n });
              setBandChoice(PICKED);
              setMsg(null);
            }}
          />
        </div>
      )}
      {bandChoice === OWN && (
        <div className="own-band" role="group" aria-label={t('Your own band')}>
          <Select<EdgeBandKind>
            label={t('Band type')}
            value={own.kind}
            options={BAND_KINDS.map((k) => ({ value: k.value, label: k.label }))}
            onChange={(v) => setOwn((o) => ({ ...o, kind: v }))}
          />
          <div className="field">
            <label htmlFor="own-band-th">{t('Band thickness (mm)')}</label>
            <input
              id="own-band-th"
              inputMode="decimal"
              value={own.thickness}
              placeholder="0.8"
              aria-invalid={badThickness || undefined}
              aria-describedby={badThickness ? 'own-band-th-err' : undefined}
              onChange={(e) => setOwn((o) => ({ ...o, thickness: e.target.value }))}
            />
            {/* A typed thickness that is not tenths of a mm is marked, with the board band editor's text (ADR-255). */}
            {badThickness && (
              <p className="field-error" id="own-band-th-err">
                {t('From 0.1 to 10 mm, one decimal.')}
              </p>
            )}
          </div>
          <MmField
            label={t('Band width')}
            value={own.width}
            min={1}
            max={100}
            step={1}
            onChange={(v) => setOwn((o) => ({ ...o, width: v }))}
          />
          <div className="field">
            <label htmlFor="own-band-code">{t('Band code')}</label>
            <input
              id="own-band-code"
              value={own.code}
              onChange={(e) => setOwn((o) => ({ ...o, code: e.target.value }))}
            />
          </div>
          {!ownBand && (
            <p className="hint">
              {t('Give a thickness in tenths of a mm (for example 0.8) and a width.')}
            </p>
          )}
        </div>
      )}
      {decorUnread && (
        <p className="alert error" role="alert">
          <Icon name="alert-circle" className="sm" />
          <span>{t('The decor list could not be read from this browser.')}</span>
        </p>
      )}
      <button
        type="button"
        className="btn primary material-apply"
        onClick={go}
        disabled={!canApply}
      >
        {t('Apply material')}
      </button>
      {msg && (
        <p className="hint" role="status">
          {msg}
        </p>
      )}
      {inProject && item && <StyleSuggestions itemId={item.id} scope={styleScope} />}
    </div>
  );
}
