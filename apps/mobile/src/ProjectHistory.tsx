// Kept versions of projects on the phone (ADR-123, ADR-326): save one, restore one, delete one. Restoring keeps the
// current state as a version first. Nothing here removes a version by itself.
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { newId } from '@furniture-builder/core/design';
import type { Project } from '@furniture-builder/core/projectDoc';
import {
  makeVersion,
  VERSION_KIND_TEXT,
  type ProjectVersion,
} from '@furniture-builder/core/projectVersion';
import { Button } from './Button';
import { phone } from './device';
import type { ListedProject } from './library';
import { restoreVersion, type Change } from './projectEdit';
import { confirm, useProjectTheme } from './projectFields';
import { useAnnounce } from './useAnnounce';

const readVersions = (): ProjectVersion[] | undefined => {
  try {
    return phone.projectVersions();
  } catch {
    return undefined;
  }
};

const when = (v: ProjectVersion) => new Date(v.savedAt).toLocaleString();

function useVersions() {
  const [rows, setRows] = useState(readVersions);
  const [said, setSaid] = useState<{ text: string; error: boolean }>();
  useAnnounce(said?.text ?? '', said, true);
  const reread = () => setRows(readVersions());
  const remove = (v: ProjectVersion) =>
    confirm(
      t('Delete the version of {when}? It cannot be undone.', { when: when(v) }),
      t('Delete'),
      () => {
        setSaid(
          phone.removeProjectVersion(v.id)
            ? undefined
            : { text: t('The version could not be deleted from this device.'), error: true },
        );
        reread();
      },
    );
  return { rows, said, setSaid, reread, remove };
}

function Version(props: {
  version: ProjectVersion;
  restoreLabel: string;
  onRestore: () => void;
  onDelete: () => void;
}) {
  const { styles } = useProjectTheme();
  const v = props.version;
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{when(v)}</Text>
      <Text style={styles.note}>
        {tr(VERSION_KIND_TEXT[v.kind])} · {tr(v.project.name)} ·{' '}
        {t('{n|# piece|# pieces}', { n: v.project.items.length })}
      </Text>
      <View style={styles.wrap}>
        <Button
          label={props.restoreLabel}
          name={`${props.restoreLabel}: ${when(v)}`}
          onPress={props.onRestore}
        />
        <Button
          label={t('Delete')}
          name={t('Delete the version of {when}', { when: when(v) })}
          onPress={props.onDelete}
        />
      </View>
    </View>
  );
}

/** The versions of the open project. */
/** Kept versions drawn at a time: one is added per editing session. */
const PAGE = 10;

export function ProjectHistory(props: { project: Project; change: (c: Change) => boolean }) {
  const [shown, setShown] = useState(PAGE);
  const { styles } = useProjectTheme();
  const { project, change } = props;
  const { rows, said, setSaid, reread, remove } = useVersions();
  const mine = rows?.filter((v) => v.projectId === project.id);
  const failed = (text: string) => setSaid({ text, error: true });
  const restore = (v: ProjectVersion) =>
    confirm(
      t('Restore the version of {when}? The project as it is now is kept as a version first.', {
        when: when(v),
      }),
      t('Restore'),
      () => {
        if (!phone.saveProjectVersion(makeVersion(project, 'before-restore')))
          return failed(t('The version could not be saved on this device.'));
        const ok = change(restoreVersion(project, v));
        setSaid(
          ok
            ? { text: t('Restored the version of {when}.', { when: when(v) }), error: false }
            : undefined,
        );
        reread();
      },
    );
  return (
    <>
      <Text accessibilityRole="header" style={styles.head}>
        {t('History')}
      </Text>
      <Text style={styles.note}>
        {t(
          'Undo steps last while the project is open. Versions stay on this device until you delete them; one is kept each time you open the project and change it.',
        )}
      </Text>
      <Button
        label={t('Save a version')}
        onPress={() => {
          if (!phone.saveProjectVersion(makeVersion(project, 'manual')))
            return failed(t('The version could not be saved on this device.'));
          setSaid({ text: t('Version saved.'), error: false });
          reread();
        }}
      />
      {said && <Text style={said.error ? styles.error : styles.note}>{said.text}</Text>}
      {!mine && (
        <>
          <Text style={styles.error}>{t('Versions could not be read from this device.')}</Text>
          <Button label={t('Retry')} onPress={reread} />
        </>
      )}
      {mine && !mine.length && <Text style={styles.note}>{t('No versions kept yet.')}</Text>}
      {mine?.slice(0, shown).map((v) => (
        <Version
          key={v.id}
          version={v}
          restoreLabel={t('Restore')}
          onRestore={() => restore(v)}
          onDelete={() => remove(v)}
        />
      ))}
      {mine && mine.length > shown && (
        <Button label={t('Show more')} onPress={() => setShown(shown + PAGE)} />
      )}
    </>
  );
}

/** Versions whose project is not on the phone any more (ADR-211): each can be restored as a new project. */
export function OrphanVersions(props: {
  projects: { projects: ListedProject[]; deletedProjects: { id: string }[] };
  onCreate: (project: Project) => void;
}) {
  const { styles } = useProjectTheme();
  const { rows, said, remove } = useVersions();
  const { projects, deletedProjects } = props.projects;
  // A project in Recently deleted can still be restored itself.
  const known = new Set([...projects.map((p) => p.key), ...deletedProjects.map((p) => p.id)]);
  const orphans = rows?.filter((v) => !known.has(v.projectId)) ?? [];
  if (!orphans.length) return null;
  return (
    <>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Versions of deleted projects')}
      </Text>
      {said && <Text style={styles.error}>{said.text}</Text>}
      {orphans.map((v) => (
        <Version
          key={v.id}
          version={v}
          restoreLabel={t('Restore as a new project')}
          onRestore={() => {
            const now = new Date().toISOString();
            props.onCreate({
              ...structuredClone(v.project),
              id: newId(),
              name: t('{name} (restored)', { name: v.project.name }),
              createdAt: now,
              updatedAt: now,
            });
          }}
          onDelete={() => remove(v)}
        />
      ))}
    </>
  );
}
