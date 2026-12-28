import { getLang, LANG_NAME, LANGS, t, tr, type Lang } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { buildModel } from '@furniture-builder/core/build';
import { templates } from '@furniture-builder/core/design';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import { MAX_NAME } from './edit';
import type { Deleted } from './library';
import { themed } from './theme';

function sizeText(design: Design): string {
  const model = buildModel(design);
  const { w, h, d } = model.bounds;
  return model.panels.some((p) => p.role === 'door' || p.role === 'drawer-front')
    ? t('With fronts: {w} × {h} × {d} mm', { w, h, d })
    : `${w} × ${h} × ${d} mm`;
}

/** A native confirm; `run` only on the destructive choice. */
function confirm(message: string, label: string, run: () => void) {
  Alert.alert(message, undefined, [
    { text: t('Cancel'), style: 'cancel' },
    { text: label, style: 'destructive', onPress: run },
  ]);
}

export function Designs(props: {
  saved: Design[];
  deleted: Deleted[];
  /** What the last action has to say: an import's result, or why something was refused. */
  notice: string[];
  onImport: () => void;
  onRename: (design: Design, name: string) => void;
  onDelete: (design: Design) => void;
  onRestore: (item: Deleted) => void;
  onForever: (item: Deleted) => void;
  onLang: (lang: Lang) => void;
  unreadable: number;
  current: string | undefined;
  onOpen: (design: Design) => void;
  onNew: (templateId: string) => void;
}) {
  const { colours, styles } = useTheme();
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-GB');
  const [naming, setNaming] = useState<{ id: string; text: string }>();
  const saveName = (design: Design) => {
    if (naming) props.onRename(design, naming.text);
    setNaming(undefined);
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      {props.unreadable > 0 && (
        <Text accessibilityRole="alert" style={styles.warning}>
          {t(
            '{n|# saved design cannot be opened. It is still on this phone.|# saved designs cannot be opened. They are still on this phone.}',
            { n: props.unreadable },
          )}
        </Text>
      )}
      {props.saved.length > 0 && (
        <Text accessibilityRole="header" style={styles.head}>
          {t('My designs')}
        </Text>
      )}
      {props.saved.map((d) => {
        const current = d.id === props.current;
        const name = tr(d.name);
        return (
          <View key={d.id} style={[styles.card, current && styles.on]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ selected: current }}
              onPress={() => props.onOpen(d)}
              android_ripple={{ color: colours.line }}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <View style={styles.title}>
                <Text style={[styles.name, styles.grow]}>{name}</Text>
                {current && <Text style={styles.open}>{t('Open@@current')}</Text>}
              </View>
              <Text style={styles.note}>{sizeText(d)}</Text>
              <Text style={styles.note}>{t('Updated {date}', { date: date(d.updatedAt) })}</Text>
            </Pressable>
            {naming?.id === d.id ? (
              <View style={styles.actions}>
                <TextInput
                  accessibilityLabel={t('Name of this piece')}
                  autoFocus
                  selectTextOnFocus
                  maxLength={MAX_NAME}
                  returnKeyType="done"
                  value={naming.text}
                  onChangeText={(text) => setNaming({ id: d.id, text })}
                  onSubmitEditing={() => saveName(d)}
                  style={styles.input}
                />
                <Button label={t('Save')} onPress={() => saveName(d)} />
                <Button label={t('Cancel')} onPress={() => setNaming(undefined)} />
              </View>
            ) : (
              <View style={styles.actions}>
                <Button
                  label={t('Rename')}
                  name={t('Rename {name}', { name })}
                  onPress={() => setNaming({ id: d.id, text: name })}
                />
                <Button
                  label={t('Delete')}
                  name={t('Delete {name}', { name })}
                  onPress={() =>
                    confirm(
                      t('Delete “{name}”? It stays in Recently deleted for 30 days.', { name }),
                      t('Delete'),
                      () => props.onDelete(d),
                    )
                  }
                />
              </View>
            )}
          </View>
        );
      })}
      <View style={styles.section}>
        <Button label={t('Import a backup .zip')} onPress={props.onImport} />
        {props.notice.map((line, i) => (
          <Text key={i} accessibilityRole="alert" style={styles.notice}>
            {line}
          </Text>
        ))}
      </View>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Start from')}
      </Text>
      {templates.map((x) => (
        <Pressable
          key={x.id}
          accessibilityRole="button"
          onPress={() => props.onNew(x.id)}
          android_ripple={{ color: colours.line }}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <Text style={styles.name}>{tr(x.name)}</Text>
          <Text style={styles.note}>{tr(x.description)}</Text>
        </Pressable>
      ))}
      {props.deleted.length > 0 && (
        <Text accessibilityRole="header" style={styles.head}>
          {t('Recently deleted on this device ({n})', { n: props.deleted.length })}
        </Text>
      )}
      {props.deleted.map((x) => {
        const name = tr(x.name) || '—';
        return (
          <View key={x.id} style={styles.card}>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.note}>{t('deleted {date}', { date: date(x.deletedAt) })}</Text>
            <View style={styles.actions}>
              <Button
                label={t('Restore')}
                name={t('Restore {name}', { name })}
                onPress={() => props.onRestore(x)}
              />
              <Button
                label={t('Delete forever')}
                name={t('Delete {name} forever', { name })}
                onPress={() =>
                  confirm(
                    t('Delete “{name}” forever? This cannot be undone.', { name }),
                    t('Delete forever'),
                    () => props.onForever(x),
                  )
                }
              />
            </View>
          </View>
        );
      })}
      <Text accessibilityRole="header" style={styles.head}>
        {t('Language')}
      </Text>
      <View style={[styles.section, styles.languages]}>
        {LANGS.map((x) => (
          <Button
            key={x}
            label={LANG_NAME[x]}
            on={x === getLang()}
            onPress={() => props.onLang(x)}
          />
        ))}
      </View>
    </ScrollView>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    warning: { color: colours.error, paddingHorizontal: 16, paddingBottom: 8 },
    head: { fontSize: 15, color: colours.muted, paddingHorizontal: 16, paddingVertical: 8 },
    card: {
      backgroundColor: colours.card,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: colours.card,
      marginHorizontal: 16,
      marginBottom: 10,
      padding: 14,
      overflow: 'hidden',
    },
    on: { borderColor: colours.accent },
    pressed: { opacity: 0.7 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    input: {
      minHeight: 48,
      minWidth: 160,
      flexGrow: 1,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      paddingHorizontal: 10,
      fontSize: 16,
      color: colours.ink,
    },
    section: { paddingHorizontal: 16, paddingBottom: 10, gap: 6 },
    notice: { fontSize: 14, color: colours.ink },
    languages: { flexDirection: 'row' },
    title: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    grow: { flex: 1 },
    name: { fontSize: 18, fontWeight: '600', color: colours.ink },
    open: { fontSize: 13, fontWeight: '700', color: colours.accent },
    note: { fontSize: 14, color: colours.muted, marginTop: 4 },
  }),
}));
