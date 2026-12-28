// ADR-326: the inside of a piece from Settings: a cabinet's quick bays and shelves layout, a desk's drawer units and a
// corner unit's wings, edited space by space with the drawing's own actions.
import {
  bayLayoutOf,
  findInProduct,
  MAX_BAYS,
  pedestalRoot,
  usesPedestal,
} from '@furniture-builder/core/design';
import { MAX_SHELVES } from '@furniture-builder/core/limits';
import { spaceWording } from '@furniture-builder/core/spaceNames';
import type { Design, Space } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { buildModel } from '@furniture-builder/core/build';
import { useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { Button } from './Button';
import { Choice, Commit, Heading, Note } from './form';
import { setBays, whole } from './pieceSettings';
import { Fold, type Apply } from './SettingsFields';
import { SpaceActions } from './SpaceActions';
import type { Editor } from './editorParts';
import { useAnnounce } from './useAnnounce';

export function Bays({ design, round, apply }: { design: Design; round: number; apply: Apply }) {
  if (design.product.kind !== 'cabinet') return null;
  const interior = design.product.params.interior;
  const layout = bayLayoutOf(interior);
  const cur = layout ?? { bays: 1, shelves: 0, doors: 0 as const };
  const change = (patch: Partial<typeof cur>) => {
    const run = () => apply(setBays(design, { ...cur, ...patch }));
    if (layout) return run();
    // Cancelled: the field goes back.
    Alert.alert(t('The inside has its own layout. Replace it with equal bays?'), undefined, [
      { text: t('Cancel'), style: 'cancel', onPress: () => apply({ ok: true, design }) },
      { text: t('Replace'), style: 'destructive', onPress: run },
    ]);
  };
  const count = (label: string, key: 'bays' | 'shelves', min: number, max: number) => (
    <Commit
      key={`${cur[key]}:${round}`}
      label={label}
      value={String(cur[key])}
      number
      onCommit={(text) => {
        const v = whole(text);
        if (v >= min && v <= max) return change({ [key]: v });
        apply({ ok: false, errors: [t('Whole number from {min} to {max}.', { min, max })] });
      }}
    />
  );
  return (
    <Fold title={t('Bays and shelves')}>
      {!layout && (
        <Note>
          {t('The inside is laid out space by space. Changing these replaces it with equal bays.')}
        </Note>
      )}
      {count(t('Bays (divided by uprights)'), 'bays', 1, MAX_BAYS)}
      {count(t('Shelves in each bay'), 'shelves', 0, MAX_SHELVES)}
      <Choice<0 | 1 | 2>
        label={t('Doors on each bay')}
        value={cur.doors}
        options={[
          { value: 0, label: t('None') },
          { value: 1, label: t('One') },
          { value: 2, label: t('Pair') },
        ]}
        onChange={(doors) => change({ doors })}
      />
    </Fold>
  );
}

/** The inside of each drawer unit of a desk and each wing of a corner unit. */
export function Insides({ design, apply }: { design: Design; apply: Apply }) {
  const p = design.product;
  const roots: { title: string; root: Space }[] = [];
  if (p.kind === 'desk')
    for (const side of ['left', 'right'] as const)
      if (usesPedestal(p.params, side))
        roots.push({
          title: side === 'left' ? t('Left drawer unit') : t('Right drawer unit'),
          root: pedestalRoot(p.params, side, p.id),
        });
  if (p.kind === 'corner') {
    const { variant, interior, wingInterior } = p.params;
    roots.push({
      title:
        variant === 'blind'
          ? t('Usable section')
          : variant === 'diagonal'
            ? t('Shelves and doors')
            : t('Back-wall wing'),
      root: interior,
    });
    if (variant === 'l-shape') roots.push({ title: t('Side-wall wing'), root: wingInterior });
  }
  return roots.map(({ title, root }) => (
    <Tree key={root.id} title={title} design={design} root={root} apply={apply} />
  ));
}

/** The drawing editor's space panel, saving through Settings. Nothing is selected on a drawing here. */
function editorOf(design: Design, apply: Apply, note: (text: string) => void): Editor {
  const run: Editor['run'] = (make) => apply(make(design));
  return { design, run, set: run, note, select: () => {} };
}

function leaves(s: Space): Space[] {
  return s.kind === 'split' ? s.children.flatMap(leaves) : [s];
}

function Tree(props: { title: string; design: Design; root: Space; apply: Apply }) {
  const { design, root, apply } = props;
  const [chosen, setChosen] = useState<string>();
  const [said, setSaid] = useState('');
  useAnnounce(said, undefined, true);
  const model = useMemo(() => buildModel(design), [design]);
  const list = leaves(root);
  const id = chosen && findInProduct(design.product, chosen) ? chosen : list[0]?.id;
  const label = (s: Space, n: number) => {
    const count = s.kind === 'shelves' || s.kind === 'drawers' ? s.count : 0;
    return `${n + 1}. ${spaceWording(s.kind, count, s.kind === 'empty' && !!s.infill) || t('Divided')}`;
  };
  return (
    <>
      <Heading>{props.title}</Heading>
      {list.length > 1 &&
        list.map((s, n) => (
          <Button key={s.id} label={label(s, n)} on={s.id === id} onPress={() => setChosen(s.id)} />
        ))}
      {id && <SpaceActions edit={editorOf(design, apply, setSaid)} model={model} id={id} />}
      {!!said && <Note>{said}</Note>}
    </>
  );
}
