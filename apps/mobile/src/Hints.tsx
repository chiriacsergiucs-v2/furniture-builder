// First-run hints (ADR-289, ADR-312): three steps, once per device, skippable.
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { phone } from './device';
import { themed } from './theme';
import { useAnnounce } from './useAnnounce';
import { useReducedMotion } from './useReducedMotion';

const KEY = 'hints-done';

export function Hints() {
  const { styles } = useTheme();
  const [step, setStep] = useState(() => (phone.setting(KEY) === 'yes' ? -1 : 0));
  const steps: [string, string][] = [
    [t('Your pieces'), t('Open a saved piece on Pieces, or start a new one from a template.')],
    [
      t('Tap to select'),
      t(
        'On Drawing, tap a space to choose it, then change what goes in it. Undo takes a change back.',
      ),
    ],
    [
      t('More'),
      t(
        'Projects, the catalog, printing and backups are under More. Everything stays on this phone.',
      ),
    ],
  ];
  const at = steps[step];
  const reduced = useReducedMotion();
  useAnnounce(at ? at.join('. ') : '', step, true);
  if (!at) return null;
  const finish = () => {
    // Not saved: shown again next time.
    phone.saveSetting(KEY, 'yes');
    setStep(-1);
  };
  return (
    <Modal transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={finish}>
      <View style={styles.back}>
        <View style={styles.card} accessibilityViewIsModal>
          <Text style={styles.note}>{t('Step {i} of {n}', { i: step + 1, n: steps.length })}</Text>
          <Text accessibilityRole="header" style={styles.head}>
            {at[0]}
          </Text>
          <Text style={styles.text}>{at[1]}</Text>
          <View style={styles.row}>
            <Button label={t('Skip')} onPress={finish} />
            <Button
              label={step < steps.length - 1 ? t('Next') : t('Start')}
              on
              onPress={() => (step < steps.length - 1 ? setStep(step + 1) : finish())}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useTheme = themed((colours) => ({
  styles: StyleSheet.create({
    back: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008', padding: 16 },
    card: { backgroundColor: colours.card, borderRadius: 12, padding: 16, gap: 8 },
    note: { fontSize: 13, color: colours.muted },
    head: { fontSize: 18, fontWeight: '700', color: colours.ink },
    text: { fontSize: 15, color: colours.ink },
    row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  }),
}));
