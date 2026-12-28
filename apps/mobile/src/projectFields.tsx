// ADR-326: the small controls the project screens share.
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from './Button';
import { useUnsaved } from './leaveGuard';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** A native confirm; `run` only on the destructive choice. */
export function confirm(message: string, label: string, run: () => void) {
  Alert.alert(message, undefined, [
    { text: t('Cancel'), style: 'cancel' },
    { text: label, style: 'destructive', onPress: run },
  ]);
}

// Positions may be negative: iOS's number pad has no minus sign.
const NUMBERS = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric';

/** A text answer, kept as typed. */
export function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  numeric?: boolean;
  placeholder?: string;
}) {
  const { colours, styles } = useFieldTheme();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        accessibilityLabel={props.label}
        value={props.value}
        onChangeText={props.onChange}
        keyboardType={props.numeric ? NUMBERS : 'default'}
        returnKeyType="done"
        placeholder={props.placeholder}
        placeholderTextColor={colours.muted}
        style={styles.input}
      />
    </View>
  );
}

/** A whole number applied when its field is left; anything else is refused with the reason, never rounded. */
export function NumberField(props: {
  label: string;
  /** What it belongs to, said before the label where the same labels repeat. */
  of?: string;
  value: number;
  onSet: (v: number) => void;
}) {
  const { styles } = useFieldTheme();
  const [refused, setRefused] = useState<{ message: string }>();
  useAnnounce(refused?.message ?? '', refused);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        // A new value from the model replaces the typed text.
        key={props.value}
        accessibilityLabel={props.of ? `${props.of}: ${props.label}` : props.label}
        defaultValue={String(props.value)}
        keyboardType={NUMBERS}
        returnKeyType="done"
        selectTextOnFocus
        onEndEditing={(e) => {
          const text = e.nativeEvent.text.trim();
          const v = Number(text);
          if (text === '' || !Number.isInteger(v))
            return setRefused({
              message: t('{field}: enter a whole number of mm', { field: props.label }),
            });
          setRefused(undefined);
          if (v !== props.value) props.onSet(v);
        }}
        style={[styles.input, refused && styles.invalid]}
      />
      {refused && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {refused.message}
        </Text>
      )}
    </View>
  );
}

/**
 * A typed value that may be empty, saved by its button. `onSave` gets the trimmed text and answers false when it cannot
 * be saved; `problem` is then shown. Leaving with unsaved text asks first.
 */
export function SaveField(props: {
  label: string;
  of?: string;
  value: string;
  onSave: (text: string) => boolean;
  problem: string;
  numeric?: boolean;
  placeholder?: string;
}) {
  const { styles } = useFieldTheme();
  // The typed text belongs to the value it was typed over: a new value from the model replaces it.
  const [typed, setTyped] = useState({ over: props.value, text: props.value });
  const [bad, setBad] = useState<{ message: string }>();
  if (typed.over !== props.value) setTyped({ over: props.value, text: props.value });
  const text = typed.over === props.value ? typed.text : props.value;
  const changed = text.trim() !== props.value;
  useUnsaved(changed ? t('Discard what you typed?') : undefined);
  useAnnounce(bad?.message ?? '', bad);
  const label = props.of ? `${props.of}: ${props.label}` : props.label;
  return (
    <View style={styles.wrap}>
      <Field
        label={props.label}
        value={text}
        placeholder={props.placeholder}
        numeric={props.numeric}
        onChange={(v) => {
          setTyped({ over: props.value, text: v });
          setBad(undefined);
        }}
      />
      <Button
        label={t('Save')}
        name={`${t('Save')}: ${label}`}
        disabled={!changed}
        onPress={() => setBad(props.onSave(text.trim()) ? undefined : { message: props.problem })}
      />
      {bad && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {bad.message}
        </Text>
      )}
    </View>
  );
}

/** One of several, as a row of buttons. */
export function Choice<T extends string>(props: {
  label: string;
  of?: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const { styles } = useFieldTheme();
  return (
    <View style={styles.choice}>
      <Text style={styles.label}>{props.label}</Text>
      <View style={styles.wrap}>
        {props.options.map((o) => (
          <Button
            key={o.value}
            label={o.label}
            name={`${props.of ? `${props.of}: ` : ''}${props.label}: ${o.label}`}
            on={o.value === props.value}
            onPress={() => props.onChange(o.value)}
          />
        ))}
      </View>
    </View>
  );
}

/** A name being typed, with Save and Cancel. */
export function NameForm(props: {
  label: string;
  initial: string;
  save: string;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(props.initial);
  const [empty, setEmpty] = useState<{ message: string }>();
  useAnnounce(empty?.message ?? '', empty);
  const { styles } = useFieldTheme();
  const save = () =>
    name.trim() ? props.onSave(name.trim()) : setEmpty({ message: t('Enter a name') });
  return (
    <View style={styles.wrap}>
      <Field
        label={props.label}
        value={name}
        onChange={(v) => {
          setName(v);
          setEmpty(undefined);
        }}
      />
      <Button label={props.save} onPress={save} />
      <Button label={t('Cancel')} onPress={props.onCancel} />
      {empty && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {empty.message}
        </Text>
      )}
    </View>
  );
}

const useFieldTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    field: { flexGrow: 1, flexBasis: 140 },
    label: { fontSize: 12, color: colours.muted, marginBottom: 2 },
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
    invalid: { borderColor: colours.error },
    error: { width: '100%', fontSize: 13, color: colours.error, marginTop: 4 },
    choice: { width: '100%' },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' },
  }),
}));

/** The cards, rows and headings of the project screens. */
export const useProjectTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    fill: { flex: 1 },
    content: { padding: 16, gap: 10 },
    bar: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingHorizontal: 16,
      paddingBottom: 8,
    },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' },
    card: {
      backgroundColor: colours.card,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: colours.card,
      padding: 12,
      gap: 8,
    },
    on: { borderColor: colours.accent },
    head: { fontSize: 15, color: colours.muted },
    name: { fontSize: 18, fontWeight: '600', color: colours.ink },
    note: { fontSize: 14, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
    warning: { fontSize: 14, color: colours.warn },
  }),
}));
