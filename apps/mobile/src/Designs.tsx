import { getLang, t, tr } from '@furniture-builder/i18n';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { buildModel } from '../../../src/core/build';
import { templates } from '../../../src/core/design';
import type { Design } from '../../../src/core/types';
import { themed } from './theme';

function sizeText(design: Design): string {
  const model = buildModel(design);
  const { w, h, d } = model.bounds;
  return model.panels.some((p) => p.role === 'door' || p.role === 'drawer-front')
    ? t('With fronts: {w} × {h} × {d} mm', { w, h, d })
    : `${w} × ${h} × ${d} mm`;
}

export function Designs(props: {
  saved: Design[];
  unreadable: number;
  current: string | undefined;
  onOpen: (design: Design) => void;
  onNew: (templateId: string) => void;
}) {
  const { colours, styles } = useTheme();
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString(getLang() === 'ru' ? 'ru-RU' : 'en-GB');
  return (
    <ScrollView>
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
        return (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityState={{ selected: current }}
            onPress={() => props.onOpen(d)}
            android_ripple={{ color: colours.line }}
            style={({ pressed }) => [styles.card, current && styles.on, pressed && styles.pressed]}
          >
            <View style={styles.title}>
              <Text style={[styles.name, styles.grow]}>{tr(d.name)}</Text>
              {current && <Text style={styles.open}>{t('Open@@current')}</Text>}
            </View>
            <Text style={styles.note}>{sizeText(d)}</Text>
            <Text style={styles.note}>{t('Updated {date}', { date: date(d.updatedAt) })}</Text>
          </Pressable>
        );
      })}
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
    title: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    grow: { flex: 1 },
    name: { fontSize: 18, fontWeight: '600', color: colours.ink },
    open: { fontSize: 13, fontWeight: '700', color: colours.accent },
    note: { fontSize: 14, color: colours.muted, marginTop: 4 },
  }),
}));
