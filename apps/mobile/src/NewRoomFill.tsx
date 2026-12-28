// Fill the room (ADR-173) without a project: a room from a ready shape, then the shared fill's mixes; the chosen one
// becomes a new project.
import type { Project } from '@furniture-builder/core/projectDoc';
import {
  checkRoomSizes,
  DEFAULT_ROOM_HEIGHT,
  shapeOutline,
  suggestRoomSize,
  type RoomShape,
  type ShapeSizes,
} from '@furniture-builder/core/room';
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Button } from './Button';
import { createProject } from './projectEdit';
import { Choice, Field, useProjectTheme } from './projectFields';
import { RoomFill } from './ProjectFill';

export function NewRoomFill({ onUse }: { onUse: (project: Project) => void }) {
  const { styles } = useProjectTheme();
  const [shape, setShape] = useState<RoomShape>('rectangle');
  const [sizes, setSizes] = useState(() => {
    const s = suggestRoomSize([]);
    return {
      width: String(s.width),
      depth: String(s.depth),
      cutWidth: String(s.cutWidth),
      cutDepth: String(s.cutDepth),
      offset: String(s.offset),
      height: String(DEFAULT_ROOM_HEIGHT),
    };
  });
  const [made, setMade] = useState<Project>();
  const [problems, setProblems] = useState<string[]>([]);
  if (made) return <RoomFill project={made} onUse={onUse} />;

  const make = () => {
    const s: ShapeSizes = {
      width: Number(sizes.width),
      depth: Number(sizes.depth),
      cutWidth: Number(sizes.cutWidth),
      cutDepth: Number(sizes.cutDepth),
      offset: Number(sizes.offset),
    };
    const height = Number(sizes.height);
    const bad = checkRoomSizes(shape, s, height);
    setProblems(bad.map((d) => d.message));
    if (bad.length) return;
    setMade({
      ...createProject(t('New project')),
      room: {
        height,
        features: [],
        outline: shapeOutline(shape, s),
        shape: { kind: shape, sizes: s },
      },
    });
  };
  const keys: [keyof typeof sizes, string][] = [
    ['width', t('Width')],
    ['depth', t('Depth')],
    ...(shape === 'rectangle'
      ? []
      : ([
          ['cutWidth', t('Cut width')],
          ['cutDepth', t('Cut depth')],
        ] as [keyof typeof sizes, string][])),
    ...(shape === 'u-shape' || shape === 'alcove'
      ? ([['offset', t('Cut offset')]] as [keyof typeof sizes, string][])
      : []),
    ['height', t('Height')],
  ];
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <Choice<RoomShape>
        label={t('Shape')}
        value={shape}
        onChange={setShape}
        options={[
          { value: 'rectangle', label: t('Rectangle') },
          { value: 'l-shape', label: t('L-shape') },
          { value: 'u-shape', label: t('U-shape') },
          { value: 'alcove', label: t('Alcove') },
        ]}
      />
      <View style={styles.wrap}>
        {keys.map(([k, label]) => (
          <Field
            key={k}
            label={label}
            value={sizes[k]}
            onChange={(v) => setSizes({ ...sizes, [k]: v })}
            numeric
          />
        ))}
      </View>
      <Button label={t('Make the room')} onPress={make} />
      {problems.map((m) => (
        <Text key={m} accessibilityRole="alert" style={styles.error}>
          {m}
        </Text>
      ))}
    </ScrollView>
  );
}
