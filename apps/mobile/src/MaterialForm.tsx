// ADR-163, ADR-188, ADR-326: one Material control (web MaterialDialog): a board on one part, the item, the group or the
// whole project, on any combination of part roles. With a project it applies to its items; without, to the open piece.
import { bandKey } from '@furniture-builder/core/cutlist';
import { boardChoices, projectBands } from '@furniture-builder/core/boards';
import {
  applyMaterial,
  itemRoles,
  materialTargets,
  putPartBoard,
  putProjectPartBoard,
  putRoleBoards,
  roleName,
  RUN_ROLES,
  runPartsOf,
  runRoleOf,
  withoutPartBoard,
  type MaterialRole,
  type MaterialScope,
  type RunRole,
} from '@furniture-builder/core/finish';
import { BAND_KINDS, bandProblems, bandText, parseTenths } from '@furniture-builder/core/materials';
import { SCHEMA_VERSION } from '@furniture-builder/core/design';
import { commonPartRows, partRows } from '@furniture-builder/core/partRows';
import { keepLockedPieces } from '@furniture-builder/core/pieceLocks';
import { withCommonBand } from '@furniture-builder/core/common';
import { materialKey } from '@furniture-builder/core/projectModel';
import { runOf } from '@furniture-builder/core/projectRuns';
import type { CommonPanel, Project } from '@furniture-builder/core/projectDoc';
import { MATERIAL_ROLES } from '@furniture-builder/core/roles';
import {
  bandFromOffer,
  bandOffers,
  boardOffers,
  boardPatch,
  type Offer,
  type SellerCatalog,
} from '@furniture-builder/core/sellers';
import type { Design, EdgeBand, EdgeBandKind, Material } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Button } from './Button';
import { phone } from './device';
import { Choice, Input, Note, Status } from './form';
import { checked, whole } from './pieceSettings';
import { ProductPicker } from './ProductPicker';
import { commit, type Change } from './projectEdit';
import { Picker, type Apply } from './SettingsFields';

type Target =
  | { design: Design; apply: Apply; project?: undefined }
  | {
      project: Project;
      itemId: string;
      /** False: the change was refused. */
      change: (c: Change) => boolean;
    };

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
const PICKED = 'picked';
const SELLER = 'seller';
const isRun = (r: MaterialRole | RunRole): r is RunRole => (RUN_ROLES as string[]).includes(r);

export function MaterialForm(props: Target) {
  const project = props.project;
  const itemId = props.project ? props.itemId : undefined;
  const item = project?.items.find((i) => i.id === itemId);
  const design = props.project ? item?.design : props.design;
  const [scope, setScope] = useState<MaterialScope>('item');
  const [roles, setRoles] = useState<(MaterialRole | RunRole)[]>([]);
  const [partId, setPartId] = useState('');
  const [boardKey, setBoardKey] = useState('');
  const [force, setForce] = useState(false);
  const [said, setSaid] = useState<string>();
  const [decors] = useState(() => phone.decors());
  const [bandChoice, setBandChoice] = useState(KEEP);
  const [own, setOwn] = useState<{
    kind: EdgeBandKind;
    thickness: string;
    width: string;
    code: string;
  }>({ kind: 'abs', thickness: '', width: '22', code: '' });
  const [picked, setPicked] = useState<{ b: EdgeBand; name: string }>();
  const [sellerBoard, setSellerBoard] = useState<Material>();
  const [picking, setPicking] = useState<'board' | 'band'>();
  if (!design) return null;

  const ids = (s: MaterialScope): string[] =>
    !project || !itemId
      ? []
      : s === 'project'
        ? project.items.map((i) => i.id)
        : s === 'group'
          ? (materialTargets(project, itemId, 'group') ?? []).map((i) => i.id)
          : [itemId];
  const reached = project
    ? project.items.filter((i) => ids(scope).includes(i.id)).map((i) => i.design)
    : [design];
  const runs = project ? runPartsOf(project, new Set(ids(scope))) : [];
  const has = new Set<MaterialRole | RunRole>([
    ...reached.flatMap((d) => itemRoles(d)),
    ...runs.map(runRoleOf),
  ]);
  const available = [...MATERIAL_ROLES, ...RUN_ROLES].filter((r) => has.has(r));
  const parts: { id: string; label: string; board?: Material; common?: CommonPanel }[] = [
    ...partRows(design).map((p) => ({
      id: p.id,
      label: p.label,
      board: design.materials.find((m) => m.id === p.materialId),
    })),
    ...(project && itemId ? runPartsOf(project, new Set([itemId])) : []).map((rp) => ({
      id: `run:${rp.id}`,
      label: `${t('Run: {part}', { part: tr(rp.label) })} — ${t('{name}, {t} mm', {
        name: tr(rp.material.name),
        t: rp.material.thickness,
      })}`,
      board: rp.material,
    })),
    // Common tops and bottoms (ADR-329): only their edge band is set.
    ...(project ? commonPartRows(project) : []).map((c) => ({
      id: c.id,
      label: c.label,
      board: c.material,
      common: c.common,
    })),
  ];
  const part = parts.find((p) => p.id === partId) ?? parts[0];
  const current = part?.board;
  const common = scope === 'part' ? part?.common : undefined;
  const listed = boardChoices(project, design, decors, current);
  const choices = sellerBoard
    ? [
        ...listed,
        {
          key: SELLER,
          label: t('{name}, {thickness} mm (seller)', {
            name: tr(sellerBoard.name),
            thickness: sellerBoard.thickness,
          }),
          board: sellerBoard,
        },
      ]
    : listed;
  const chosen =
    choices.find((c) => c.key === boardKey) ??
    (current && choices.find((c) => c.key === materialKey(current))) ??
    choices[0];
  const projectBandList = projectBands(project, design);
  // A common panel with its own band (ADR-329) starts on that band, not on "Keep the board's band" (as on the web).
  const ownCommonBand = common?.band;
  const bands =
    ownCommonBand && !projectBandList.some((b) => bandKey(b) === bandKey(ownCommonBand))
      ? [ownCommonBand, ...projectBandList]
      : projectBandList;
  const shownChoice =
    bandChoice === KEEP && ownCommonBand ? `band:${bandKey(ownCommonBand)}` : bandChoice;
  const thickness = parseTenths(own.thickness);
  const made: EdgeBand | undefined =
    thickness === null
      ? undefined
      : {
          kind: own.kind,
          thickness,
          width: whole(own.width),
          ...(own.code.trim() ? { code: own.code.trim() } : {}),
        };
  const ownBand = made && !bandProblems(made).length ? made : undefined;
  const band =
    shownChoice === OWN
      ? ownBand
      : shownChoice === PICKED
        ? picked?.b
        : bands.find((b) => `band:${bandKey(b)}` === shownChoice);
  const bandMissing = shownChoice !== KEEP && !band;
  const lost = Object.keys(design.partMaterials ?? {}).filter(
    (id) => !parts.some((p) => p.id === id),
  );
  const canApply =
    !!chosen &&
    !bandMissing &&
    (!common || !!band) &&
    (scope === 'part' ? !!part : roles.length > 0);

  const report = (applied: number, skipped: string[]) =>
    setSaid(
      applied
        ? `${t('Applied to {n|# item|# items}', { n: applied })}${skipped.length ? t(', {n} skipped: {list}', { n: skipped.length, list: skipped.join('; ') }) : ''}.`
        : t('Nothing changed: {why}.', { why: skipped.join('; ') || t('no piece reached') }),
    );

  const go = () => {
    if (!chosen) return;
    const board = chosen.board;
    setSaid(undefined);
    const partSet = () => t('{part}: board set.', { part: tr(part!.label.split(' — ')[0]!) });
    if (!props.project) {
      if (scope === 'part') {
        const edit = checked(props.design, putPartBoard(props.design, part!.id, board, band));
        props.apply(edit);
        if (edit.ok) setSaid(partSet());
        return;
      }
      const r = putRoleBoards(
        props.design,
        roles.filter((x): x is MaterialRole => !isRun(x)),
        board,
        band,
        force,
      );
      const edit = checked(props.design, r.design);
      props.apply(edit);
      if (edit.ok) report(r.applied.length ? 1 : 0, r.skipped.map(roleName));
      return;
    }
    const p = props.project;
    if (common) {
      if (band && props.change(commit(p, withCommonBand(p, common.id, band))))
        setSaid(t('{part}: edge band set.', { part: tr(part!.label.split(' — ')[0]!) }));
      return;
    }
    if (scope === 'part') {
      const put = putProjectPartBoard(p, props.itemId, part!.id, board, band);
      if (put && props.change(commit(p, put.project))) setSaid(partSet());
      return;
    }
    const r = applyMaterial(p, props.itemId, roles, board, scope, undefined, band, force);
    if (!r.applied.length) return report(0, r.skipped);
    // A piece with locked boards is left as it was and named (ADR-244).
    const kept = keepLockedPieces(p, r.project, ['boardsLocked']);
    const skipped = [...r.skipped, ...kept.kept.map((name) => t('{name}: locked', { name }))];
    const applied = r.applied.length - kept.kept.length;
    if (applied < 1) return report(0, skipped);
    if (props.change(commit(p, kept.project))) report(applied, skipped);
  };

  const clearPart = (id: string) => {
    if (!props.project) {
      const next = {
        ...withoutPartBoard(props.design, id),
        schemaVersion: SCHEMA_VERSION,
      } as Design;
      return props.apply(checked(props.design, next));
    }
    const p = props.project;
    props.change(
      commit(p, {
        ...p,
        items: p.items.map((i) =>
          i.id === props.itemId ? { ...i, design: withoutPartBoard(i.design, id) } : i,
        ),
      }),
    );
  };

  const toggle = (r: MaterialRole | RunRole) => {
    setSaid(undefined);
    setRoles((all) => (all.includes(r) ? all.filter((x) => x !== r) : [...all, r]));
  };
  const inGroup = !!project && !!itemId && (runOf(project, itemId)?.length ?? 0) > 1;
  const offers = (c: SellerCatalog[], q: string) =>
    !chosen
      ? []
      : picking === 'band'
        ? bandOffers(c, chosen.board, q)
        : boardOffers(c, chosen.board, q);

  return (
    <>
      <Note>
        {t(
          'Pick the parts, the board and how far it reaches. Every piece stays its own copy; change it again any time.',
        )}
      </Note>
      <Choice<MaterialScope>
        label={t('Apply to')}
        value={scope}
        options={[
          { value: 'part', label: t('Part@@scope') },
          { value: 'item', label: t('Item@@scope') },
          ...(inGroup ? [{ value: 'group' as const, label: t('Group@@scope') }] : []),
          ...(project ? [{ value: 'project' as const, label: t('Whole project') }] : []),
        ]}
        onChange={(s) => {
          setScope(s);
          setSaid(undefined);
          // The whole project starts with every part ticked (G-704).
          if (s === 'project' && project) {
            const all = new Set<MaterialRole | RunRole>([
              ...project.items.flatMap((i) => itemRoles(i.design)),
              ...runPartsOf(project, new Set(project.items.map((i) => i.id))).map(runRoleOf),
            ]);
            setRoles([...MATERIAL_ROLES, ...RUN_ROLES].filter((r) => all.has(r)));
          }
        }}
      />
      {scope === 'part' ? (
        <>
          {part && (
            <Picker
              title={t('Part: {name}', { name: part.label })}
              items={parts}
              text={(p) => p.label}
              noneLabel={t('Keep this part')}
              onPick={(p) => {
                if (!p) return;
                setPartId(p.id);
                setBoardKey('');
                setSaid(undefined);
              }}
            />
          )}
          {part && design.partMaterials?.[part.id] && (
            <Button label={t("Use its group's board again")} onPress={() => clearPart(part.id)} />
          )}
          {common && (
            <Note>{t("Its board is the leftmost item's; only its edge band is set here.")}</Note>
          )}
          {common?.band && props.project && (
            <Button
              label={t("Use the board's band again")}
              onPress={() => {
                const p = props.project!;
                setSaid(undefined);
                props.change(commit(p, withCommonBand(p, common.id)));
              }}
            />
          )}
          {lost.map((id, i) => (
            <Button
              key={id}
              label={`${t('Clear the board of a removed part')}${lost.length > 1 ? ` (${i + 1})` : ''}`}
              onPress={() => clearPart(id)}
            />
          ))}
        </>
      ) : (
        <>
          {available.map((r) => (
            <Button
              key={r}
              label={isRun(r) ? RUN_LABEL[r]() : ROLE_LABEL[r]()}
              toggle
              on={roles.includes(r)}
              onPress={() => toggle(r)}
            />
          ))}
          {!roles.length && <Note>{t('Pick at least one part.')}</Note>}
          <Button
            label={t('Replace parts with their own board too')}
            toggle
            on={force}
            onPress={() => setForce(!force)}
          />
        </>
      )}
      {!common && (
        <>
          <Choice
            label={t('Board')}
            value={chosen?.key ?? ''}
            options={choices.map((c) => ({ value: c.key, label: c.label }))}
            onChange={(v) => {
              setBoardKey(v);
              setSaid(undefined);
            }}
          />
          <Button
            label={t('Board from a seller')}
            disabled={!chosen}
            onPress={() => setPicking('board')}
          />
        </>
      )}
      <Choice
        label={t('Edge band')}
        value={shownChoice}
        options={[
          { value: KEEP, label: t("Keep the board's band") },
          ...bands.map((b) => ({ value: `band:${bandKey(b)}`, label: bandText(b) })),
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
          setSaid(undefined);
        }}
      />
      <Button
        label={t('Band from a seller')}
        disabled={!chosen}
        onPress={() => setPicking('band')}
      />
      {bandChoice === OWN && (
        <>
          <Choice<EdgeBandKind>
            label={t('Band type')}
            value={own.kind}
            options={BAND_KINDS.map((k) => ({ value: k.value, label: tr(k.label) }))}
            onChange={(kind) => setOwn({ ...own, kind })}
          />
          <Input
            label={t('Band thickness (mm)')}
            value={own.thickness}
            keyboardType="decimal-pad"
            onChangeText={(v) => setOwn({ ...own, thickness: v.replace(',', '.') })}
          />
          <Input
            label={t('Band width (mm)')}
            value={own.width}
            keyboardType="number-pad"
            onChangeText={(width) => setOwn({ ...own, width })}
          />
          <Input
            label={t('Band code')}
            value={own.code}
            onChangeText={(code) => setOwn({ ...own, code })}
          />
          {!ownBand && (
            <Note>{t('Give a thickness in tenths of a mm (for example 0.8) and a width.')}</Note>
          )}
        </>
      )}
      <Button label={t('Apply material')} disabled={!canApply} onPress={go} />
      <Status text={said} />
      {picking && chosen && (
        <ProductPicker
          title={
            picking === 'band'
              ? t('Edge band from a seller for {name}', { name: tr(chosen.board.name) })
              : t('Product from a seller for {name}', { name: tr(chosen.board.name) })
          }
          hint={
            picking === 'band'
              ? t(
                  'Bands at least {n} mm wide, the same decor code first. The pick sets type, thickness, width and code.',
                  { n: chosen.board.thickness },
                )
              : t(
                  'Boards and worktops, {n} mm first. The pick sets the name, thickness, sheet size and labels; grain and the look stay.',
                  { n: chosen.board.thickness },
                )
          }
          offers={offers}
          onClose={() => setPicking(undefined)}
          onPick={(o: Offer) => {
            setPicking(undefined);
            setSaid(undefined);
            if (picking === 'board') {
              const base = chosen.board;
              setSellerBoard({
                id: SELLER,
                grain: base.grain,
                color: base.color,
                ...boardPatch(o, base),
              } as Material);
              setBoardKey(SELLER);
              return;
            }
            const b = bandFromOffer(o);
            if (!b) return setSaid(t('The seller states no thickness or width for this band.'));
            setPicked({ b, name: o.p.n });
            setBandChoice(PICKED);
          }}
        />
      )}
    </>
  );
}
