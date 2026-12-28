// ADR-326: display-only 3D models in a project (ADR-076): the ones kept on this phone (import, add, delete) and the
// ones in the project (size, turn, place, remove). Their boxes come from the shared model (ADR-004).
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { DEFAULT_MOUNT_HEIGHT } from '@furniture-builder/core/design';
import { POSITION_MAX, POSITION_MIN } from '@furniture-builder/core/limits';
import {
  modelSideRange,
  resizeModel,
  type ModelFront,
  type ModelItem,
  type ModelSize,
  type ModelTurn,
} from '@furniture-builder/core/model3d';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { placementBases } from '@furniture-builder/core/projectMove';
import { Button } from './Button';
import { deleteModel, importModel, listModels, type ListedModel } from './modelStore';
import { Choice, confirm, NumberField, useProjectTheme } from './projectFields';
import { addModel, patchModel, removeModel } from './projectMedia';
import type { Change } from './projectEdit';
import { useAnnounce } from './useAnnounce';

export function ProjectModels(props: {
  project: Project;
  model: ProjectModel;
  change: (c: Change) => boolean;
}) {
  const { colours, styles } = useProjectTheme();
  const { project, model, change } = props;
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string>();
  return (
    <>
      <Button label={t('My 3D models')} on={open} onPress={() => setOpen(!open)} />
      {open && (
        <Library
          onAdd={(row) => {
            const c = addModel(project, row);
            if (change(c) && c.added) setSelected(c.added);
          }}
        />
      )}
      {!!model.models.length && (
        <Text accessibilityRole="header" style={styles.head}>
          {t('3D models (display only)')}
        </Text>
      )}
      {model.models.map(({ item, box }) => (
        <View key={item.id} style={[styles.card, item.id === selected && styles.on]}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: item.id === selected }}
            android_ripple={{ color: colours.line }}
            onPress={() => setSelected(item.id === selected ? undefined : item.id)}
          >
            <Text style={styles.name}>{item.name}</Text>
            <Text style={styles.note}>
              {t('{w} × {h} × {d} mm', { w: box.w, h: box.h, d: box.d })}
            </Text>
          </Pressable>
          {item.id === selected && <Fields project={project} item={item} change={change} />}
        </View>
      ))}
    </>
  );
}

function tryDelete(id: string): boolean {
  try {
    return deleteModel(id);
  } catch {
    return false;
  }
}

function Library({ onAdd }: { onAdd: (row: ListedModel) => void }) {
  const { styles } = useProjectTheme();
  const read = () => {
    try {
      return listModels();
    } catch {
      return undefined;
    }
  };
  const [rows, setRows] = useState(read);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; error: boolean }>({ text: '', error: false });
  useAnnounce(note.text, note);
  const add = async () => {
    setBusy(true);
    const r = await importModel();
    setBusy(false);
    if (!r) return;
    setNote(
      r.ok
        ? { text: t('Imported {name}.', { name: r.name }), error: false }
        : { text: r.problem, error: true },
    );
    setRows(read());
  };
  return (
    <View style={styles.card}>
      <Button
        label={busy ? t('Reading the model…') : t('Import a .glb or .gltf file')}
        disabled={busy}
        onPress={() => void add()}
      />
      {!!note.text && (
        <Text accessibilityLiveRegion="polite" style={note.error ? styles.error : styles.note}>
          {note.text}
        </Text>
      )}
      {!rows && (
        <Text accessibilityRole="alert" style={styles.error}>
          {t('The 3D models on this device could not be read.')}
        </Text>
      )}
      {rows?.map((row) => (
        <View key={row.id} style={styles.card}>
          <Text style={styles.name}>{row.name}</Text>
          <Text style={styles.note}>
            {t('{w} × {h} × {d} mm', { w: row.size.w, h: row.size.h, d: row.size.d })}
          </Text>
          <View style={styles.wrap}>
            <Button
              label={t('Add to the project')}
              name={t('Add {name} to the project', { name: row.name })}
              onPress={() => onAdd(row)}
            />
            <Button
              label={t('Delete')}
              name={t('Delete {name}', { name: row.name })}
              onPress={() =>
                confirm(
                  t(
                    "Delete “{name}” from this device's 3D models? It does not go to Recently deleted and cannot be undone.",
                    { name: row.name },
                  ),
                  t('Delete'),
                  () => {
                    const done = tryDelete(row.id);
                    setNote(
                      done
                        ? { text: '', error: false }
                        : {
                            text: t('{name} is used by a project and was not deleted.', {
                              name: row.name,
                            }),
                            error: true,
                          },
                    );
                    setRows(read());
                  },
                )
              }
            />
          </View>
        </View>
      ))}
    </View>
  );
}

function Fields(props: { project: Project; item: ModelItem; change: (c: Change) => boolean }) {
  const { styles } = useProjectTheme();
  const { project, item, change } = props;
  const [keep, setKeep] = useState(true);
  const [natural] = useState<ModelSize | undefined>(() => {
    try {
      return listModels().find((m) => m.id === item.modelId)?.size;
    } catch {
      return undefined;
    }
  });
  const patch = (next: Partial<ModelItem>) => change(patchModel(project, item.id, next));
  const pos = item.position;
  const pl = item.placement;
  const bases = placementBases(project, '');
  const side = (key: keyof ModelSize, v: number) => {
    // Refused outside the range that keeps every side within its limits, never clamped (ADR-259).
    const { min, max } = modelSideRange(item.size, key, keep);
    if (v < min || v > max)
      return change({
        ok: false,
        errors: [t('Enter a number from {min} to {max}.', { min, max })],
      });
    return patch({ size: resizeModel(item.size, key, v, keep) });
  };
  const whole = (v: number, min: number, max: number, set: () => void) =>
    v < min || v > max
      ? change({ ok: false, errors: [t('Enter a number from {min} to {max}.', { min, max })] })
      : set();
  return (
    <>
      {!natural && (
        <Text style={styles.note}>
          {t('This 3D model is not on this device; it is drawn as a box.')}
        </Text>
      )}
      <View style={styles.wrap}>
        <NumberField label={t('Width')} value={item.size.w} onSet={(v) => side('w', v)} />
        <NumberField label={t('Height')} value={item.size.h} onSet={(v) => side('h', v)} />
        <NumberField label={t('Depth')} value={item.size.d} onSet={(v) => side('d', v)} />
      </View>
      <View style={styles.wrap}>
        <Button label={t('Keep proportions')} toggle on={keep} onPress={() => setKeep(!keep)} />
        {natural &&
          (natural.w !== item.size.w || natural.h !== item.size.h || natural.d !== item.size.d) && (
            <Button label={t('Reset size')} onPress={() => patch({ size: { ...natural } })} />
          )}
      </View>
      <Choice
        label={t('Turn')}
        value={String(item.rotationY)}
        onChange={(v) => patch({ rotationY: Number(v) as ModelTurn })}
        options={[0, 90, 180, 270].map((v) => ({ value: String(v), label: `${v}°` }))}
      />
      <Choice<ModelFront>
        label={t('Front faces')}
        value={item.front ?? 'front'}
        onChange={(v) => patch({ front: v === 'front' ? undefined : v })}
        options={[
          { value: 'front', label: t('Front@@side') },
          { value: 'right', label: t('Right') },
          { value: 'back', label: t('Back@@side') },
          { value: 'left', label: t('Left') },
        ]}
      />
      <Choice<'floor' | 'wall' | 'above' | 'free'>
        label={t('Placed')}
        value={pl?.kind ?? 'free'}
        onChange={(k) => {
          if (k === 'free') patch({ placement: undefined });
          else if (k === 'floor') patch({ placement: { kind: 'floor' } });
          else if (k === 'wall')
            patch({
              placement: { kind: 'wall', height: pos.y > 0 ? pos.y : DEFAULT_MOUNT_HEIGHT },
            });
          else if (bases[0])
            patch({ placement: { kind: 'above', baseId: bases[0].id, gap: 0, offsetX: 0 } });
        }}
        options={[
          { value: 'floor', label: t('Floor') },
          { value: 'wall', label: t('Wall') },
          ...(bases.length ? [{ value: 'above' as const, label: t('On a piece') }] : []),
          { value: 'free', label: t('Anywhere') },
        ]}
      />
      {pl?.kind === 'wall' && (
        <NumberField
          label={t('Underside above the floor')}
          value={pl.height}
          onSet={(height) => whole(height, 0, 5000, () => patch({ placement: { ...pl, height } }))}
        />
      )}
      {pl?.kind === 'above' && (
        <>
          <Choice
            label={t('On or above')}
            value={pl.baseId}
            onChange={(baseId) => patch({ placement: { ...pl, baseId } })}
            options={bases.map((b) => ({ value: b.id, label: tr(b.design.name) }))}
          />
          <View style={styles.wrap}>
            <NumberField
              label={t('Gap above it')}
              value={pl.gap}
              onSet={(gap) => whole(gap, 0, 3000, () => patch({ placement: { ...pl, gap } }))}
            />
            <NumberField
              label={t('From its left edge')}
              value={pl.offsetX}
              onSet={(offsetX) =>
                whole(offsetX, -5000, 5000, () => patch({ placement: { ...pl, offsetX } }))
              }
            />
          </View>
        </>
      )}
      <View style={styles.wrap}>
        <NumberField
          label={t('From left')}
          value={pos.x}
          onSet={(x) =>
            whole(x, POSITION_MIN, POSITION_MAX, () => patch({ position: { ...pos, x } }))
          }
        />
        <NumberField
          label={t('From back')}
          value={pos.z}
          onSet={(z) =>
            whole(z, POSITION_MIN, POSITION_MAX, () => patch({ position: { ...pos, z } }))
          }
        />
        {!pl && (
          <NumberField
            label={t('Height above floor')}
            value={pos.y}
            onSet={(y) => whole(y, 0, 5000, () => patch({ position: { ...pos, y } }))}
          />
        )}
      </View>
      <Button
        label={t('Remove from project')}
        onPress={() =>
          confirm(t('Remove “{name}” from this project?', { name: item.name }), t('Remove'), () =>
            change(removeModel(project, item.id)),
          )
        }
      />
    </>
  );
}
