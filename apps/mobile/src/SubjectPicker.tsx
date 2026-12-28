// What an output is made of: the open piece or one of the saved projects.
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Project } from '@furniture-builder/core/projectDoc';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import { phone } from './device';
import type { Subject } from './outputData';
import { sessionVersions } from './sessionVersions';
import { themed } from './theme';

export function useSubject(design: Design) {
  const read = () => phone.load().projects.flatMap((x) => x.project ?? []);
  const [projects, setProjects] = useState(read);
  const [chosen, setChosen] = useState<string>();
  const project = projects.find((p) => p.id === chosen);
  const subject = useMemo<Subject>(
    () => (project ? { kind: 'project', project } : { kind: 'piece', design }),
    [project, design],
  );
  const [keep] = useState(() => sessionVersions(phone.saveProjectVersion));
  /** Saves a changed project and shows it. False: it was saved, but its earlier version could not be kept. */
  const save = (next: Project) => {
    const before = projects.find((p) => p.id === next.id);
    const kept = !before || keep(before);
    phone.saveProject(next);
    setProjects(read());
    return kept;
  };
  return { subject, projects, choose: setChosen, design, save };
}

export function SubjectPicker({ picker }: { picker: ReturnType<typeof useSubject> }) {
  const styles = useStyles();
  const { subject, projects, design } = picker;
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Made from')}
      </Text>
      <View style={styles.row}>
        <Button
          label={t('Piece: {name}', { name: tr(design.name) })}
          on={subject.kind === 'piece'}
          onPress={() => picker.choose(undefined)}
        />
        {projects.map((p) => (
          <Button
            key={p.id}
            label={t('Project: {name}', { name: tr(p.name) })}
            on={subject.kind === 'project' && subject.project.id === p.id}
            onPress={() => picker.choose(p.id)}
          />
        ))}
      </View>
    </View>
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    wrap: { gap: 6 },
    head: { fontSize: 15, color: colours.muted },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  }),
);
