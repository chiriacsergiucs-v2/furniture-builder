import { dateLocale, getLang, LANG_NAME, LANGS, t, tr, type Lang } from '@furniture-builder/i18n';
import { memo, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { buildModel } from '@furniture-builder/core/build';
import type { LocalTemplate } from '@furniture-builder/core/catalog/local';
import { templates } from '@furniture-builder/core/design';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import { badName, MAX_NAME } from './edit';
import type { Deleted, ListedProject } from './library';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

function sizeText(design: Design): string {
  const model = buildModel(design);
  const { w, h, d } = model.bounds;
  return model.panels.some((p) => p.role === 'door' || p.role === 'drawer-front')
    ? t('With fronts: {w} × {h} × {d} mm', { w, h, d })
    : `${w} × ${h} × ${d} mm`;
}

const date = (iso: unknown) =>
  typeof iso === 'string' ? new Date(iso).toLocaleDateString(dateLocale()) : '—';

/** A template's line, with the size it builds where its description leaves the size out (as the web app). */
function templateText(template: (typeof templates)[number]): string {
  if (!template.sizeFromModel) return tr(template.description);
  const { w, h, d } = buildModel(template.create()).bounds;
  return `${w} × ${h} × ${d}, ${tr(template.description)}`;
}

/** A native confirm; `run` only on the destructive choice. */
function confirm(message: string, label: string, run: () => void) {
  Alert.alert(message, undefined, [
    { text: t('Cancel'), style: 'cancel' },
    { text: label, style: 'destructive', onPress: run },
  ]);
}

/** One saved piece. The typed name lives here, so typing redraws only this row. */
const DesignRow = memo(function DesignRow(props: {
  design: Design;
  current: boolean;
  onOpen: (design: Design) => void;
  onRename: (design: Design, name: string) => void;
  onDelete: (design: Design) => void;
  onDuplicate: (design: Design) => void;
}) {
  const { colours, styles } = useTheme();
  const { design: d, current } = props;
  const name = tr(d.name);
  const size = useMemo(() => sizeText(d), [d]);
  // The text in the name field; undefined while the field is closed.
  const [naming, setNaming] = useState<string>();
  const [refused, setRefused] = useState<{ message: string }>();
  useAnnounce(refused?.message ?? '', refused);
  const close = () => {
    setNaming(undefined);
    setRefused(undefined);
  };
  const saveName = () => {
    if (naming === undefined) return;
    if (badName(d, naming)) return setRefused({ message: t('Enter a name') });
    props.onRename(d, naming);
    close();
  };
  return (
    <View style={[styles.card, current && styles.on]}>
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
        <Text style={styles.note}>{size}</Text>
        <Text style={styles.note}>{t('Updated {date}', { date: date(d.updatedAt) })}</Text>
      </Pressable>
      {naming !== undefined ? (
        <View style={styles.actions}>
          <TextInput
            accessibilityLabel={t('Name of this piece')}
            autoFocus
            selectTextOnFocus
            maxLength={MAX_NAME}
            returnKeyType="done"
            submitBehavior="submit"
            value={naming}
            onChangeText={(text) => {
              setNaming(text);
              setRefused(undefined);
            }}
            onSubmitEditing={saveName}
            style={styles.input}
          />
          <Button label={t('Save')} onPress={saveName} />
          <Button label={t('Cancel')} onPress={close} />
          {refused && (
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.refused}>
              {refused.message}
            </Text>
          )}
        </View>
      ) : (
        <View style={styles.actions}>
          <Button
            label={t('Rename')}
            name={t('Rename {name}', { name })}
            onPress={() => setNaming(name)}
          />
          <Button
            label={t('Duplicate')}
            name={t('Duplicate {name}', { name })}
            onPress={() => props.onDuplicate(d)}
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
});

export function Designs(props: {
  saved: Design[];
  deleted: Deleted[];
  /** The backup action that is running. */
  busy: 'import' | 'export' | undefined;
  onImport: () => void;
  /** Imports one design, project or project template .json. */
  onImportFile: () => void;
  onDuplicate: (design: Design) => void;
  onExport: () => void;
  /** Design codes: open one, share the open piece. */
  codes: ReactNode;
  onRename: (design: Design, name: string) => void;
  onDelete: (design: Design) => void;
  onRestore: (item: Deleted) => void;
  onForever: (item: Deleted) => void;
  /** What a web backup brought: its projects, and the piece templates saved there. */
  projects: ListedProject[];
  templates: LocalTemplate[];
  onProject: (project: ListedProject['project']) => void;
  onFromTemplate: (design: Design) => void;
  onLang: (lang: Lang) => void;
  unreadable: number;
  current: string | undefined;
  onOpen: (design: Design) => void;
  onNew: (templateId: string) => void;
}) {
  const { colours, styles } = useTheme();
  // The rows' actions never change, so a row is redrawn only for its own design.
  const latest = useRef(props);
  useLayoutEffect(() => {
    latest.current = props;
  });
  const row = useMemo(
    () => ({
      onOpen: (d: Design) => latest.current.onOpen(d),
      onRename: (d: Design, name: string) => latest.current.onRename(d, name),
      onDelete: (d: Design) => latest.current.onDelete(d),
      onDuplicate: (d: Design) => latest.current.onDuplicate(d),
    }),
    [],
  );
  const starts = useMemo(() => templates.map((x) => ({ ...x, text: templateText(x) })), []);
  // One line per variant of an imported template that carries its design.
  const own = useMemo(
    () =>
      props.templates.flatMap((x) =>
        x.family.variants.flatMap(({ id, name, design }) =>
          design
            ? [
                {
                  key: `${x.id}/${id}`,
                  family: x.family.name,
                  variant: name,
                  design,
                  size: sizeText(design),
                },
              ]
            : [],
        ),
      ),
    [props.templates],
  );
  const unreadable =
    props.unreadable > 0
      ? t(
          '{n|# saved piece cannot be opened. It is still on this phone.|# saved pieces cannot be opened. They are still on this phone.}',
          { n: props.unreadable },
        )
      : '';
  useAnnounce(unreadable);
  return (
    <ScrollView keyboardShouldPersistTaps="handled">
      {!!unreadable && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.warning}>
          {unreadable}
        </Text>
      )}
      {props.saved.length > 0 && (
        <Text accessibilityRole="header" style={styles.head}>
          {t('My pieces')}
        </Text>
      )}
      {props.saved.map((d) => (
        <DesignRow key={d.id} design={d} current={d.id === props.current} {...row} />
      ))}
      {props.projects.length > 0 && (
        <Text accessibilityRole="header" style={styles.head}>
          {t('Projects')}
        </Text>
      )}
      {props.projects.map((x) => (
        <Pressable
          key={x.key}
          accessibilityRole={x.project ? 'button' : undefined}
          disabled={!x.project}
          onPress={() => props.onProject(x.project)}
          android_ripple={{ color: colours.line }}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <Text style={styles.name}>{tr(x.name)}</Text>
          {x.project ? (
            x.project.items.map((i) => (
              <Text key={i.id} style={styles.note}>
                {t('{what}: {n}', { what: tr(i.design.name), n: i.quantity })}
              </Text>
            ))
          ) : (
            <Text style={styles.note}>
              {t('This project cannot be opened. It is still on this phone.')}
            </Text>
          )}
        </Pressable>
      ))}
      <View style={styles.section}>
        <Button
          label={props.busy === 'import' ? t('Importing…') : t('Import a backup .zip')}
          disabled={!!props.busy}
          onPress={props.onImport}
        />
        <Button
          label={props.busy === 'export' ? t('Saving…') : t('Save a backup .zip')}
          disabled={!!props.busy}
          onPress={props.onExport}
        />
        <Button label={t('Import a file')} disabled={!!props.busy} onPress={props.onImportFile} />
      </View>
      {props.codes}
      <Text accessibilityRole="header" style={styles.head}>
        {t('Start from')}
      </Text>
      {starts.map((x) => (
        <Pressable
          key={x.id}
          accessibilityRole="button"
          onPress={() => props.onNew(x.id)}
          android_ripple={{ color: colours.line }}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <Text style={styles.name}>{tr(x.name)}</Text>
          <Text style={styles.note}>{x.text}</Text>
        </Pressable>
      ))}
      {own.map((x) => (
        <Pressable
          key={x.key}
          accessibilityRole="button"
          onPress={() => props.onFromTemplate(x.design)}
          android_ripple={{ color: colours.line }}
          style={({ pressed }) => [styles.card, pressed && styles.pressed]}
        >
          <Text style={styles.name}>{tr(x.family)}</Text>
          <Text style={styles.note}>{`${tr(x.variant)}, ${x.size}`}</Text>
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
                name={t('Delete forever: {name}', { name })}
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
    refused: { width: '100%', fontSize: 14, color: colours.error },
    languages: { flexDirection: 'row' },
    title: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    grow: { flex: 1 },
    name: { fontSize: 18, fontWeight: '600', color: colours.ink },
    open: { fontSize: 13, fontWeight: '700', color: colours.accent },
    note: { fontSize: 14, color: colours.muted, marginTop: 4 },
  }),
}));
