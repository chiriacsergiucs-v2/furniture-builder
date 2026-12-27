// ADR-326: the first native screens (read only). Sizes and parts come from the shared model, never from this code.
import { t, tr } from '@furniture-builder/i18n';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { templates } from '../../../src/core/design';
import { buildModel } from '../../../src/core/build';
import type { Design } from '../../../src/core/types';
import { CutList } from './CutList';
import { Designs } from './Designs';
import { Drawing } from './Drawing';
import type { Edit } from './edit';
import { copyOf, loadDesigns, saveDesign } from './library';
import { colours } from './theme';

const TABS = ['designs', 'drawing', 'cutlist'] as const;
type Tab = (typeof TABS)[number];

// Set only in the screenshot build of CI: the app then shows each screen in turn.
const TOUR_MS = Number(process.env.EXPO_PUBLIC_TOUR_MS ?? 0);

const fromTemplate = (id: string): Design =>
  (templates.find((x) => x.id === id) ?? templates[0]!).create();

/** The saved designs. The screenshot build saves one first, so a restart in CI shows that it stayed. */
function startLibrary() {
  if (TOUR_MS && !loadDesigns().designs.length) saveDesign(copyOf(fromTemplate('sideboard')));
  return loadDesigns();
}

export function App() {
  const [tab, setTab] = useState<Tab>('designs');
  const [library, setLibrary] = useState(startLibrary);
  // The open design and the states before it, newest last (undo).
  const [open, setOpen] = useState<{ design: Design; past: Design[] }>(() => ({
    design: library.designs[0] ?? fromTemplate('sideboard'),
    past: [],
  }));
  const [selected, setSelected] = useState<string | undefined>(() =>
    TOUR_MS
      ? buildModel(open.design).spaces.find((s) => s.leaf && s.kind === 'drawers')?.nodeId
      : undefined,
  );
  const [inside, setInside] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const design = open.design;

  const show = (next: Design, past: Design[]) => {
    setOpen({ design: next, past });
    setErrors([]);
  };
  const store = (next: Design, past: Design[]) => {
    saveDesign(next);
    setLibrary(loadDesigns());
    show(next, past);
  };
  const apply = (edit: Edit) => {
    if (!edit.ok) return setErrors(edit.errors);
    store({ ...edit.design, updatedAt: new Date().toISOString() }, [...open.past, design]);
  };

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
        <Text style={styles.title}>{tab === 'designs' ? names.designs : tr(design.name)}</Text>
        <KeyboardAvoidingView
          style={styles.body}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {tab === 'designs' && (
            <Designs
              saved={library.designs}
              unreadable={library.unreadable}
              current={design.id}
              onOpen={(next) => {
                show(next, []);
                setSelected(undefined);
                setTab('drawing');
              }}
              onNew={(id) => {
                store(copyOf(fromTemplate(id)), []);
                setSelected(undefined);
                setTab('drawing');
              }}
            />
          )}
          {tab === 'drawing' && (
            <Drawing
              design={design}
              selected={selected}
              inside={inside}
              errors={errors}
              canUndo={open.past.length > 0}
              onSelect={setSelected}
              onInside={() => setInside(!inside)}
              onUndo={() => store(open.past.at(-1)!, open.past.slice(0, -1))}
              apply={apply}
            />
          )}
          {tab === 'cutlist' && <CutList design={design} />}
        </KeyboardAvoidingView>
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
