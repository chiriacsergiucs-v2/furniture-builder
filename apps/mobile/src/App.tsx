// ADR-326: the native app's screens. Sizes and parts come from the shared model, never from this code.
import { loadDictionary, setLang, t, tr, type Lang } from '@furniture-builder/i18n';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { templates } from '@furniture-builder/core/design';
import type { Design } from '@furniture-builder/core/types';
import { CutList } from './CutList';
import { Designs } from './Designs';
import { phone, pickBackup } from './device';
import { Drawing } from './Drawing';
import { rename, type Edit } from './edit';
import { planImport } from './importBackup';
import { copyOf, type Deleted } from './library';
import type { Problem } from './SizeFields';
import { TabIcon } from './TabIcon';
import { themed } from './theme';

const TABS = ['designs', 'drawing', 'cutlist'] as const;
type Tab = (typeof TABS)[number];

const fromTemplate = (id: string): Design =>
  (templates.find((x) => x.id === id) ?? templates[0]!).create();

/** Makes `next` the language of `t` and `tr`, its dictionary loaded first. */
async function loadLang(next: Lang): Promise<Lang> {
  try {
    await loadDictionary(next);
  } catch {
    // `t` gives English until the dictionary loads.
  }
  setLang(next);
  return next;
}

export function App() {
  const [tab, setTab] = useState<Tab>('designs');
  const [library, setLibrary] = useState(() => {
    phone.purge();
    return phone.load();
  });
  // Nothing is drawn until the stored language's dictionary is loaded.
  const [lang, setShownLang] = useState<Lang>();
  const [notice, setNotice] = useState<string[]>([]);
  const importing = useRef(false);
  // The open design and the states before it, newest last (undo).
  const [open, setOpen] = useState<{ design: Design; past: Design[] }>(() => ({
    design: library.designs[0] ?? fromTemplate('sideboard'),
    past: [],
  }));
  const [selected, setSelected] = useState<string>();
  const [inside, setInside] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const design = open.design;
  const { colours, styles } = useTheme();
  const dark = useColorScheme() === 'dark';
  const screen = useWindowDimensions();
  const compact = screen.width > screen.height;

  useEffect(() => {
    void loadLang(phone.lang()).then(setShownLang);
  }, []);

  // Android back: leave the chosen space, then go to Designs, then leave the app.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'drawing' && selected) setSelected(undefined);
      else if (tab !== 'designs') setTab('designs');
      else return false;
      return true;
    });
    return () => back.remove();
  }, [tab, selected]);

  const show = (next: Design, past: Design[]) => {
    setOpen({ design: next, past });
    setProblem(undefined);
  };
  const reload = () => setLibrary(phone.load());
  const store = (next: Design, past: Design[]) => {
    phone.save(next);
    reload();
    show(next, past);
  };
  const apply = (edit: Edit) => {
    if (!edit.ok) {
      AccessibilityInfo.announceForAccessibility(edit.errors.join('. '));
      return setProblem({ field: edit.field, messages: edit.errors });
    }
    // Nothing changed: nothing to save or to undo.
    if (JSON.stringify(edit.design.product) === JSON.stringify(design.product))
      return setProblem(undefined);
    store({ ...edit.design, updatedAt: new Date().toISOString() }, [...open.past, design]);
  };

  // What was said is in the old language, so it goes.
  const chooseLang = async (next: Lang) => {
    setShownLang(await loadLang(next));
    setProblem(undefined);
    setNotice(phone.saveLang(next) ? [] : [t('The language could not be saved on this phone.')]);
  };
  const renameDesign = (chosen: Design, text: string) => {
    const current = chosen.id === design.id;
    const renamed = rename(current ? design : chosen, text);
    if (!renamed) return;
    const next = { ...renamed, updatedAt: new Date().toISOString() };
    setNotice([]);
    if (current) return store(next, [...open.past, design]);
    phone.save(next);
    reload();
  };
  const deleteDesign = (gone: Design) => {
    const done = phone.remove(gone.id);
    const next = phone.load();
    setLibrary(next);
    setNotice(
      done ? [] : [t('“{name}” could not be deleted. It is still saved.', { name: tr(gone.name) })],
    );
    // A deleted design does not stay open: an edit would save it again.
    if (done && gone.id === design.id) {
      show(next.designs[0] ?? fromTemplate('sideboard'), []);
      setSelected(undefined);
    }
  };
  const restoreDesign = (item: Deleted) => {
    const result = phone.restore(item.id);
    reload();
    const name = tr(item.name);
    setNotice(
      result === 'ok'
        ? []
        : result === 'taken'
          ? [
              t('“{name}” could not be restored: an item with the same id is saved again.', {
                name,
              }),
            ]
          : [t('“{name}” could not be restored.', { name })],
    );
  };
  const deleteForever = (item: Deleted) => {
    const done = phone.deleteForever(item.id);
    reload();
    setNotice(
      done
        ? []
        : [t('“{name}” could not be deleted from Recently deleted.', { name: tr(item.name) })],
    );
  };
  const importBackup = async () => {
    if (importing.current) return;
    importing.current = true;
    setNotice([]);
    try {
      const picked = await pickBackup();
      if (picked.kind === 'cancelled') return;
      if (picked.kind === 'too-large')
        return setNotice([`${picked.name}: ${t('too large to be a backup of this app')}`]);
      const plan = planImport(picked.name, picked.bytes, phone.stored());
      if (plan.designs.length && !phone.add(plan.designs))
        return setNotice([t('The backup could not be imported. Nothing was changed.')]);
      reload();
      setNotice([
        t('{n|# piece imported|# pieces imported}', { n: plan.designs.length }),
        ...(plan.identical
          ? [t('{n|# piece was already saved|# pieces were already saved}', { n: plan.identical })]
          : []),
        ...(plan.projects
          ? [
              t(
                '{n|# project in the backup was not imported. This app holds single pieces only.|# projects in the backup were not imported. This app holds single pieces only.}',
                { n: plan.projects },
              ),
            ]
          : []),
        ...plan.skipped.map((x) => `${x.path}: ${x.reason}`),
      ]);
    } catch {
      setNotice([t('The backup could not be imported. Nothing was changed.')]);
    } finally {
      importing.current = false;
    }
  };

  if (!lang) return null;

  const names: Record<Tab, string> = {
    designs: t('Designs'),
    drawing: t('Drawing'),
    cutlist: t('Cut list'),
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {/* Remounted on a language switch, so every text and every memoised model message is made again. */}
      <SafeAreaView key={lang} style={styles.page}>
        <Text accessibilityRole="header" style={[styles.title, compact && styles.compact]}>
          {tab === 'designs' ? names.designs : tr(design.name)}
        </Text>
        {library.failed && (
          <Text accessibilityRole="alert" style={styles.failed}>
            {t('Not saved. Phone storage failed; changes are lost if the app is closed.')}
          </Text>
        )}
        <KeyboardAvoidingView
          style={styles.body}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {tab === 'designs' && (
            <Designs
              saved={library.designs}
              deleted={library.deleted}
              unreadable={library.unreadable}
              current={design.id}
              notice={notice}
              onImport={() => void importBackup()}
              onRename={renameDesign}
              onDelete={deleteDesign}
              onRestore={restoreDesign}
              onForever={deleteForever}
              onLang={(next) => void chooseLang(next)}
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
              problem={problem}
              onClear={() => setProblem(undefined)}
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
              android_ripple={{ color: colours.line }}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            >
              <View style={[styles.indicator, x === tab && styles.indicatorOn]} />
              <TabIcon tab={x} colour={x === tab ? colours.accent : colours.muted} />
              <Text style={[styles.tabText, x === tab && styles.tabOn]}>{names[x]}</Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    page: { flex: 1, backgroundColor: colours.page },
    title: { fontSize: 28, fontWeight: '700', color: colours.ink, padding: 16 },
    compact: { fontSize: 18, paddingVertical: 4 },
    failed: { fontSize: 14, color: colours.error, paddingHorizontal: 16, paddingBottom: 8 },
    body: { flex: 1 },
    tabs: {
      flexDirection: 'row',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    tab: { flex: 1, alignItems: 'center', minHeight: 56, paddingBottom: 4, gap: 2 },
    pressed: { opacity: 0.7 },
    indicator: { height: 3, width: 40, borderRadius: 2, marginBottom: 2 },
    indicatorOn: { backgroundColor: colours.accent },
    tabText: { fontSize: 13, color: colours.muted },
    tabOn: { color: colours.accent, fontWeight: '700' },
  }),
}));
