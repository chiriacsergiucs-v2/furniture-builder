// The Projects place (ADR-326): the saved projects, imported ones too, and Recently deleted. The documents are the web
// app's (ADR-011); a project that cannot be read is named and left as it is (ADR-012).
import { t, tr } from '@furniture-builder/i18n';
import { useEffect, useState } from 'react';
import { BackHandler, ScrollView, Share, Text, View } from 'react-native';
import type { Project } from '@furniture-builder/core/projectDoc';
import { Button } from './Button';
import { phone } from './device';
import { leave } from './leaveGuard';
import type { PlaceProps } from './places';
import { designCode } from './codes';
import { NewRoomFill } from './NewRoomFill';
import { rememberProject, wantedProject, wantProject } from './openProject';
import { createProject, duplicateProject, renameProject } from './projectEdit';
import { RoomPresets, TvWalls, useTvWalls } from './ReadyMade';
import { confirm, NameForm, useProjectTheme } from './projectFields';
import { WallFill } from './ProjectFill';
import { ProjectEditor } from './ProjectEditor';
import { OrphanVersions } from './ProjectHistory';
import { sessionVersions } from './sessionVersions';
import { ProjectTemplates } from './ProjectTemplates';
import { useAnnounce } from './useAnnounce';

type Screen =
  | { kind: 'list' }
  | { kind: 'wall' }
  | { kind: 'room' }
  | { kind: 'ready' }
  | { kind: 'open'; project: Project };

export default function Projects({ reload }: PlaceProps) {
  const { styles } = useProjectTheme();
  const [library, setLibrary] = useState(() => phone.load());
  const [view, setView] = useState<Screen>(() => {
    const project = library.projects.find((x) => x.key === wantedProject())?.project;
    return project ? { kind: 'open', project } : { kind: 'list' };
  });
  const opened = view.kind === 'open' ? view.project.id : undefined;
  useEffect(() => {
    if (!opened) return;
    rememberProject(opened);
    wantProject(undefined);
  }, [opened]);
  // The project being renamed by its key, or '' while a new one is named.
  const [naming, setNaming] = useState<string>();
  const [notice, setNotice] = useState<string>('');
  const [keep] = useState(() => sessionVersions(phone.saveProjectVersion));
  const tvWalls = useTvWalls('');
  useAnnounce(notice);

  const refresh = () => {
    setLibrary(phone.load());
    reload();
  };
  const toList = () => {
    refresh();
    setView({ kind: 'list' });
  };

  // Registered after the app's own, so Android back leaves the project before it leaves the place.
  useEffect(() => {
    if (view.kind === 'list') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      leave(() => {
        setLibrary(phone.load());
        setView({ kind: 'list' });
      });
      return true;
    });
    return () => back.remove();
  }, [view.kind]);

  /** Saves a new project and opens it. */
  const create = (project: Project) => {
    phone.saveProject(project);
    refresh();
    setNotice('');
    setView({ kind: 'open', project });
  };

  if (view.kind === 'open')
    return (
      <ProjectEditor
        key={view.project.id}
        initial={view.project}
        onSaved={refresh}
        onBack={toList}
      />
    );
  if (view.kind !== 'list')
    return (
      <View style={styles.fill}>
        <View style={styles.bar}>
          <Button label={t('Back to the projects')} onPress={() => leave(toList)} />
        </View>
        {view.kind === 'wall' ? (
          <WallFill onUse={create} />
        ) : view.kind === 'room' ? (
          <NewRoomFill onUse={create} />
        ) : (
          <ScrollView contentContainerStyle={styles.content}>
            <RoomPresets onCreate={create} />
            <TvWalls walls={tvWalls} onCreate={create} />
          </ScrollView>
        )}
      </View>
    );

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <View style={styles.wrap}>
        <Button label={t('New project')} onPress={() => setNaming('')} />
        <Button label={t('Fill a wall')} onPress={() => setView({ kind: 'wall' })} />
        <Button label={t('Fill the room')} onPress={() => setView({ kind: 'room' })} />
        <Button label={t('Ready-made rooms')} onPress={() => setView({ kind: 'ready' })} />
      </View>
      {naming === '' && (
        <NameForm
          label={t('Project name')}
          initial={t('New project')}
          save={t('Create')}
          onSave={(name) => {
            setNaming(undefined);
            create(createProject(name));
          }}
          onCancel={() => setNaming(undefined)}
        />
      )}
      {!!notice && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {notice}
        </Text>
      )}
      {!library.projects.length && <Text style={styles.note}>{t('No projects yet.')}</Text>}
      {library.projects.map(({ key, name: stored, project }) => {
        const name = tr(stored);
        return (
          <View key={key} style={styles.card}>
            <Text style={styles.name}>{name}</Text>
            {!project ? (
              <Text style={styles.note}>
                {t('This project cannot be opened. It is still on this phone.')}
              </Text>
            ) : (
              <>
                <Text style={styles.note}>
                  {t('{n|# piece|# pieces}', { n: project.items.length })}
                </Text>
                {naming === key ? (
                  <NameForm
                    label={t('Project name')}
                    initial={name}
                    save={t('Save')}
                    onSave={(next) => {
                      const res = renameProject(project, next);
                      if (!res.ok) return setNotice(res.errors.join(' '));
                      const kept = res.project === project || keep(project);
                      phone.saveProject(res.project);
                      setNotice(kept ? '' : t('The version could not be saved on this device.'));
                      setNaming(undefined);
                      refresh();
                    }}
                    onCancel={() => setNaming(undefined)}
                  />
                ) : (
                  <View style={styles.wrap}>
                    <Button
                      label={t('Open')}
                      name={t('Open {name}', { name })}
                      onPress={() => setView({ kind: 'open', project })}
                    />
                    <Button
                      label={t('Rename')}
                      name={t('Rename {name}', { name })}
                      onPress={() => setNaming(key)}
                    />
                    <Button
                      label={t('Duplicate')}
                      name={t('Duplicate {name}', { name })}
                      onPress={() => {
                        const res = duplicateProject(project, t('{name} (copy)', { name }));
                        if (!res.ok) return setNotice(res.errors.join(' '));
                        phone.saveProject(res.project);
                        setNotice('');
                        refresh();
                      }}
                    />
                    <Button
                      label={t('Share code')}
                      name={`${t('Share code')}: ${name}`}
                      onPress={() =>
                        void designCode(project)
                          .then((message) => Share.share({ message }))
                          .catch(() => setNotice(t('The code could not be shared.')))
                      }
                    />
                    <Button
                      label={t('Delete')}
                      name={t('Delete {name}', { name })}
                      onPress={() =>
                        confirm(
                          t('Delete “{name}”? It stays in Recently deleted for 30 days.', { name }),
                          t('Delete'),
                          () => {
                            setNotice(
                              phone.removeProject(key)
                                ? ''
                                : t('“{name}” could not be deleted. It is still saved.', { name }),
                            );
                            refresh();
                          },
                        )
                      }
                    />
                  </View>
                )}
              </>
            )}
          </View>
        );
      })}
      <ProjectTemplates onCreate={create} />
      <OrphanVersions projects={library} onCreate={create} />
      {library.deletedProjects.length > 0 && (
        <Text accessibilityRole="header" style={styles.head}>
          {t('Recently deleted on this device ({n})', { n: library.deletedProjects.length })}
        </Text>
      )}
      {library.deletedProjects.map((x) => {
        const name = tr(x.name) || '—';
        return (
          <View key={x.id} style={styles.card}>
            <Text style={styles.name}>{name}</Text>
            <View style={styles.wrap}>
              <Button
                label={t('Restore')}
                name={t('Restore {name}', { name })}
                onPress={() => {
                  setNotice(
                    phone.restoreProject(x.id) === 'ok'
                      ? ''
                      : t('“{name}” could not be restored.', { name }),
                  );
                  refresh();
                }}
              />
              <Button
                label={t('Delete forever')}
                name={t('Delete forever: {name}', { name })}
                onPress={() =>
                  confirm(
                    t('Delete “{name}” forever? This cannot be undone.', { name }),
                    t('Delete forever'),
                    () => {
                      setNotice(
                        phone.deleteProjectForever(x.id)
                          ? ''
                          : t('“{name}” could not be deleted from Recently deleted.', { name }),
                      );
                      refresh();
                    },
                  )
                }
              />
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
