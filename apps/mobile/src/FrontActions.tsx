// Doors, sliding doors, a flap and the handles of a space (ADR-005, ADR-037, ADR-256), as the web editor offers them.
import {
  DEFAULT_SLIDING_OVERLAP,
  DEFAULT_SLIDING_TRACK,
  defaultHandlePosition,
} from '@furniture-builder/core/cabinet';
import { insideDoors, parentOf } from '@furniture-builder/core/design';
import { HANDLE_DEPTH_MAX } from '@furniture-builder/core/limits';
import { BAR_SPACINGS } from '@furniture-builder/core/project';
import {
  frontKind,
  frontOfKind,
  frontOnEachSection,
  frontOverWhole,
  sectionsForFronts,
  type FrontKind,
} from '@furniture-builder/core/sectionFronts';
import type { Front, Handle, Space } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { Text, View } from 'react-native';
import { Button } from './Button';
import { Section, useEditorStyles, type SpaceChange } from './editorParts';
import { NumberEntry } from './Entry';
import { Choice, SaveField } from './projectFields';

export function FrontActions(props: {
  space: Space;
  root: Space;
  change: SpaceChange;
  set: SpaceChange;
  select: (id: string) => void;
  /** The run's handle reaching this project piece: shown read-only (ADR-203). */
  runHandle?: Handle;
}) {
  const styles = useEditorStyles();
  const { space, root, change, set } = props;
  const f = space.front;
  const put =
    (front: Front | null) =>
    (s: Space): Space => ({ ...s, front });
  // Doors and handles go on the outside only: a space inside other doors gets none (N109).
  const behindDoors = insideDoors(root, space.id);
  let holder = behindDoors ? parentOf(root, space.id) : undefined;
  while (holder && !holder.front) holder = parentOf(root, holder.id);
  const sections = sectionsForFronts(space);
  const each = !f && sections.length > 0 && sections.every((c) => !!c.front);
  if (behindDoors && !f && !space.handle)
    return (
      <Section title={t('Doors and handles')}>
        <Text style={styles.note}>
          {t(
            'This space is inside the doors of the space around it. Doors and handles go on the outside only.',
          )}
        </Text>
        {/* One tap to the space that holds the doors (mobile review F2). */}
        {holder && (
          <Button label={t('Edit the doors around it')} onPress={() => props.select(holder.id)} />
        )}
      </Section>
    );
  const pick = (k: FrontKind) => {
    const front = frontOfKind(f, k);
    // A divided space gets one front across it at once; the other choice is offered below (ADR-314).
    change(front && sections.length ? (s) => frontOverWhole(s, front) : put(front));
  };
  return (
    <Section title={t('Doors and handles')}>
      {behindDoors && (
        <Text style={styles.note}>
          {t('This space is inside other doors. Set its front and handles to None.')}
        </Text>
      )}
      {each && (
        <Text style={styles.note}>
          {t('Each section has its own front: select a section to change it.')}
        </Text>
      )}
      <Choice<FrontKind>
        label={t('Front')}
        value={frontKind(f)}
        options={[
          { value: 'none', label: t('None') },
          { value: 'doors1', label: t('Door') },
          { value: 'doors2', label: t('Pair') },
          { value: 'sliding', label: t('Sliding') },
          { value: 'flap', label: t('Flap') },
        ]}
        onChange={pick}
      />
      {f && sections.length > 0 && (
        <Button
          label={t('Put one on each section')}
          onPress={() => change((s) => frontOnEachSection(s, f))}
        />
      )}
      {f?.kind === 'doors' && f.count === 1 && (
        <Choice<'left' | 'right'>
          label={t('Hinges on')}
          value={f.hinge ?? 'left'}
          options={[
            { value: 'left', label: t('Left') },
            { value: 'right', label: t('Right') },
          ]}
          onChange={(hinge) => change(put({ ...f, hinge }))}
        />
      )}
      {f?.kind === 'sliding' && (
        <>
          <Text style={styles.note}>
            {t(
              "Doors run in two planes in front of the carcass. Check track, rollers and door sizes with the sliding system's datasheet.",
            )}
          </Text>
          <View style={styles.fields}>
            <NumberEntry
              label={t('Overlap')}
              value={f.overlap ?? DEFAULT_SLIDING_OVERLAP}
              min={0}
              max={200}
              onSet={(overlap) => set(put({ ...f, overlap }))}
            />
            <NumberEntry
              label={t('Track depth')}
              value={f.track ?? DEFAULT_SLIDING_TRACK}
              min={20}
              max={300}
              onSet={(track) => set(put({ ...f, track }))}
            />
          </View>
        </>
      )}
      {f?.kind === 'flap' && (
        <>
          <Choice<'up' | 'down'>
            label={t('Opens')}
            value={f.direction}
            options={[
              { value: 'up', label: t('Lifts up') },
              { value: 'down', label: t('Drops down') },
            ]}
            onChange={(direction) => change(put({ ...f, direction }))}
          />
          <Text style={styles.note}>
            {t('Choose it by front weight and height; a check stays until it is named.')}
          </Text>
          <SaveField
            key={space.id}
            label={t('Fitting you chose')}
            value={f.fitting ?? ''}
            placeholder={t('Maker and type, from its datasheet')}
            problem={t('The name is too long.')}
            onSave={(v) => {
              if (v.length > 200) return false;
              change(
                put(v ? { ...f, fitting: v } : { kind: 'flap', count: 1, direction: f.direction }),
              );
              return true;
            }}
          />
        </>
      )}
      {props.runHandle && (space.front || (space.kind === 'drawers' && !behindDoors)) ? (
        <Text style={styles.note}>
          {`${t('Set by Handles for this run')}: ${
            props.runHandle.kind === 'bar'
              ? `${t('Bar')}, ${t('Hole centres')} ${t('{n} mm', { n: props.runHandle.holeSpacing ?? 128 })}`
              : props.runHandle.kind === 'knob'
                ? t('Knob')
                : t('Push to open')
          }`}
        </Text>
      ) : (
        <Handles space={space} behindDoors={behindDoors} change={change} />
      )}
    </Section>
  );
}

function Handles(props: { space: Space; behindDoors: boolean; change: SpaceChange }) {
  const styles = useEditorStyles();
  const { space, behindDoors, change } = props;
  const sections = sectionsForFronts(space);
  // Each section has its own front: their handles are set here for all of them, read from the first (audit P8).
  const each =
    !space.front && sections.length > 0 && sections.every((c) => !!c.front) ? sections[0]! : null;
  const shown = each ?? space;
  if (!each && !space.front && !space.handle && !(space.kind === 'drawers' && !behindDoors))
    return <Text style={styles.note}>{t('Handles appear once there are doors or drawers.')}</Text>;
  const h = shown.handle;
  const setH = (patch: Partial<Handle> | null) => {
    const handle = patch === null ? null : ({ kind: 'bar', ...(h ?? {}), ...patch } as Handle);
    change((s) =>
      !each
        ? { ...s, handle }
        : s.kind === 'split'
          ? {
              ...s,
              children: s.children.map((c) =>
                c.kind !== 'drawers' && c.front ? { ...c, handle } : c,
              ),
            }
          : s,
    );
  };
  const spacing = h?.holeSpacing ?? 128;
  return (
    <>
      <Choice<'none' | Handle['kind']>
        label={shown.front ? t('Handles on the doors') : t('Handles on the drawers')}
        value={h?.kind ?? 'none'}
        options={[
          { value: 'none', label: t('None') },
          { value: 'bar', label: t('Bar') },
          { value: 'knob', label: t('Knob') },
          { value: 'push', label: t('Push to open') },
        ]}
        onChange={(v) => setH(v === 'none' ? null : { kind: v })}
      />
      {h && h.kind !== 'push' && (
        <>
          {h.kind === 'bar' && (
            <Choice<string>
              label={t('Hole centres')}
              value={String(spacing)}
              // The value the model uses is always an option, also when it is not in the list (ADR-256).
              options={[...BAR_SPACINGS, ...(BAR_SPACINGS.includes(spacing) ? [] : [spacing])].map(
                (v) => ({ value: String(v), label: t('{n} mm', { n: v }) }),
              )}
              onChange={(v) => setH({ holeSpacing: Number(v) })}
            />
          )}
          <SaveField
            key={`depth:${h.depth ?? ''}`}
            label={t('Handle depth')}
            value={h.depth === undefined ? '' : String(h.depth)}
            numeric
            problem={t('Whole number from {min} to {max}.', { min: 1, max: HANDLE_DEPTH_MAX })}
            onSave={(v) => {
              const n = Number(v);
              if (v && !(Number.isInteger(n) && n >= 1 && n <= HANDLE_DEPTH_MAX)) return false;
              setH({ depth: v ? n : undefined });
              return true;
            }}
          />
          <Choice<'top' | 'centre' | 'bottom'>
            label={t('Position')}
            value={h.position ?? defaultHandlePosition(shown.front)}
            options={[
              { value: 'top', label: t('Near the top') },
              { value: 'centre', label: t('Middle') },
              { value: 'bottom', label: t('Near the bottom') },
            ]}
            onChange={(position) => setH({ position })}
          />
        </>
      )}
    </>
  );
}
