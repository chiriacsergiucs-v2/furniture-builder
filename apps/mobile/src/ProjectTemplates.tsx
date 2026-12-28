// Project templates on the phone (ADR-060, ADR-326): save the open project as one, and create, rename or delete them.
// The rows are the web app's `projectTemplates` rows, so a backup carries them both ways.
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Text, View } from 'react-native';
import type { Project } from '@furniture-builder/core/projectDoc';
import {
  projectFromTemplate,
  templateFromProject,
  type ProjectTemplate,
} from '@furniture-builder/core/projectTemplate';
import { Button } from './Button';
import { phone } from './device';
import { useUnsaved } from './leaveGuard';
import type { ListedProjectTemplate } from './library';
import { confirm, NameForm, useProjectTheme } from './projectFields';
import { useAnnounce } from './useAnnounce';

export function SaveAsTemplate({ project }: { project: Project }) {
  const { styles } = useProjectTheme();
  const [naming, setNaming] = useState(false);
  const [room, setRoom] = useState(false);
  const [said, setSaid] = useState<{ text: string; error: boolean }>();
  useAnnounce(said?.text ?? '', said, true);
  useUnsaved(naming ? t('Discard the template name?') : undefined);
  const save = (name: string) => {
    const made = templateFromProject(project, name, { includeRoom: room });
    if (!phone.saveProjectTemplate(made))
      return setSaid({ text: t('The template could not be saved on this device.'), error: true });
    setNaming(false);
    setSaid({
      text: t('Saved as project template “{name}”. It is listed under Projects.', { name }),
      error: false,
    });
  };
  return (
    <>
      <Button
        label={t('Save as project template')}
        on={naming}
        disabled={!project.items.length}
        onPress={() => {
          setSaid(undefined);
          setNaming(!naming);
        }}
      />
      {naming && (
        <>
          {project.room && (
            <Button label={t('Include the room')} toggle on={room} onPress={() => setRoom(!room)} />
          )}
          <NameForm
            label={t('Name of the project template')}
            initial={tr(project.name)}
            save={t('Save template')}
            onSave={save}
            onCancel={() => setNaming(false)}
          />
        </>
      )}
      {said && <Text style={said.error ? styles.error : styles.note}>{said.text}</Text>}
    </>
  );
}

const readTemplates = (): ListedProjectTemplate[] | undefined => {
  try {
    return phone.projectTemplates();
  } catch {
    return undefined;
  }
};

/** The saved templates, on the Projects list. */
export function ProjectTemplates({ onCreate }: { onCreate: (project: Project) => void }) {
  const { styles } = useProjectTheme();
  const [rows, setRows] = useState(readTemplates);
  // The template being named, for a new project or a new name.
  const [naming, setNaming] = useState<{ key: string; kind: 'create' | 'rename' }>();
  const [error, setError] = useState('');
  useAnnounce(error, undefined, true);
  const reread = () => setRows(readTemplates());
  if (!rows)
    return (
      <>
        <Text style={styles.error}>
          {t('Project templates could not be read from this phone.')}
        </Text>
        <Button label={t('Retry')} onPress={reread} />
      </>
    );
  if (!rows.length) return null;
  const rename = (template: ProjectTemplate, name: string) => {
    const ok = phone.saveProjectTemplate({
      ...template,
      name,
      updatedAt: new Date().toISOString(),
    });
    setError(ok ? '' : t('The project template could not be renamed on this device.'));
    if (ok) setNaming(undefined);
    reread();
  };
  return (
    <>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Project templates')}
      </Text>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {rows.map(({ key, name: stored, template }) => {
        const name = tr(stored);
        return (
          <View key={key} style={styles.card}>
            <Text style={styles.name}>{name}</Text>
            {!template ? (
              <Text style={styles.note}>
                {t('This project template cannot be opened. It is still on this phone.')}
              </Text>
            ) : (
              <>
                <Text style={styles.note}>
                  {t('{n|# piece|# pieces}', { n: template.items.length })}
                </Text>
                {naming?.key === key ? (
                  <NameForm
                    label={naming.kind === 'create' ? t('Name of the new project') : t('New name')}
                    initial={name}
                    save={naming.kind === 'create' ? t('Create project') : t('Rename')}
                    onSave={(next) =>
                      naming.kind === 'create'
                        ? onCreate(projectFromTemplate(template, next))
                        : rename(template, next)
                    }
                    onCancel={() => setNaming(undefined)}
                  />
                ) : (
                  <View style={styles.wrap}>
                    <Button
                      label={t('Create project')}
                      name={t('Create a project from {name}', { name })}
                      onPress={() => setNaming({ key, kind: 'create' })}
                    />
                    <Button
                      label={t('Rename')}
                      name={t('Rename {name}', { name })}
                      onPress={() => setNaming({ key, kind: 'rename' })}
                    />
                    <Button
                      label={t('Delete')}
                      name={t('Delete {name}', { name })}
                      onPress={() =>
                        confirm(
                          t('Delete the project template “{name}”? This cannot be undone.', {
                            name,
                          }),
                          t('Delete'),
                          () => {
                            setError(
                              phone.removeProjectTemplate(key)
                                ? ''
                                : t('“{name}” could not be deleted. It is still saved.', { name }),
                            );
                            reread();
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
    </>
  );
}
