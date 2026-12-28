// A screen with changes it has not saved says so here, and leaving it asks first (ADR-326).
import { t } from '@furniture-builder/i18n';
import { useEffect } from 'react';
import { Alert } from 'react-native';

let warning: string | undefined;

/** `message`: the question to ask while there are unsaved changes, else undefined. */
export function useUnsaved(message: string | undefined): void {
  useEffect(() => {
    warning = message;
    return () => {
      warning = undefined;
    };
  }, [message]);
}

export function leave(go: () => void): void {
  if (!warning) return go();
  Alert.alert(warning, undefined, [
    { text: t('Cancel'), style: 'cancel' },
    {
      text: t('Discard'),
      style: 'destructive',
      onPress: () => {
        warning = undefined;
        go();
      },
    },
  ]);
}
