// One catalog family: what it is, then each of its items with picture, size, checks and the button that adds it.
import { useState } from 'react';
import { Alert, View } from 'react-native';
import {
  CAPABILITY_WAITS,
  catalogFamilies,
  insertVariant,
  missingCapabilities,
  ROOM_LABEL,
  type CatalogVariant,
} from '@furniture-builder/core/catalog';
import type { ViewFamily } from '@furniture-builder/core/catalog/local';
import { withClosedPattern, type ClosedPattern } from '@furniture-builder/core/infill';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { Button } from './Button';
import { variantFacts } from './catalogData';
import { Choices, Head, Note, Picture, useForm } from './wizardForm';

/** A native confirm; `run` only on the destructive choice. */
export function confirm(message: string, label: string, run: () => void) {
  Alert.alert(message, undefined, [
    { text: t('Cancel'), style: 'cancel' },
    { text: label, style: 'destructive', onPress: run },
  ]);
}

/** The project the items can also be added to. */
export interface OpenProject {
  name: string;
  add: (d: Design) => void;
}

/** One item. One with closed panels asks which side they face before it is added (ADR-294). */
export function Item({
  f,
  v,
  onTake,
  project,
  onSafety,
}: {
  f: ViewFamily;
  v: CatalogVariant;
  /** Absent: only the open project takes the item. */
  onTake?: (d: Design) => void;
  project: OpenProject | undefined;
  onSafety: () => void;
}) {
  const { styles } = useForm();
  const [asking, setAsking] = useState<{ design: Design; to: (d: Design) => void }>();
  const facts = variantFacts(f, v);
  const name = tr(v.name);
  const missing = missingCapabilities(v);
  const safetyOnly = !!v.create && missing.length === 1 && missing[0] === 'safety:user-confirmed';
  const why = missing.map((x) => (CAPABILITY_WAITS[x] ? tr(CAPABILITY_WAITS[x]) : x)).join('; ');
  const size = facts
    ? `${facts.size}${
        facts.errors
          ? ` · ${t('{n} problems', { n: facts.errors })}`
          : facts.warnings
            ? ` · ${t('{n} to check', { n: facts.warnings })}`
            : ''
      }`
    : '';
  const take = (to: (d: Design) => void) => {
    const design = insertVariant(f, v);
    if (!design) return;
    if (v.closedPanels) setAsking({ design, to });
    else to(design);
  };
  return (
    <View style={styles.card}>
      {facts && <Picture svg={facts.svg} height={140} label={t('{name}, 3D view', { name })} />}
      <Head>{name}</Head>
      {v.highlight && <Note>{t('Highlight')}</Note>}
      {v.kit && <Note>{t('Ready-made: only the size and boards change')}</Note>}
      {!!v.summary && <Note>{tr(v.summary)}</Note>}
      {!!size && <Note>{size}</Note>}
      {!!v.hardware && <Note>{t('You choose: {hardware}', { hardware: tr(v.hardware) })}</Note>}
      {facts ? (
        asking ? (
          <>
            <Choices<ClosedPattern>
              label={t(
                'Which side do the closed panels of “{name}” face? Each cell can be changed later.',
                {
                  name: tr(f.name),
                },
              )}
              value={undefined}
              options={[
                { value: 'alternate', label: t('Alternate front and rear') },
                { value: 'front', label: t('All front') },
                { value: 'rear', label: t('All rear') },
                { value: 'both', label: t('Both faces') },
              ]}
              onChange={(p) => {
                setAsking(undefined);
                const { design, to } = asking;
                to({ ...design, product: withClosedPattern(design.product, p) });
              }}
            />
            <Button label={t('Cancel')} onPress={() => setAsking(undefined)} />
          </>
        ) : (
          <>
            {onTake && (
              <Button
                label={v.kit ? t('Add kit') : t('Add')}
                name={
                  v.kit
                    ? t('Add kit {name}', { name: `${name} ${size}` })
                    : t('Add {name}', { name: `${name} ${size}` })
                }
                onPress={() => take(onTake)}
              />
            )}
            {project && (
              <Button
                label={t('Add to “{name}”', { name: project.name })}
                name={t('Add {name} to the open project', { name: `${name} ${size}` })}
                onPress={() => take(project.add)}
              />
            )}
          </>
        )
      ) : safetyOnly ? (
        <>
          <Note>{t('Safety-regulated: you check it against the standards yourself')}</Note>
          <Button
            label={t('I check it myself')}
            name={`${t('I check it myself')}: ${name}`}
            onPress={onSafety}
          />
        </>
      ) : (
        <Note>{t('Not available yet: {why}', { why: why || t('no design') })}</Note>
      )}
    </View>
  );
}

export function FamilyView({
  f,
  onlyHighlights,
  onTake,
  project,
  onSafety,
  onEdit,
  onKeepMine,
  onRemove,
}: {
  f: ViewFamily;
  onlyHighlights: boolean;
  onTake: (d: Design) => void;
  project: OpenProject | undefined;
  onSafety: () => void;
  onEdit: () => void;
  onKeepMine: (shippedVersion: number) => void;
  /** Removes the phone's own template, or its edits of a built-in one. */
  onRemove: () => void;
}) {
  const { styles } = useForm();
  const shipped = catalogFamilies.find((x) => x.id === f.id);
  const restore = () =>
    confirm(
      t('Restore the built-in version of “{name}”? Your edits to it on this device are removed.', {
        name: tr(f.name),
      }),
      t('Use built-in version'),
      onRemove,
    );
  return (
    <>
      <Head>{tr(f.name)}</Head>
      <Note>{f.nameRo}</Note>
      {!!f.localId && <Note>{f.own ? t('Your template') : t('Edited on this device')}</Note>}
      <Note>{tr(f.structure)}</Note>
      {f.configurations.map((x) => (
        <Note key={x}>{tr(x)}</Note>
      ))}
      <Note>{f.rooms.map((r) => tr(ROOM_LABEL[r])).join(' · ')}</Note>
      {f.aliases.length > 0 && <Note>{f.aliases.map((x) => tr(x)).join(', ')}</Note>}
      {f.shippedUpdated && shipped && (
        <View style={styles.card}>
          <Note tone="warning">
            {t('The built-in template has been updated since you edited it.')}
          </Note>
          <Button label={t('Keep mine')} onPress={() => onKeepMine(shipped.catalogVersion)} />
          <Button label={t('Use built-in version')} onPress={restore} />
        </View>
      )}
      <Button label={t('Edit template')} onPress={onEdit} />
      {!!f.localId &&
        (f.own ? (
          <Button
            label={t('Delete template')}
            onPress={() =>
              confirm(
                t('Delete the template “{name}” from this phone? This cannot be undone.', {
                  name: tr(f.name),
                }),
                t('Delete'),
                onRemove,
              )
            }
          />
        ) : (
          <Button label={t('Restore the built-in version')} onPress={restore} />
        ))}
      {f.variants
        .filter((v) => !onlyHighlights || v.highlight)
        .map((v) => (
          <Item key={v.id} f={f} v={v} onTake={onTake} project={project} onSafety={onSafety} />
        ))}
    </>
  );
}
