import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Share, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Design } from '@furniture-builder/core/types';
import { Button } from './Button';
import { designCode, readCode } from './codes';
import { phone } from './device';
import { held, type ImportedDoc } from './importDoc';
import { redrawn } from './redraw';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';

/** Open from code, and share the open piece as a code (ADR-124). Nothing is sent by the app itself (ADR-002). */
export function ShareCodes(props: {
  design: Design;
  /** Save and open what the code holds; false when it could not be saved. */
  onImport: (read: ImportedDoc) => boolean;
}) {
  const { colours, styles } = useTheme();
  // The pasted text; undefined while the field is closed.
  const [text, setText] = useState<string>();
  const [error, setError] = useState<{ message: string }>();
  const [busy, setBusy] = useState(false);
  useAnnounce(error?.message ?? '', error);
  const close = () => {
    setText(undefined);
    setError(undefined);
  };
  const open = async () => {
    setBusy(true);
    setError(undefined);
    const read = await readCode(text ?? '', held(phone));
    setBusy(false);
    if (!read.ok) return setError({ message: read.error });
    if (!props.onImport(await redrawn(read)))
      return setError({ message: t('That file could not be saved on this device.') });
    close();
  };
  const share = async () => {
    setError(undefined);
    try {
      await Share.share({ message: await designCode(props.design) });
    } catch {
      setError({ message: t('The code could not be shared.') });
    }
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {text === undefined && <Button label={t('Open from code')} onPress={() => setText('')} />}
        <Button
          label={t('Share code')}
          name={`${t('Share code')}: ${tr(props.design.name)}`}
          onPress={() => void share()}
        />
      </View>
      {text !== undefined && (
        <>
          <TextInput
            accessibilityLabel={t('Code or link')}
            placeholder={t('Code or link')}
            placeholderTextColor={colours.muted}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            multiline
            value={text}
            onChangeText={(next) => {
              setText(next);
              setError(undefined);
            }}
            style={styles.input}
          />
          <View style={styles.row}>
            <Button label={t('Open')} disabled={busy || !text.trim()} onPress={() => void open()} />
            <Button label={t('Cancel')} onPress={close} />
          </View>
        </>
      )}
      {error && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.error}>
          {error.message}
        </Text>
      )}
    </View>
  );
}

const useTheme = themed((colours) => ({
  colours,
  styles: StyleSheet.create({
    wrap: { paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    input: {
      minHeight: 96,
      maxHeight: 160,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colours.control,
      padding: 10,
      fontSize: 14,
      textAlignVertical: 'top',
      color: colours.ink,
    },
    error: { fontSize: 14, color: colours.error },
  }),
}));
