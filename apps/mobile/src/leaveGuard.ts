// A screen with changes it has not saved says so here, and leaving it asks first (ADR-326). Several parts of one screen
// may each say so; leaving asks once.
import { t } from '@furniture-builder/i18n';
import { useEffect } from 'react';
import { Alert } from 'react-native';

const unsaved = new Set<{ message: string }>();

/** `message`: the question to ask while there are unsaved changes, else undefined. */
export function useUnsaved(message: string | undefined): void {
  useEffect(() => {
    if (!message) return;
    const entry = { message };
    unsaved.add(entry);
    return () => {
      unsaved.delete(entry);
    };
  }, [message]);
}

export function leave(go: () => void): void {
  const [first] = unsaved;
  if (!first) return go();
  Alert.alert(first.message, undefined, [
    { text: t('Cancel'), style: 'cancel' },
    {
      text: t('Discard'),
      style: 'destructive',
      onPress: () => {
        unsaved.clear();
        go();
      },
    },
  ]);
}
