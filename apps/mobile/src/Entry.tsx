// A typed value that applies when its field is left (ADR-326). What is typed and not applied is asked about on leaving.
import { t } from '@furniture-builder/i18n';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { useUnsaved } from './leaveGuard';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

export function Entry(props: {
  label: string;
  /** What a screen reader says, when the same labels repeat. */
  name?: string;
  value: string;
  onCommit: (text: string) => void;
  /** Called when the field is left with the stored value in it. */
  onUnchanged?: () => void;
  onFocus?: () => void;
  errors?: string[];
  hint?: string;
  disabled?: boolean;
  decimal?: boolean;
  testID?: string;
  /** A new number asks the field to take the focus. */
  focus?: number;
}) {
  const { colours, styles } = useTheme();
  const input = useRef<TextInputInstance>(null);
  // The typed text belongs to the value it was typed over: a new value from the model replaces it.
  const [typed, setTyped] = useState({ over: props.value, text: props.value });
  if (typed.over !== props.value) setTyped({ over: props.value, text: props.value });
  const text = typed.over === props.value ? typed.text : props.value;
  useUnsaved(text !== props.value ? t('Discard what you typed?') : undefined);
  useEffect(() => {
    if (props.focus) input.current?.focus();
  }, [props.focus]);
  const failed = props.errors?.length;
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        ref={input}
        accessibilityLabel={props.name ?? props.label}
        testID={props.testID}
        value={text}
        editable={!props.disabled}
        keyboardType={
          props.decimal ? (Platform.OS === 'ios' ? 'decimal-pad' : 'numeric') : 'number-pad'
        }
        returnKeyType="done"
        selectTextOnFocus
        placeholderTextColor={colours.muted}
        onChangeText={(v) => setTyped({ over: props.value, text: v })}
        onFocus={props.onFocus}
        onEndEditing={() => {
          if (text !== props.value) props.onCommit(text);
          else props.onUnchanged?.();
        }}
        style={[styles.input, !!failed && styles.invalid, props.disabled && styles.off]}
      />
      {props.hint && <Text style={styles.label}>{props.hint}</Text>}
      {props.errors?.map((message) => (
        <Text
          key={message}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={styles.error}
        >
          {message}
        </Text>
      ))}
    </View>
  );
}

/** A number within the web field's limits; anything else is refused with the reason, never clamped (ADR-008). */
export function NumberEntry(props: {
  label: string;
  name?: string;
  value: number;
  min: number;
  max: number;
  /** A share of a split: more than 0, under 1000, decimals allowed. */
  share?: boolean;
  disabled?: boolean;
  hint?: string;
  focus?: number;
  onSet: (v: number) => void;
}) {
  const [refused, setRefused] = useState<{ message: string }>();
  useAnnounce(refused?.message ?? '', refused);
  return (
    <Entry
      label={props.label}
      name={props.name}
      value={String(props.value)}
      decimal={props.share}
      disabled={props.disabled}
      hint={props.hint}
      focus={props.focus}
      errors={refused && [refused.message]}
      onUnchanged={() => setRefused(undefined)}
      onCommit={(text) => {
        const v = text.trim() === '' ? NaN : Number(text.trim().replace(',', '.'));
        const ok = props.share
          ? Number.isFinite(v) && v > 0 && v < 1000
          : Number.isInteger(v) && v >= props.min && v <= props.max;
        if (!ok)
          return setRefused({
            message: props.share
              ? t('Enter a finite share greater than 0 and less than 1000.')
              : t('{field}: enter a whole number from {min} to {max}', {
                  field: props.label,
                  min: props.min,
                  max: props.max,
                }),
          });
        setRefused(undefined);
        props.onSet(v);
      }}
    />
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    field: { flexGrow: 1, flexBasis: 100 },
    label: { fontSize: 13, color: colours.muted, marginBottom: 2 },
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
    off: { opacity: 0.5 },
    error: { fontSize: 13, color: colours.error, marginTop: 4 },
  }),
}));
