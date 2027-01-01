// ADR-326: the native app's screens. Sizes and parts come from the shared model, never from this code.
import { loadDictionary, setLang, t, tr, type Lang } from '@furniture-builder/i18n';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { templates, upgradeDesign } from '@furniture-builder/core/design';
import { LINK_KEY } from '@furniture-builder/core/shareCode';
import type { Selection } from '@furniture-builder/core/selectPath';
import type { Design } from '@furniture-builder/core/types';
import { CutList, ProjectCutList } from './CutList';
import { Button } from './Button';
import { Designs } from './Designs';
import { runAutoBackup } from './autoBackup';
import { readCode } from './codes';
import { phone, pickBackup, pickText, saveBackup } from './device';
import { Hints } from './Hints';
import { held, readDocumentFile, saveImported, type ImportedDoc } from './importDoc';
import { redrawn, redrawPictures } from './redraw';
import { wantProject } from './openProject';
import { More } from './More';
import { PLACES } from './places';
import { DesignEditor } from './DesignEditor';
import { rename } from './edit';
import { exportBackup } from './exportBackup';
import { leave } from './leaveGuard';
import { backupNotice, LAST_BACKUP_KEY } from './savedData';
import { planImport, MAX_OTHER_BYTES } from './importBackup';
import { copyOf, type Deleted, type ListedProject } from './library';
import { ShareCodes } from './ShareCodes';
import { TabIcon } from './TabIcon';
import {
  applyColours,
  applyTheme,
  COLOURS_KEY,
  parseColours,
  parseTheme,
  THEME_KEY,
  themed,
} from './theme';
import { useAnnounce } from './useAnnounce';

// Loaded when first shown (ADR-014).
const View3D = lazy(() => import('./View3D'));

const TABS = ['designs', 'drawing', 'cutlist', 'view3d', 'more'] as const;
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
    applyTheme(parseTheme(phone.setting(THEME_KEY)));
    applyColours(parseColours(phone.setting(COLOURS_KEY)));
    phone.purge();
    return phone.load();
  });
  // Nothing is drawn until the stored language's dictionary is loaded.
  const [lang, setShownLang] = useState<Lang>();
  const [notice, setNotice] = useState<string[]>([]);
  // One backup action at a time: the ref refuses a second tap, the state shows which is running.
  const working = useRef(false);
  const [busy, setBusy] = useState<'import' | 'export'>();
  // The open design, the states before it, newest last (undo), and those undone (redo).
  const [open, setOpen] = useState<{ design: Design; past: Design[]; future: Design[] }>(() => ({
    design: library.designs[0] ?? fromTemplate('sideboard'),
    past: [],
    future: [],
  }));
  const [selected, setSelected] = useState<Selection>(undefined);
  const [inside, setInside] = useState(false);
  // The place open under More.
  const [place, setPlace] = useState<string>();
  // Counts the times Projects was asked to show a project.
  const [request, setRequest] = useState(0);
  // The imported project being read, over the Pieces tab.
  const [reading, setReading] = useState<ListedProject['project']>();
  const project = tab === 'designs' ? reading : undefined;
  const design = open.design;
  const { colours, styles } = useTheme();
  const dark = useColorScheme() === 'dark';
  const screen = useWindowDimensions();
  const compact = screen.width > screen.height;

  useEffect(() => {
    void loadLang(phone.lang()).then((loaded) => {
      setShownLang(loaded);
      const due = backupNotice(
        phone,
        [
          ...library.designs,
          ...library.projects.flatMap((x) => x.project ?? []),
          ...library.templates,
        ],
        new Date(),
      );
      if (due) setNotice([due]);
    });
    // Once, at the start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Android back: close the project, leave the chosen space, then go to Designs, then leave the app.
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (project) setReading(undefined);
      else if (tab === 'drawing' && selected !== undefined) leave(() => setSelected(undefined));
      else if (tab === 'more' && place) leave(() => setPlace(undefined));
      else if (tab !== 'designs') leave(() => setTab('designs'));
      else return false;
      return true;
    });
    return () => back.remove();
  }, [tab, selected, project, place]);

  const failed = library.failed
    ? t('Not saved. Phone storage failed; changes are lost if the app is closed.')
    : '';
  useAnnounce(failed);
  useAnnounce(notice.join('. '), notice);

  const show = (next: Design, past: Design[], future: Design[] = []) => {
    setOpen({ design: next, past, future });
  };
  const reload = () => setLibrary(phone.load());
  const store = (next: Design, past: Design[], future: Design[] = []) => {
    phone.save(next);
    reload();
    show(next, past, future);
  };
  const undo = () => {
    const earlier = open.past.at(-1);
    if (!earlier) return;
    store({ ...earlier, updatedAt: new Date().toISOString() }, open.past.slice(0, -1), [
      design,
      ...open.future,
    ]);
  };
  const redo = () => {
    const [later, ...rest] = open.future;
    if (!later) return;
    store({ ...later, updatedAt: new Date().toISOString() }, [...open.past, design], rest);
  };

  // What was said is in the old language, so it goes.
  const chooseLang = async (next: Lang) => {
    setShownLang(await loadLang(next));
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
              t('“{name}” could not be restored: a piece with the same id is saved again.', {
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
  /** A piece made or read on this phone: saved and opened. False: nothing was saved. */
  const openImported = (next: Design) => {
    if (!phone.add([next])) return false;
    reload();
    show(upgradeDesign(next), []);
    setSelected(undefined);
    setTab('drawing');
    return true;
  };
  const duplicateDesign = (from: Design) => {
    const copy = { ...copyOf(from), name: t('{name} (copy)', { name: tr(from.name) }) };
    const done = phone.add([copy]);
    reload();
    setNotice(done ? [] : [t('The piece could not be saved on this phone.')]);
  };
  /** What a file, a code or a link held: saved, then shown where it belongs. False: nothing was saved. */
  const takeImported = (read: ImportedDoc) => {
    if (!saveImported(phone, read)) return false;
    reload();
    const problems = read.problems.length
      ? [t('Opened, but {problems}', { problems: read.problems.slice(0, 3).join(' ') })]
      : [];
    if (read.kind === 'template') {
      setNotice([
        t('Project template “{name}” imported. It is listed under Projects.', {
          name: read.template.name,
        }),
        ...read.problems.slice(0, 3),
      ]);
      return true;
    }
    setNotice(problems);
    setReading(undefined);
    if (read.kind === 'design') {
      show(upgradeDesign(read.design), []);
      setSelected(undefined);
      setTab('drawing');
    } else {
      wantProject(read.project.id);
      setRequest((n) => n + 1);
      setPlace('projects');
      setTab('more');
    }
    return true;
  };
  const importFile = async () => {
    if (working.current) return;
    working.current = true;
    setBusy('import');
    setNotice([]);
    try {
      const picked = await pickText();
      if (picked.kind === 'cancelled') return;
      if (picked.kind === 'too-large')
        return setNotice([t('That file is too large to import (over 20 MB).')]);
      const read = readDocumentFile(picked.text, held(phone), picked.name);
      if (!read.ok) return setNotice([read.error]);
      if (!takeImported(await redrawn(read)))
        setNotice([t('That file could not be saved on this device.')]);
    } catch {
      setNotice([t('That file could not be saved on this device.')]);
    } finally {
      working.current = false;
      setBusy(undefined);
    }
  };
  /** A link of the app's own scheme holding a code (ADR-124): asks, then opens it as a new copy. */
  const openLink = (url: string | null | undefined) => {
    if (!url?.includes(LINK_KEY)) return;
    Alert.alert(
      t('Open the design from this link? It is saved on this device as a new copy.'),
      undefined,
      [
        { text: t('Cancel'), style: 'cancel' },
        {
          text: t('Open'),
          onPress: () =>
            leave(() => {
              void readCode(url, held(phone)).then(async (read) => {
                if (!read.ok) return setNotice([read.error]);
                if (!takeImported(await redrawn(read)))
                  setNotice([t('That file could not be saved on this device.')]);
              });
            }),
        },
      ],
    );
  };
  // The listeners are added once and call the newest handlers.
  const links = useRef(openLink);
  useLayoutEffect(() => {
    links.current = openLink;
  });
  const ready = !!lang;
  useEffect(() => {
    if (!ready) return;
    void Linking.getInitialURL().then((url) => links.current(url));
    const sub = Linking.addEventListener('url', (e) => links.current(e.url));
    return () => sub.remove();
  }, [ready]);
  useEffect(() => {
    if (!ready) return;
    const run = () => {
      void runAutoBackup().then((done) => {
        if (done === 'failed')
          setNotice([t('The automatic backup could not be written to the chosen folder.')]);
      });
    };
    run();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') run();
    });
    return () => sub.remove();
  }, [ready]);
  const importBackup = async () => {
    if (working.current) return;
    working.current = true;
    setBusy('import');
    setNotice([]);
    try {
      const picked = await pickBackup();
      if (picked.kind === 'cancelled') return;
      if (picked.kind === 'too-large')
        return setNotice([`${picked.name}: ${t('too large to be a backup of this app')}`]);
      const planned = planImport(picked.name, picked.bytes, phone.stored());
      // The backup's pictures are drawn again first (G-542).
      const pictures = await redrawPictures(planned.items);
      const plan = { ...planned, items: pictures.items };
      const added =
        plan.designs.length ||
        plan.deleted.length ||
        plan.deletedProjects.length ||
        plan.items.length;
      if (added && !phone.add(plan.designs, plan.deleted, plan.items, plan.deletedProjects))
        return setNotice([t('The backup could not be imported. Nothing was changed.')]);
      reload();
      setNotice([
        t('{n|# piece imported|# pieces imported}', { n: plan.designs.length }),
        ...(plan.deleted.length
          ? [
              t('{n|# piece added to Recently deleted|# pieces added to Recently deleted}', {
                n: plan.deleted.length,
              }),
            ]
          : []),
        ...(plan.identical
          ? [t('{n|# item was already saved|# items were already saved}', { n: plan.identical })]
          : []),
        ...(plan.kept.length
          ? [
              t('Also imported:'),
              ...plan.kept.map((x) => t('{what}: {n}', x)),
              t(
                'Projects and piece templates can be used on Pieces. The rest is only kept for this phone’s backup.',
              ),
            ]
          : []),
        ...(plan.others.length
          ? [
              t('Not imported, as they belong to the signed-in web device:'),
              ...plan.others.map((x) => t('{what}: {n}', x)),
            ]
          : []),
        ...plan.skipped.map((x) => `${x.path}: ${x.reason}`),
        ...pictures.problems,
      ]);
    } catch {
      setNotice([t('The backup could not be imported. Nothing was changed.')]);
    } finally {
      working.current = false;
      setBusy(undefined);
    }
  };
  const saveToFolder = async () => {
    if (working.current) return;
    working.current = true;
    setBusy('export');
    setNotice([]);
    try {
      const backup = exportBackup(phone.exportRows());
      // Reading the rows also writes pending edits, so the storage warning may be over.
      reload();
      if (!backup.items) return setNotice([t('There is nothing to back up yet.')]);
      const name = await saveBackup(backup.name, backup.bytes);
      if (name !== null) {
        phone.saveSetting(LAST_BACKUP_KEY, new Date().toISOString());
        const saved = name ? t('Backup saved: {name}', { name }) : t('Backup saved.');
        // Pictures, models and versions past this do not all fit back onto a phone.
        setNotice(
          backup.bytes.length > MAX_OTHER_BYTES
            ? [saved, t('This backup is larger than a phone can import in full. The web app can.')]
            : [saved],
        );
      }
    } catch {
      setNotice([t('The backup could not be saved.')]);
    } finally {
      working.current = false;
      setBusy(undefined);
    }
  };

  if (!lang) return null;

  const names: Record<Tab, string> = {
    designs: t('Pieces'),
    drawing: t('Drawing'),
    cutlist: t('Cut list'),
    view3d: t('3D'),
    more: t('More'),
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} />
      {/* Remounted on a language switch, so every text and every memoised model message is made again. */}
      <SafeAreaView key={lang} style={styles.page}>
        <Text accessibilityRole="header" style={[styles.title, compact && styles.compact]}>
          {project
            ? tr(project.name)
            : tab === 'designs'
              ? names.designs
              : tab === 'more'
                ? (PLACES.find((x) => x.id === place)?.title() ?? names.more)
                : tr(design.name)}
        </Text>
        {!!failed && (
          <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.failed}>
            {failed}
          </Text>
        )}
        <KeyboardAvoidingView
          style={styles.body}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {project && (
            <>
              <View style={styles.back}>
                <Button label={t('Back to Pieces')} onPress={() => setReading(undefined)} />
                <Text style={styles.notice}>{t('Read only')}</Text>
              </View>
              <ProjectCutList key={project.id} project={project} />
            </>
          )}
          {tab === 'designs' && !project && (
            <Designs
              saved={library.designs}
              deleted={library.deleted}
              unreadable={library.unreadable}
              projects={library.projects}
              templates={library.templates}
              onProject={setReading}
              onFromTemplate={(template) => {
                store(copyOf(upgradeDesign(template)), []);
                setSelected(undefined);
                setTab('drawing');
              }}
              current={design.id}
              busy={busy}
              onImport={() => void importBackup()}
              onExport={() => void saveToFolder()}
              codes={<ShareCodes design={design} onImport={takeImported} />}
              onImportFile={() => void importFile()}
              onDuplicate={duplicateDesign}
              onRename={renameDesign}
              onDelete={deleteDesign}
              onRestore={restoreDesign}
              onForever={deleteForever}
              onLang={(next) => void chooseLang(next)}
              onOpen={(next) => {
                // The open piece keeps its undo history.
                if (next.id !== design.id) {
                  show(next, []);
                  setSelected(undefined);
                }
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
            <DesignEditor
              key={design.id}
              design={design}
              update={(next) => store(next, [...open.past, design])}
              undo={undo}
              redo={redo}
              canUndo={open.past.length > 0}
              canRedo={open.future.length > 0}
              selection={{ value: selected, set: setSelected }}
              inside={{ value: inside, set: setInside }}
            />
          )}
          {tab === 'cutlist' && (
            <CutList
              design={design}
              apply={(edit) => {
                if (edit.kind === 'refused') return Alert.alert(edit.errors.join(' '));
                if (edit.kind === 'piece')
                  store({ ...edit.design, updatedAt: new Date().toISOString() }, [
                    ...open.past,
                    design,
                  ]);
              }}
            />
          )}
          {tab === 'view3d' && (
            <Suspense>
              <View3D
                design={design}
                inside={inside}
                onInside={() => setInside(!inside)}
                apply={(edit) => {
                  if (!edit.ok) return Alert.alert(edit.errors.join(' '));
                  if (JSON.stringify(edit.design.product) !== JSON.stringify(design.product))
                    store({ ...edit.design, updatedAt: new Date().toISOString() }, [
                      ...open.past,
                      design,
                    ]);
                }}
              />
            </Suspense>
          )}
          {tab === 'more' && (
            <More
              open={place}
              onOpen={setPlace}
              request={request}
              past={open.past}
              future={open.future}
              design={design}
              update={(next) =>
                store({ ...next, updatedAt: new Date().toISOString() }, [...open.past, design])
              }
              addPiece={openImported}
              reload={reload}
              backUp={() => void saveToFolder()}
              restore={() => void importBackup()}
              busy={!!busy}
            />
          )}
        </KeyboardAvoidingView>
        {/* Always mounted, so Android reads what appears in it. */}
        <View accessibilityLiveRegion="polite">
          {notice.length > 0 && (
            <View style={styles.banner}>
              <ScrollView style={styles.bannerLines}>
                {notice.map((line, i) => (
                  <Text key={i} style={styles.notice}>
                    {line}
                  </Text>
                ))}
              </ScrollView>
              <Button label={t('Close')} onPress={() => setNotice([])} />
            </View>
          )}
        </View>
        <Hints />
        <View accessibilityRole="tablist" style={styles.tabs}>
          {TABS.map((x) => (
            <Pressable
              key={x}
              accessibilityRole="tab"
              accessibilityState={{ selected: x === tab }}
              onPress={() => {
                if (x === tab) return;
                leave(() => {
                  setReading(undefined);
                  setTab(x);
                });
              }}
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
    back: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    bannerLines: { flex: 1, maxHeight: 160 },
    notice: { fontSize: 14, color: colours.ink },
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
