// ADR-326: the first native screens (read only). Sizes and parts come from the shared model, never from this code.
import { t } from '@furniture-builder/i18n';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { templates } from '../../../src/core/design';
import { CutList } from './CutList';
import { Designs } from './Designs';
import { Drawing } from './Drawing';
import { colours } from './theme';

const TABS = ['designs', 'drawing', 'cutlist'] as const;
type Tab = (typeof TABS)[number];

// Set only in the screenshot build of CI: the app then shows each screen in turn.
const TOUR_MS = Number(process.env.EXPO_PUBLIC_TOUR_MS ?? 0);

export function App() {
  const [tab, setTab] = useState<Tab>('designs');
  const [templateId, setTemplateId] = useState('sideboard');
  const design = useMemo(
    () => (templates.find((x) => x.id === templateId) ?? templates[0]!).create(),
    [templateId],
  );

  useEffect(() => {
    if (!TOUR_MS) return;
    // The screens repeat, so a slow launch cannot make CI miss one.
    let i = 0;
    const timer = setInterval(() => setTab(TABS[++i % TABS.length]!), TOUR_MS);
    return () => clearInterval(timer);
  }, []);

  const names: Record<Tab, string> = {
    designs: t('Designs'),
    drawing: t('Drawing'),
    cutlist: t('Cut list'),
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.page}>
        <Text style={styles.title}>{tab === 'designs' ? names.designs : design.name}</Text>
        <View style={styles.body}>
          {tab === 'designs' && (
            <Designs
              selected={templateId}
              onOpen={(id) => {
                setTemplateId(id);
                setTab('drawing');
              }}
            />
          )}
          {tab === 'drawing' && <Drawing design={design} />}
          {tab === 'cutlist' && <CutList design={design} />}
        </View>
        <View style={styles.tabs}>
          {TABS.map((x) => (
            <Pressable
              key={x}
              accessibilityRole="tab"
              accessibilityState={{ selected: x === tab }}
              onPress={() => setTab(x)}
              style={styles.tab}
            >
              <Text style={[styles.tabText, x === tab && styles.tabOn]}>{names[x]}</Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colours.page },
  title: { fontSize: 28, fontWeight: '700', color: colours.ink, padding: 16 },
  body: { flex: 1 },
  tabs: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colours.line,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 56 },
  tabText: { fontSize: 15, color: colours.muted },
  tabOn: { color: colours.accent, fontWeight: '700' },
});
