// Save the open piece as a template (ADR-107), and edit a template on this phone (ADR-034).
import { useState } from 'react';
import { View } from 'react-native';
import {
  functionLabel,
  FUNCTIONS,
  ROOM_LABEL,
  ROOMS,
  type FunctionGroup,
  type Room,
} from '@furniture-builder/core/catalog';
import {
  MAX_VARIANTS,
  templateProblemTexts,
  validateLocalTemplate,
  type LocalTemplate,
  type ViewFamily,
} from '@furniture-builder/core/catalog/local';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { Button } from './Button';
import {
  commaList,
  designVariant,
  duplicateVariant,
  lineList,
  moveVariant,
  newTemplate,
  patchVariant,
  removeVariant,
  type TemplateMeta,
} from './catalogData';
import { Choices, Head, Note, TextField, useForm } from './wizardForm';

const typeOptions = () => FUNCTIONS.map((x) => ({ value: x, label: functionLabel(x) }));

export function SaveTemplateForm({
  design,
  from,
  onSave,
  onCancel,
}: {
  design: Design;
  /** The catalog family the piece came from, for the starting room and type. */
  from: ViewFamily | undefined;
  /** False: the phone did not take it. */
  onSave: (template: LocalTemplate) => boolean;
  onCancel: () => void;
}) {
  const [meta, setMeta] = useState<TemplateMeta>({
    name: design.name,
    room: from?.rooms[0] ?? 'other',
    function: from?.function ?? 'storage',
  });
  const [error, setError] = useState('');
  return (
    <>
      <Head>{t('Save this piece as a template')}</Head>
      <Note>{t('A new template on this phone. It is part of this phone’s backup.')}</Note>
      <TextField
        label={t('Name')}
        value={meta.name}
        onChange={(name) => setMeta({ ...meta, name })}
      />
      <Choices<Room>
        label={t('Room')}
        value={meta.room}
        options={ROOMS.map((x) => ({ value: x, label: tr(ROOM_LABEL[x]) }))}
        onChange={(room) => setMeta({ ...meta, room })}
      />
      <Choices<FunctionGroup>
        label={t('Type')}
        value={meta.function}
        options={typeOptions()}
        onChange={(fn) => setMeta({ ...meta, function: fn })}
      />
      {!!error && <Note tone="error">{error}</Note>}
      <Button
        label={t('Save template')}
        onPress={() => {
          const made = newTemplate(design, meta);
          if ('error' in made) setError(made.error);
          else if (!onSave(made.template))
            setError(t('The template could not be saved on this phone.'));
        }}
      />
      <Button label={t('Cancel')} onPress={onCancel} />
    </>
  );
}

export function TemplateEditor({
  draft,
  design,
  onChange,
  onSave,
  onCancel,
  onEditDesign,
}: {
  draft: LocalTemplate;
  /** The open piece, which can become a variant's design. */
  design: Design;
  onChange: (next: LocalTemplate) => void;
  onSave: () => boolean;
  onCancel: () => void;
  onEditDesign: (variantId: string) => void;
}) {
  const { styles } = useForm();
  const f = draft.family;
  const setF = (patch: Partial<typeof f>) => onChange({ ...draft, family: { ...f, ...patch } });
  // The list fields keep the typed text; the template gets the parsed list.
  const [aliases, setAliases] = useState(() => f.aliases.join(', '));
  const [configs, setConfigs] = useState(() => f.configurations.join('\n'));
  const [failed, setFailed] = useState(false);
  const errors = templateProblemTexts(
    validateLocalTemplate({ ...draft, updatedAt: new Date().toISOString() }),
  );
  const fits = design.product.kind === f.root;
  return (
    <>
      <Head>{t('Edit template')}</Head>
      <Note>{t('Saved on this device only; the built-in template never changes.')}</Note>
      <TextField label={t('Name')} value={f.name} onChange={(name) => setF({ name })} />
      <TextField
        label={t('Other names (comma-separated)')}
        value={aliases}
        onChange={(x) => {
          setAliases(x);
          setF({ aliases: commaList(x) });
        }}
      />
      <Choices<FunctionGroup>
        label={t('Type')}
        value={f.function}
        options={typeOptions()}
        onChange={(fn) => setF({ function: fn })}
      />
      <Note>{t('Rooms (the first ticked is the main one)')}</Note>
      <View style={styles.row}>
        {ROOMS.map((r) => {
          const on = f.rooms.includes(r);
          return (
            <Button
              key={r}
              label={tr(ROOM_LABEL[r])}
              toggle
              on={on}
              onPress={() => setF({ rooms: on ? f.rooms.filter((x) => x !== r) : [...f.rooms, r] })}
            />
          );
        })}
      </View>
      <TextField
        label={t('Default structure')}
        value={f.structure}
        multiline
        onChange={(structure) => setF({ structure })}
      />
      <TextField
        label={t('What can be changed (one per line)')}
        value={configs}
        multiline
        onChange={(x) => {
          setConfigs(x);
          setF({ configurations: lineList(x) });
        }}
      />
      <Head>{t('Variants (1–12; the first is the default)')}</Head>
      {!fits && (
        <Note>
          {t('The open piece is built another way, so it cannot be a design of this template.')}
        </Note>
      )}
      {f.variants.map((v, i) => {
        const n = i + 1;
        const named = (label: string) => `${label}: ${t('Variant {n}', { n })}`;
        return (
          <View key={v.id} style={styles.card}>
            <TextField
              label={t('Variant {n} name', { n })}
              value={v.name}
              onChange={(name) => onChange(patchVariant(draft, i, { name }))}
            />
            <TextField
              label={t('Variant {n} summary', { n })}
              value={v.summary}
              onChange={(summary) => onChange(patchVariant(draft, i, { summary }))}
            />
            <Button
              label={t('Highlight variant {n}', { n })}
              toggle
              on={!!v.highlight}
              onPress={() =>
                onChange(patchVariant(draft, i, { highlight: v.highlight ? undefined : true }))
              }
            />
            <View style={styles.row}>
              <Button
                label="↑"
                name={named(t('Move up'))}
                disabled={i === 0}
                onPress={() => onChange(moveVariant(draft, i, -1))}
              />
              <Button
                label="↓"
                name={named(t('Move down'))}
                disabled={i === f.variants.length - 1}
                onPress={() => onChange(moveVariant(draft, i, 1))}
              />
              <Button
                label={t('Edit design')}
                name={named(t('Edit design'))}
                disabled={!v.design}
                onPress={() => onEditDesign(v.id)}
              />
              <Button
                label={t('Use the open piece')}
                name={named(t('Use the open piece'))}
                disabled={!fits || !v.design}
                onPress={() => onChange(designVariant(draft, i, design))}
              />
              <Button
                label={t('Duplicate')}
                name={named(t('Duplicate'))}
                disabled={f.variants.length >= MAX_VARIANTS || !v.design}
                onPress={() => onChange(duplicateVariant(draft, i))}
              />
              <Button
                label={t('Remove variant')}
                name={named(t('Remove variant'))}
                disabled={f.variants.length <= 1}
                onPress={() => onChange(removeVariant(draft, i))}
              />
            </View>
          </View>
        );
      })}
      {errors.length > 0 && <Note tone="error">{errors.join(' ')}</Note>}
      {failed && <Note tone="error">{t('The template could not be saved on this phone.')}</Note>}
      <Button
        label={t('Save template')}
        disabled={errors.length > 0}
        onPress={() => setFailed(!onSave())}
      />
      <Button label={t('Cancel')} onPress={onCancel} />
    </>
  );
}
