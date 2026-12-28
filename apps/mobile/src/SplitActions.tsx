// A divided space: its direction, parts, their sizes or shares, stagger and removal (ADR-003, ADR-246, ADR-282).
import { holdsSomething, MAX_SPLIT_PARTS, unsplit } from '@furniture-builder/core/design';
import { POSITION_MAX } from '@furniture-builder/core/limits';
import { spaceName } from '@furniture-builder/core/spaceNames';
import { withPartCount, withStagger } from '@furniture-builder/core/splitParts';
import { newSeed } from '@furniture-builder/core/stagger';
import type { FurnitureModel, Space, SplitSize, StaggerRule } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { Text, View } from 'react-native';
import { bindingOf, scopeFor, setBinding } from '@furniture-builder/core/variables';
import { Button } from './Button';
import { updateSpace } from './edit';
import { Section, Stepper, useEditorStyles, type Editor, type SpaceChange } from './editorParts';
import { NumberEntry } from './Entry';
import { commit } from './projectEdit';
import { Choice, confirm } from './projectFields';
import { BindField } from './VariableList';

export function SplitActions(props: {
  edit: Editor;
  model: FurnitureModel;
  space: Extract<Space, { kind: 'split' }>;
  change: SpaceChange;
  set: SpaceChange;
}) {
  const styles = useEditorStyles();
  const { edit, model, space, change, set } = props;
  const n = space.children.length;
  const boxOf = (id: string) => model.spaces.find((o) => o.nodeId === id && o.view !== 'side')?.box;
  const across = space.axis === 'x';
  const count = (delta: 1 | -1) => {
    const k = n + delta;
    const go = () => change((s) => withPartCount(s, k));
    // Fewer parts drop the last ones: asked first when one holds something (ADR-246).
    if (k < n && space.children.slice(k).some(holdsSomething))
      return confirm(t('Remove the last parts and what is in them?'), t('Remove'), go);
    go();
  };
  return (
    <Section title={t('Division')}>
      <Choice<'x' | 'y'>
        label={t('Direction')}
        value={space.axis}
        options={[
          { value: 'x', label: t('Side by side') },
          { value: 'y', label: t('Stacked') },
        ]}
        onChange={(axis) => change((s) => (s.kind === 'split' ? { ...s, axis } : s))}
      />
      <Stepper
        label={t('Parts@@split')}
        value={n}
        min={2}
        max={MAX_SPLIT_PARTS}
        fewer={t('Fewer parts')}
        more={t('More parts')}
        spoken={t('{what}: {n}', { what: t('Parts@@split'), n })}
        onStep={count}
      />
      {space.children.map((c, i) => {
        const target = `split:${c.id}:${i}`;
        const inProject = edit.inProject;
        const bound = inProject && bindingOf(inProject.item, target);
        const z = space.sizes[i]!;
        const box = boxOf(c.id);
        const actual = box ? (across ? box.w : box.h) : undefined;
        const name = spaceName(space, c);
        const put =
          (size: SplitSize) =>
          (s: Space): Space =>
            s.kind === 'split' ? { ...s, sizes: s.sizes.map((x, j) => (j === i ? size : x)) } : s;
        return (
          <View key={c.id} style={styles.section}>
            <Button label={name} onPress={() => edit.select(c.id)} />
            {bound ? (
              <Text style={styles.noun}>{t('{field} follows a variable.', { field: name })}</Text>
            ) : (
              <>
                <Choice<'fr' | 'mm'>
                  label={t('{name} sizing', { name })}
                  value={z.mode}
                  options={[
                    { value: 'fr', label: t('Share') },
                    { value: 'mm', label: t('Fixed') },
                  ]}
                  onChange={(mode) =>
                    change(
                      put(
                        mode === 'mm' ? { mode, value: actual ?? 300 } : { mode: 'fr', value: 1 },
                      ),
                    )
                  }
                />
                <View style={styles.fields}>
                  <NumberEntry
                    key={z.mode}
                    label={
                      z.mode === 'mm'
                        ? across
                          ? t('{name} width in mm', { name })
                          : t('{name} height in mm', { name })
                        : t('{name} share', { name })
                    }
                    value={z.value}
                    min={1}
                    max={POSITION_MAX}
                    share={z.mode === 'fr'}
                    hint={actual === undefined ? undefined : t('{n} mm', { n: actual })}
                    onSet={(value) => set(put({ mode: z.mode, value } as SplitSize))}
                  />
                </View>
              </>
            )}
            {inProject && !inProject.item.set && (
              <BindField
                label={name}
                current={bound?.expr}
                vars={inProject.project.variables ?? []}
                scope={scopeFor(inProject.project, inProject.item)}
                onBind={(expr) =>
                  inProject.change(
                    commit(
                      inProject.project,
                      setBinding(inProject.project, inProject.item.id, target, expr),
                    ),
                  )
                }
              />
            )}
          </View>
        );
      })}
      {!across && <Stagger space={space} change={change} set={set} />}
      <Button
        label={t('Remove dividers')}
        onPress={() => {
          // One space again with the first part's contents (ADR-246); the other parts' contents go, asked first.
          const go = () => edit.run((d) => updateSpace(d, space.id, unsplit));
          if (space.children.slice(1).some(holdsSomething))
            return confirm(
              t('Remove the dividers? Only the first part keeps what is in it.'),
              t('Remove'),
              go,
            );
          go();
        }}
      />
    </Section>
  );
}

/** Staggered rows (ADR-282); the rows are written from the rule when the edit is stored. */
function Stagger(props: {
  space: Extract<Space, { kind: 'split' }>;
  change: SpaceChange;
  set: SpaceChange;
}) {
  const styles = useEditorStyles();
  const { space, change, set } = props;
  const rule = space.stagger;
  const patch = (p: Partial<StaggerRule> | null) => change((s) => withStagger(s, p));
  if (!rule) return <Button label={t('Stagger the rows')} onPress={() => patch({})} />;
  const kept = rule.kept ?? [];
  return (
    <Section title={t('Staggered rows')}>
      <View style={styles.fields}>
        {rule.widths.map((w, i) => (
          <NumberEntry
            key={i}
            label={t('Span width {n}', { n: i + 1 })}
            value={w}
            min={50}
            max={2000}
            onSet={(v) => {
              const widths = rule.widths.map((x, j) => (j === i ? v : x)) as StaggerRule['widths'];
              set((s) => withStagger(s, { widths }));
            }}
          />
        ))}
      </View>
      <Button label={t('Randomize')} onPress={() => patch({ seed: newSeed() })} />
      {space.children.map((c, i) => (
        <Button
          key={c.id}
          label={t('Row {n}: set by hand', { n: i + 1 })}
          toggle
          on={kept.includes(i)}
          onPress={() =>
            patch({
              kept: kept.includes(i)
                ? kept.filter((k) => k !== i)
                : [...kept, i].sort((a, b) => a - b),
            })
          }
        />
      ))}
      <Button label={t('Stop staggering')} onPress={() => patch(null)} />
    </Section>
  );
}
