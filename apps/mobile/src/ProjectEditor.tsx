// One open project (ADR-326): its pieces, room, fill and cut list. Every change goes through `commit`, is saved at once
// and can be undone while the project is open. The model is the shared one (ADR-004).
import { latest } from './latest';
import type { CommitChange } from './projectEdit';
import { t, tr } from '@furniture-builder/i18n';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import { Button } from './Button';
import { ProjectCutList } from './CutList';
import { phone } from './device';
import { leave } from './leaveGuard';
import { addMix, setLinkAll } from './projectEdit';
import { LINK_ALL_KEY } from './ProjectPieceActions';
import { ProjectPieceEditor } from './ProjectPieceEditor';
import { useProjectTheme } from './projectFields';
import { RoomFill } from './ProjectFill';
import { ProjectFront } from './ProjectFront';
import { noteModels } from './modelsInUse';
import { ProjectPieces } from './ProjectPieces';
import { ProjectRoom } from './ProjectRoom';
import { ProjectRunParts } from './ProjectRunParts';
import { ProjectSettingsTab } from './ProjectSettingsTab';
import { sessionVersions } from './sessionVersions';
import { useAnnounce } from './useAnnounce';

// Loaded when first shown (ADR-014).
const ProjectView3D = lazy(() => import('./ProjectView3D'));
const ProjectRender = lazy(() => import('./ProjectRender'));

/** Undo steps kept while the project is open. */
const HISTORY = 50;

interface Steps {
  project: Project;
  past: Project[];
  future: Project[];
}

type Part =
  'pieces' | 'runs' | 'room' | 'front' | 'fill' | 'cutlist' | 'view3d' | 'render' | 'settings';

export function ProjectEditor(props: {
  initial: Project;
  onSaved: () => void;
  onBack: () => void;
}) {
  const { styles } = useProjectTheme();
  const [{ project, past, future }, setState] = useState<Steps & { outer?: Steps }>({
    project: props.initial,
    past: [],
    future: [],
  });
  const [part, setPart] = useState<Part>('pieces');
  const [notice, setNotice] = useState<{ lines: string[]; error: boolean }>({
    lines: [],
    error: false,
  });
  useAnnounce(notice.lines.join(' '), notice);
  const model = useMemo(() => buildProjectModel(project), [project]);
  const [editing, setEditing] = useState<{ id: string | undefined; kind: 'draw' | 'wizard' }>();
  useEffect(() => setLinkAll(phone.setting(LINK_ALL_KEY) !== '1'), []);
  useEffect(() => noteModels(project), [project]);

  // The project as it was opened is kept as a version at its first change (ADR-123).
  const [keep] = useState(() => sessionVersions(phone.saveProjectVersion));
  // What is on screen now, for work that ends after later edits; empty once the editor is closed.
  const [now] = useState(() => latest<{ project: Project; past: Project[] }>());
  useEffect(() => {
    now.set({ project, past });
  });
  useEffect(() => () => now.set(null), [now]);
  const save = (next: Project, earlier: Project[], later: Project[] = []) => {
    if (!keep(props.initial))
      setNotice({ lines: [t('The version could not be saved on this device.')], error: true });
    phone.saveProject(next);
    setState((s) => ({ ...s, project: next, past: earlier, future: later }));
    props.onSaved();
  };
  /** False: the change was refused and nothing was saved. */
  const change: CommitChange = (made) => {
    const held = typeof made === 'function' ? now.get() : { project, past };
    if (!held) return false;
    const c = typeof made === 'function' ? made(held.project) : made;
    if (!c.ok) {
      setNotice({ lines: c.errors, error: true });
      return false;
    }
    setNotice({ lines: c.note ? [c.note] : [], error: false });
    if (c.project !== held.project) {
      const before = [...held.past, held.project].slice(-HISTORY);
      save(c.project, before);
      now.set({ project: c.project, past: before });
    }
    return true;
  };
  const undo = () => {
    setNotice({ lines: [], error: false });
    save({ ...past.at(-1)!, updatedAt: new Date().toISOString() }, past.slice(0, -1), [
      project,
      ...future,
    ]);
  };
  const redo = () => {
    const [later, ...rest] = future;
    if (!later) return;
    setNotice({ lines: [], error: false });
    save({ ...later, updatedAt: new Date().toISOString() }, [...past, project], rest);
  };

  // The piece editor has its own undo, from the piece as it was opened, as the web's has (ADR-226).
  const openEditor = (id: string | undefined, kind: 'draw' | 'wizard') => {
    setState((s) => ({ project: s.project, past: [], future: [], outer: s }));
    setEditing({ id, kind });
  };
  // Closing it makes its edits one project undo step; with all of them undone, the history is as before.
  const closeEditor = useCallback(() => {
    setEditing(undefined);
    setState((s) => {
      const { outer } = s;
      if (!outer) return s;
      return s.past.length
        ? { project: s.project, past: [...outer.past, outer.project].slice(-HISTORY), future: [] }
        : { project: s.project, past: outer.past, future: outer.future };
    });
  }, []);
  const parts: [Part, string][] = [
    ['pieces', t('Pieces')],
    ['runs', t('Run parts')],
    ['room', t('Room')],
    ['front', t('Front view')],
    ['fill', t('Fill the room')],
    ['cutlist', t('Cut list')],
    ['view3d', t('3D')],
    ['render', t('Render a picture')],
    ['settings', t('Settings')],
  ];
  if (editing)
    return (
      <View style={styles.fill}>
        <View accessibilityLiveRegion="polite" style={styles.bar}>
          {notice.lines.map((line, i) => (
            <Text key={i} style={notice.error ? styles.error : styles.warning}>
              {line}
            </Text>
          ))}
        </View>
        <ProjectPieceEditor
          project={project}
          id={editing.id}
          kind={editing.kind}
          change={change}
          undo={undo}
          redo={redo}
          canUndo={past.length > 0}
          canRedo={future.length > 0}
          onClose={closeEditor}
        />
      </View>
    );
  return (
    <View style={styles.fill}>
      <View style={styles.bar}>
        <Button label={t('Back to the projects')} onPress={() => leave(props.onBack)} />
        <Button label={t('Undo')} disabled={!past.length} onPress={undo} />
        <Button label={t('Redo')} disabled={!future.length} onPress={redo} />
      </View>
      <Text accessibilityRole="header" style={[styles.name, styles.bar]}>
        {tr(project.name)}
      </Text>
      <View style={styles.bar}>
        {parts.map(([id, label]) => (
          <Button
            key={id}
            label={label}
            on={part === id}
            onPress={() => id !== part && leave(() => setPart(id))}
          />
        ))}
      </View>
      <View accessibilityLiveRegion="polite" style={styles.bar}>
        {notice.lines.map((line, i) => (
          <Text key={i} style={notice.error ? styles.error : styles.warning}>
            {line}
          </Text>
        ))}
      </View>
      {part === 'view3d' ? (
        <Suspense>
          <ProjectView3D project={project} change={change} />
        </Suspense>
      ) : part === 'render' ? (
        <Suspense>
          <ProjectRender project={project} />
        </Suspense>
      ) : part === 'cutlist' ? (
        <ProjectCutList
          project={project}
          apply={(edit) => {
            if (edit.kind === 'refused') change({ ok: false, errors: edit.errors });
            else if (edit.kind === 'project') change({ ok: true, project: edit.project });
          }}
        />
      ) : part === 'fill' ? (
        <RoomFill
          project={project}
          onUse={(mix) => {
            if (change(addMix(project, mix))) setPart('pieces');
          }}
        />
      ) : (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {part === 'room' ? (
            <ProjectRoom project={project} model={model} change={change} />
          ) : part === 'front' ? (
            <ProjectFront project={project} model={model} change={change} />
          ) : part === 'runs' ? (
            <ProjectRunParts project={project} model={model} change={change} />
          ) : part === 'settings' ? (
            <ProjectSettingsTab project={project} change={change} />
          ) : (
            <ProjectPieces project={project} model={model} change={change} onEdit={openEditor} />
          )}
        </ScrollView>
      )}
    </View>
  );
}
