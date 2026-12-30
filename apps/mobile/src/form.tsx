// ADR-326: the parts the More places are built from.
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { Button } from './Button';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

export function Page({ children }: { children: ReactNode }) {
  const { styles } = useTheme();
  return (
    <ScrollView
      style={styles.fill}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Heading({ children }: { children: ReactNode }) {
  const { styles } = useTheme();
  return (
    <Text accessibilityRole="header" style={styles.heading}>
      {children}
    </Text>
  );
}

export function Note({ children }: { children: ReactNode }) {
  const { styles } = useTheme();
  return <Text style={styles.note}>{children}</Text>;
}

export function Line({ children }: { children: ReactNode }) {
  const { styles } = useTheme();
  return <Text style={styles.line}>{children}</Text>;
}

export function Row({ children }: { children: ReactNode }) {
  const { styles } = useTheme();
  return <View style={styles.row}>{children}</View>;
}

/** A message that is also read out. */
export function Status({ text, error }: { text?: string; error?: boolean }) {
  const { styles } = useTheme();
  // Announced by hand on every platform: a live region mounted with its text may stay silent.
  useAnnounce(text ?? '', undefined, true);
  if (!text) return null;
  return (
    <Text
      accessibilityRole={error ? 'alert' : undefined}
      style={[styles.line, error && styles.error]}
    >
      {text}
    </Text>
  );
}

export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const { colours, styles } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={styles.note}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colours.muted}
        {...props}
        style={[styles.input, props.multiline && styles.tall]}
      />
    </View>
  );
}

/** A value that applies when its field is left. Give it a `key` of the stored value, so a new one replaces the text. */
export function Commit(props: {
  label: string;
  value: string;
  number?: boolean;
  onCommit: (text: string) => void;
}) {
  const [text, setText] = useState(props.value);
  return (
    <Input
      label={props.label}
      value={text}
      onChangeText={setText}
      keyboardType={props.number ? 'number-pad' : 'default'}
      returnKeyType="done"
      onEndEditing={() => {
        if (text !== props.value) props.onCommit(text);
      }}
    />
  );
}

/** One of a few values. */
export function Choice<T extends string | number>(props: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { styles } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={styles.note}>{props.label}</Text>
      <View style={styles.row}>
        {props.options.map((o) => (
          <Button
            key={o.value}
            label={o.label}
            name={`${props.label}: ${o.label}`}
            on={o.value === props.value}
            onPress={() => props.onChange(o.value)}
          />
        ))}
      </View>
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    fill: { flex: 1 },
    page: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
    heading: { fontSize: 18, fontWeight: '700', color: colours.ink, marginTop: 10 },
    note: { fontSize: 13, color: colours.muted },
    line: { fontSize: 15, color: colours.ink },
    error: { color: colours.error },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
    field: { gap: 4 },
    input: {
      minHeight: 48,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
      paddingHorizontal: 10,
      fontSize: 16,
      color: colours.ink,
    },
    tall: { minHeight: 96, paddingVertical: 10, textAlignVertical: 'top' },
  }),
}));
