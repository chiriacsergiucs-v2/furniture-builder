// What can be done with the space chosen on the drawing: its contents, size, division, fronts, handles and layouts.
import { catalogFamilies } from '@furniture-builder/core/catalog';
import { applyLayout, layoutPresets } from '@furniture-builder/core/catalog/presets';
import {
  changeKind,
  findInProduct,
  fr,
  holdsSomething,
  parentOf,
} from '@furniture-builder/core/design';
import { rearInfillAllowed, withInfill } from '@furniture-builder/core/infill';
import { POSITION_MAX } from '@furniture-builder/core/limits';
import { KIND_LABEL } from '@furniture-builder/core/spaceNames';
import type {
  ApplianceNiche,
  FurnitureModel,
  InfillFace,
  Space,
  SpaceKind,
  SplitSize,
} from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from './Button';
import { rearLeftOut, split, updateSpace } from './edit';
import { Section, useEditorStyles, type Editor, type SpaceChange } from './editorParts';
import { NumberEntry } from './Entry';
import { FrontActions } from './FrontActions';
import { confirm, Choice } from './projectFields';
import { QuickCounts } from './QuickCounts';
import { SplitActions } from './SplitActions';

/** The notch the web editor starts with (ADR-043); the person measures their own. */
const U_CUT = { width: 250, depth: 200 };

export function SpaceActions(props: {
  edit: Editor;
  model: FurnitureModel;
  id: string;
  /** A number that changes each time the size on the drawing is tapped. */
  focusSize?: number;
}) {
  const styles = useEditorStyles();
  const { edit, model, id } = props;
  const found = findInProduct(edit.design.product, id);
  if (!found) return null;
  const { space, root } = found;
  const parent = parentOf(root, id);
  const change = (fn: (s: Space) => Space, also?: string) =>
    edit.run((d) => {
      if (also) edit.note(also);
      if (rearLeftOut(d, id, fn))
        edit.note(t('The closed panels on the rear were left out: this piece has a back.'));
      return updateSpace(d, id, fn);
    });
  const set: SpaceChange = (fn) => edit.set((d) => updateSpace(d, id, fn));
  const kind = (k: SpaceKind) => (
    <Button
      key={k}
      label={KIND_LABEL[k]}
      on={space.kind === k}
      onPress={() => {
        if (k === space.kind) return;
        // A change of contents resets them; Undo brings them back (flow cost audit P10).
        change(
          (s) => changeKind(s, k),
          space.kind === 'empty'
            ? undefined
            : t('The {what} settings of this space were reset.', {
                what: KIND_LABEL[space.kind].toLowerCase(),
              }),
        );
      }}
    />
  );
  return (
    <View style={styles.section}>
      {space.kind !== 'split' && (
        <>
          <View style={styles.row}>
            {(['empty', 'shelves', 'drawers', 'hanging'] as const).map(kind)}
          </View>
          <QuickCounts edit={edit} id={id} keys={['shelves', 'drawers']} />
          <View style={styles.row}>
            <Button
              label={t('Split left and right')}
              onPress={() => edit.run((d) => split(d, id, 'x'))}
            />
            <Button
              label={t('Split top and bottom')}
              onPress={() => edit.run((d) => split(d, id, 'y'))}
            />
          </View>
        </>
      )}
      <QuickCounts edit={edit} id={id} keys={['vdiv', 'hdiv', 'doors', 'sliding']} />
      {space.kind !== 'split' && (
        <Contents
          space={space}
          model={model}
          change={change}
          set={set}
          rear={rearInfillAllowed(edit.design.product)}
        />
      )}
      <SpaceSize edit={edit} model={model} space={space} parent={parent} focus={props.focusSize} />
      {space.kind === 'split' && (
        <SplitActions edit={edit} model={model} space={space} change={change} set={set} />
      )}
      <FrontActions
        space={space}
        root={root}
        change={change}
        set={set}
        select={edit.select}
        runHandle={edit.inProject?.runHandle}
      />
      <Layouts space={space} change={change} />
    </View>
  );
}

/** What belongs to the space's kind: shelves, drawers, rail, closed panel and appliance niche. */
function Contents(props: {
  space: Exclude<Space, { kind: 'split' }>;
  model: FurnitureModel;
  change: SpaceChange;
  set: SpaceChange;
  rear: boolean;
}) {
  const styles = useEditorStyles();
  const { space, change, set, model } = props;
  if (space.kind === 'shelves')
    return space.count > 0 ? (
      <Button
        label={t('Adjustable, on shelf pins')}
        toggle
        on={!!space.adjustable}
        onPress={() => change((s) => ({ ...s, adjustable: !space.adjustable }) as Space)}
      />
    ) : null;
  if (space.kind === 'hanging')
    return (
      <Section title={t('Hanging')}>
        <View style={styles.fields}>
          <NumberEntry
            label={t('Rail below top')}
            value={space.railDrop}
            min={0}
            max={500}
            onSet={(v) => set((s) => ({ ...s, railDrop: v }) as Space)}
          />
        </View>
      </Section>
    );
  if (space.kind === 'drawers') {
    const notch = (patch: Partial<typeof U_CUT>): void =>
      set((s) => (s.kind === 'drawers' && s.uCut ? { ...s, uCut: { ...s.uCut, ...patch } } : s));
    return (
      <Section title={t('Drawers')}>
        {space.count > 1 && <DrawerHeights space={space} model={model} change={change} set={set} />}
        {!space.front && (
          <Button
            label={t('Top drawer is a fixed front (sink false front)')}
            toggle
            on={!!space.fixedTop}
            onPress={() =>
              change((s) =>
                s.kind === 'drawers' ? { ...s, fixedTop: !space.fixedTop || undefined } : s,
              )
            }
          />
        )}
        <Button
          label={t('Top drawer cut around a sink trap')}
          toggle
          on={!!space.uCut}
          onPress={() =>
            change((s) =>
              s.kind === 'drawers' ? { ...s, uCut: space.uCut ? null : { ...U_CUT } } : s,
            )
          }
        />
        {space.uCut && (
          <View style={styles.fields}>
            <NumberEntry
              label={t('Notch width')}
              value={space.uCut.width}
              min={50}
              max={1000}
              onSet={(width) => notch({ width })}
            />
            <NumberEntry
              label={t('Notch depth')}
              value={space.uCut.depth}
              min={50}
              max={800}
              hint={t('Measure your trap and pipes')}
              onSet={(depth) => notch({ depth })}
            />
          </View>
        )}
      </Section>
    );
  }
  const faces: { value: InfillFace | 'none'; label: string }[] = [
    { value: 'none', label: t('None') },
    { value: 'front', label: t('Front@@side') },
    ...(props.rear
      ? [
          { value: 'rear' as const, label: t('Rear@@side') },
          { value: 'both' as const, label: t('Both') },
        ]
      : []),
  ];
  return (
    <>
      <Choice<InfillFace | 'none'>
        label={t('Closed panel')}
        value={space.infill ?? 'none'}
        options={faces}
        onChange={(v) => change((s) => withInfill(s, v === 'none' ? undefined : v))}
      />
      <Appliance space={space} model={model} change={change} set={set} />
    </>
  );
}

/** Appliance niche on an empty space (ADR-036): every size typed from the appliance's installation drawing. */
function Appliance(props: {
  space: Extract<Space, { kind: 'empty' }>;
  model: FurnitureModel;
  change: SpaceChange;
  set: SpaceChange;
}) {
  const styles = useEditorStyles();
  const { space, change, set } = props;
  const a = space.appliance;
  const opening = props.model.spaces.find((o) => o.nodeId === space.id);
  const withNiche =
    (next: ApplianceNiche | undefined) =>
    (s: Space): Space => {
      if (s.kind !== 'empty') return s;
      const { appliance: _drop, ...rest } = s;
      void _drop;
      return next ? { ...rest, appliance: next } : rest;
    };
  const kinds: { value: ApplianceNiche['kind']; label: string }[] = [
    { value: 'oven', label: t('Oven') },
    { value: 'microwave', label: t('Microwave') },
    { value: 'fridge', label: t('Fridge') },
    { value: 'dishwasher', label: t('Dishwasher') },
    { value: 'hob', label: t('Hob') },
    { value: 'other', label: t('Other') },
  ];
  return (
    <>
      <Button
        label={t('Niche for a built-in appliance')}
        toggle
        on={!!a}
        // No appliance size is filled in (ADR-036, ADR-249): the niche starts at the opening the model measured.
        disabled={!a && !opening}
        onPress={() =>
          change(
            withNiche(
              a || !opening
                ? undefined
                : { kind: 'other', w: opening.box.w, h: opening.box.h, d: opening.box.d },
            ),
          )
        }
      />
      {a && (
        <>
          <Choice<ApplianceNiche['kind']>
            label={t('Appliance')}
            value={a.kind}
            options={kinds}
            onChange={(k) =>
              // From the space as it is after a typed size has saved.
              change((s) =>
                withNiche({ ...((s.kind === 'empty' && s.appliance) || a), kind: k })(s),
              )
            }
          />
          <Text style={styles.note}>
            {t(
              "Type every size from the appliance's installation drawing; Mobila has no appliance sizes of its own.",
            )}
          </Text>
          <View style={styles.fields}>
            {(
              [
                ['w', t('Niche width'), 3000],
                ['h', t('Niche height'), 3000],
                ['d', t('Niche depth'), 1200],
              ] as const
            ).map(([key, label, max]) => (
              <NumberEntry
                key={key}
                label={label}
                value={a[key]}
                min={1}
                max={max}
                onSet={(v) => set(withNiche({ ...a, [key]: v }))}
              />
            ))}
          </View>
        </>
      )}
    </>
  );
}

function DrawerHeights(props: {
  space: Extract<Space, { kind: 'drawers' }>;
  model: FurnitureModel;
  change: SpaceChange;
  set: SpaceChange;
}) {
  const styles = useEditorStyles();
  const { space, model, change, set } = props;
  const fronts = model.panels
    .filter((p) => p.nodeId === space.id && p.role === 'drawer-front')
    .sort((a, b) => b.box.y - a.box.y);
  const heights = space.heights ?? Array.from({ length: space.count }, () => fr());
  const setH =
    (i: number, z: SplitSize) =>
    (s: Space): Space =>
      s.kind === 'drawers'
        ? { ...s, heights: (s.heights ?? heights).map((h, j) => (j === i ? z : h)) }
        : s;
  return (
    <>
      <Choice<'equal' | 'custom'>
        label={t('Drawer heights')}
        value={space.heights ? 'custom' : 'equal'}
        options={[
          { value: 'equal', label: t('Equal') },
          { value: 'custom', label: t('Choose') },
        ]}
        onChange={(v) =>
          change((s) => {
            if (s.kind !== 'drawers') return s;
            const { heights: _drop, ...plain } = s;
            void _drop;
            return v === 'equal'
              ? plain
              : { ...plain, heights: Array.from({ length: s.count }, () => fr()) };
          })
        }
      />
      {space.heights &&
        heights.map((z, i) => (
          <View key={i} style={styles.section}>
            <Choice<'fr' | 'mm'>
              label={t('Drawer {n} sizing', { n: i + 1 })}
              value={z.mode}
              options={[
                { value: 'fr', label: t('Share') },
                { value: 'mm', label: t('Fixed') },
              ]}
              onChange={(mode) =>
                change(
                  setH(
                    i,
                    mode === 'mm'
                      ? { mode, value: fronts[i]?.box.h ?? 150 }
                      : { mode: 'fr', value: 1 },
                  ),
                )
              }
            />
            <View style={styles.fields}>
              <NumberEntry
                key={z.mode}
                label={
                  z.mode === 'mm'
                    ? t('Drawer {n} front height in mm', { n: i + 1 })
                    : t('Drawer {n} share', { n: i + 1 })
                }
                value={z.value}
                min={1}
                max={POSITION_MAX}
                share={z.mode === 'fr'}
                hint={fronts[i] ? t('{n} mm', { n: fronts[i].box.h }) : undefined}
                onSet={(value) => set(setH(i, { mode: z.mode, value } as SplitSize))}
              />
            </View>
          </View>
        ))}
    </>
  );
}

/** The size of this part in the split around it; it becomes a fixed size there (flow cost audit P7). */
function SpaceSize(props: {
  edit: Editor;
  model: FurnitureModel;
  space: Space;
  parent: Space | undefined;
  focus?: number;
}) {
  const styles = useEditorStyles();
  const { edit, space, parent } = props;
  if (parent?.kind !== 'split') return null;
  const i = parent.children.findIndex((c) => c.id === space.id);
  const box = props.model.spaces.find((o) => o.nodeId === space.id && o.view !== 'side')?.box;
  const z = parent.sizes[i];
  if (!z) return null;
  const across = parent.axis === 'x';
  return (
    <Section title={t('Size of this space')}>
      <View style={styles.fields}>
        <NumberEntry
          key={space.id}
          label={across ? t('Width of this space') : t('Height of this space')}
          value={box ? (across ? box.w : box.h) : z.mode === 'mm' ? z.value : 0}
          min={1}
          max={POSITION_MAX}
          focus={props.focus}
          onSet={(value) =>
            edit.set((d) =>
              updateSpace(d, parent.id, (s) =>
                s.kind === 'split'
                  ? { ...s, sizes: s.sizes.map((x, j) => (j === i ? { mode: 'mm', value } : x)) }
                  : s,
              ),
            )
          }
        />
      </View>
    </Section>
  );
}

/** "Apply layout…" from the catalog's interior variants (ADR-033): replaces this space's inside, one undo step. */
function Layouts({ space, change }: { space: Space; change: SpaceChange }) {
  const [open, setOpen] = useState(false);
  const styles = useEditorStyles();
  const presets = useMemo(() => layoutPresets(catalogFamilies), []);
  return (
    <>
      <Button
        label={t('Apply a layout from the catalog')}
        on={open}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Text style={styles.note}>
            {t('Replaces what is inside this space; the outer size stays.')}
          </Text>
          {presets.map((p) => {
            const name = `${tr(p.family)}: ${tr(p.name)}`;
            const use = () => {
              change((s) => applyLayout(s, p.space()));
              setOpen(false);
            };
            return (
              <Button
                key={p.id}
                label={name}
                onPress={() =>
                  // A space that holds something is replaced only after asking (ADR-246, ADR-249).
                  holdsSomething(space)
                    ? confirm(
                        t('Replace what is in this space with {name}?', { name }),
                        t('Replace'),
                        use,
                      )
                    : use()
                }
              />
            );
          })}
        </>
      )}
    </>
  );
}
