// The shipped room presets (ADR-210) and wardrobe walls with a TV (N476): each a project template that becomes a new
// project; a TV wall can also join the open one (ADR-123).
import { roomPresets } from '@furniture-builder/core/catalog/roomPresets';
import {
  TV_OPENING,
  TV_WALL,
  tvWallPresets,
  type TvWallPreset,
} from '@furniture-builder/core/catalog/tvWalls';
import type { Project } from '@furniture-builder/core/projectDoc';
import { projectFromTemplate, type ProjectTemplate } from '@furniture-builder/core/projectTemplate';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from './Button';
import { useProjectTheme } from './projectFields';

export function RoomPresets({ onCreate }: { onCreate: (project: Project) => void }) {
  const { styles } = useProjectTheme();
  const [presets] = useState(roomPresets);
  return (
    <>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Room presets')}
      </Text>
      {presets.map((p) => (
        <View key={p.id} style={styles.card}>
          <Text style={styles.name}>{tr(p.name)}</Text>
          <Text style={styles.note}>
            {t('{n|# piece|# pieces}', { n: p.template.items.length })}
            {t(', with the room')}
          </Text>
          <Button
            label={t('Create project')}
            name={t('Create project {name}', { name: tr(p.name) })}
            onPress={() => onCreate(projectFromTemplate(p.template, tr(p.name)))}
          />
        </View>
      ))}
    </>
  );
}

/** The walls that match the catalog search (lower case; empty matches all). */
export function useTvWalls(q: string): TvWallPreset[] {
  const [all] = useState(tvWallPresets);
  return all.filter(
    (p) =>
      !q ||
      [p.name, p.summary, tr(p.name), tr(p.summary), 'tv', 'bedroom', 'wardrobe wall'].some((s) =>
        s.toLowerCase().includes(q),
      ),
  );
}

export function TvWalls({
  walls: shown,
  onCreate,
  into,
}: {
  walls: TvWallPreset[];
  /** Absent: the walls only join the open project. */
  onCreate?: (project: Project) => void;
  /** The open project, when the walls can join it. */
  into?: { name: string; add: (template: ProjectTemplate) => void };
}) {
  const { styles } = useProjectTheme();
  if (!shown.length) return null;
  const size = `${TV_WALL.width} × ${TV_WALL.height} × ${TV_WALL.depth}`;
  const tv = `${TV_OPENING.width} × ${TV_OPENING.height}`;
  return (
    <>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Wardrobe walls with TV')}
      </Text>
      {shown.map((p) => (
        <View key={p.id} style={styles.card}>
          <Text style={styles.name}>{tr(p.name)}</Text>
          <Text style={styles.note}>{tr(p.summary)}</Text>
          <Text style={styles.note}>
            {t('{n|# piece|# pieces}', { n: p.template.items.length })}
            {t(', {size} mm, TV area {tv} mm', { size, tv })}
          </Text>
          {onCreate && (
            <Button
              label={t('Create project')}
              name={t('Create project {name}', { name: tr(p.name) })}
              onPress={() => onCreate(projectFromTemplate(p.template, tr(p.name)))}
            />
          )}
          {into && (
            <Button
              label={t('Add to “{name}”', { name: into.name })}
              name={t('Add {name} to the open project', { name: tr(p.name) })}
              onPress={() => into.add({ ...p.template, name: tr(p.name) })}
            />
          )}
        </View>
      ))}
    </>
  );
}
