// Form controls of the native wizard and catalog.
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { t } from '@furniture-builder/i18n';
import { Button } from './Button';
import { themed } from './theme';
import { useAnnounceChange } from './useAnnounce';

export function Head({ children }: { children: ReactNode }) {
  const { styles } = useForm();
  return (
    <Text accessibilityRole="header" style={styles.head}>
      {children}
    </Text>
  );
}

export function Note({ children, tone }: { children: ReactNode; tone?: 'error' | 'warning' }) {
  const { styles } = useForm();
  return (
    <Text
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      style={[styles.note, tone === 'error' && styles.error, tone === 'warning' && styles.warning]}
    >
      {children}
    </Text>
  );
}

/** A picture made by the shared model (`snapshotSvg`); `label` says what it shows, none hides it. */
export function Picture({ svg, height, label }: { svg: string; height: number; label?: string }) {
  return (
    <View
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
      accessibilityElementsHidden={!label}
      importantForAccessibility={label ? 'yes' : 'no-hide-descendants'}
    >
      <SvgXml xml={svg} width="100%" height={height} />
    </View>
  );
}

interface Choice<V> {
  value: V;
  label: string;
  help?: string;
}

/** One of several, as radio buttons; an option's help shows under its label. */
export function Choices<V extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string | undefined;
  options: Choice<V>[];
  onChange: (v: V) => void;
}) {
  const { colours, styles } = useForm();
  const tall = options.some((o) => o.help);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={tall ? styles.column : styles.row}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityLabel={[label, o.label, o.help].filter(Boolean).join(', ')}
              accessibilityState={{ checked: on }}
              onPress={() => onChange(o.value)}
              android_ripple={{ color: colours.line }}
              style={({ pressed }) => [styles.choice, on && styles.on, pressed && styles.pressed]}
            >
              <Text style={[styles.choiceText, on && styles.textOn]}>{o.label}</Text>
              {!!o.help && <Text style={[styles.note, on && styles.textOn]}>{o.help}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function TextField({
  label,
  value,
  onChange,
  multiline,
  numeric,
  invalid,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  multiline?: boolean;
  numeric?: boolean;
  invalid?: boolean;
}) {
  const { colours, styles } = useForm();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        keyboardType={numeric ? 'number-pad' : 'default'}
        returnKeyType={multiline ? undefined : 'done'}
        placeholderTextColor={colours.muted}
        style={[styles.input, invalid && styles.invalid]}
      />
    </View>
  );
}

/** A whole-number field: every entry is handed on, so a bad one shows as a problem instead of vanishing. */
export function NumberField(props: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  invalid?: boolean;
}) {
  const [text, setText] = useState(props.value);
  const [seen, setSeen] = useState(props.value);
  // A new value from outside (a card, the defaults) replaces the typed text.
  if (seen !== props.value) {
    setSeen(props.value);
    setText(props.value);
  }
  return (
    <TextField
      label={props.label}
      value={text}
      numeric
      invalid={props.invalid}
      onChange={(next) => {
        setText(next);
        setSeen(next.trim() !== '' && Number.isFinite(Number(next)) ? String(Number(next)) : next);
        props.onChange(next);
      }}
    />
  );
}

export function Stepper(props: {
  label: string;
  /** What a screen reader says, when the label alone does not tell which. */
  name?: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  const { styles } = useForm();
  const name = props.name ?? props.label;
  useAnnounceChange(`${name}: ${props.value}`);
  return (
    <View style={styles.stepper}>
      <Text style={[styles.label, styles.grow]}>{props.label}</Text>
      <Button
        label="−"
        name={t('Fewer: {name}', { name })}
        disabled={props.value <= props.min}
        onPress={() => props.onChange(props.value - 1)}
      />
      <Text
        accessibilityLabel={`${name}: ${props.value}`}
        accessibilityLiveRegion="polite"
        style={styles.count}
      >
        {props.value}
      </Text>
      <Button
        label="+"
        name={t('More: {name}', { name })}
        disabled={props.value >= props.max}
        onPress={() => props.onChange(props.value + 1)}
      />
    </View>
  );
}

export const useForm = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    fill: { flex: 1 },
    list: { padding: 16, gap: 10 },
    head: { fontSize: 17, fontWeight: '700', color: colours.ink, marginTop: 8 },
    note: { fontSize: 14, color: colours.muted },
    error: { color: colours.error },
    warning: { color: colours.warn },
    field: { gap: 4 },
    label: { fontSize: 14, color: colours.muted },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
    column: { gap: 8 },
    grow: { flex: 1 },
    choice: {
      minHeight: 48,
      minWidth: 48,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      backgroundColor: colours.card,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    on: { backgroundColor: colours.primary, borderColor: colours.primary },
    textOn: { color: colours.onPrimary },
    pressed: { opacity: 0.7 },
    choiceText: { fontSize: 15, color: colours.ink },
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
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    count: { minWidth: 32, textAlign: 'center', fontSize: 17, color: colours.ink },
    card: { backgroundColor: colours.card, borderRadius: 12, padding: 14, gap: 6 },
    name: { fontSize: 17, fontWeight: '600', color: colours.ink },
    preview: { backgroundColor: colours.page, paddingBottom: 6, gap: 4 },
  }),
}));
