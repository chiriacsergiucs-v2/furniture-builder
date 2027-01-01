// The small parts the drawing editor's panels share (ADR-326).
import { StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';
import type { Project, ProjectItem } from '@furniture-builder/core/projectDoc';
import type { Design, Handle, Space } from '@furniture-builder/core/types';
import type { Change } from './projectEdit';
import { Button } from './Button';
import type { Edit } from './edit';
import { themed } from './theme';
import { useAnnounceChange } from './useAnnounce';

/**
 * How a panel edits the design. `run` is for buttons: a field still being typed is applied first, and `make` gets the
 * design as it is after that. `set` is for a field's own value.
 */
export type Editor = {
  design: Design;
  run: (make: (design: Design) => Edit) => void;
  set: (make: (design: Design) => Edit) => void;
  /** Says what else an edit did. */
  note: (text: string) => void;
  select: (id: string | null) => void;
  /** Set inside a project: a part's size can follow a variable (ADR-166) and a run sets the handles (ADR-203). */
  inProject?: InProject;
};

export type InProject = {
  project: Project;
  item: ProjectItem;
  /** False: the change was refused. */
  change: (c: Change) => boolean;
  runHandle?: Handle;
};

/** A change to one space. */
export type SpaceChange = (fn: (s: Space) => Space) => void;

export function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useEditorStyles();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** A count as − N +. */
export function Stepper(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  fewer: string;
  more: string;
  spoken: string;
  onStep: (delta: 1 | -1) => void;
}) {
  const styles = useEditorStyles();
  useAnnounceChange(props.spoken);
  return (
    <View style={styles.row}>
      <Text style={styles.noun}>{props.label}</Text>
      <Button
        label="−"
        name={props.fewer}
        disabled={props.value <= props.min}
        onPress={() => props.onStep(-1)}
      />
      <Text accessibilityLabel={props.spoken} accessibilityLiveRegion="polite" style={styles.count}>
        {props.value}
      </Text>
      <Button
        label="+"
        name={props.more}
        disabled={props.value >= props.max}
        onPress={() => props.onStep(1)}
      />
    </View>
  );
}

export const useEditorStyles = themed((colours) =>
  StyleSheet.create({
    section: { gap: 8 },
    title: { fontSize: 14, fontWeight: '700', color: colours.ink },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
    fields: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' },
    noun: { fontSize: 15, color: colours.ink, minWidth: 90 },
    note: { fontSize: 14, color: colours.muted },
    count: {
      fontSize: 18,
      fontWeight: '700',
      color: colours.ink,
      minWidth: 32,
      textAlign: 'center',
    },
  }),
);
