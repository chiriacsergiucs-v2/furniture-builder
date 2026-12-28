// ADR-326: export and import of the person's own templates as the web app's .json file.
import { t } from '@furniture-builder/i18n';
import { useRef } from 'react';
import { Alert } from 'react-native';
import { Button } from './Button';
import { phone, pickText } from './device';
import { saveFile } from './saveFile';
import {
  importTemplates,
  readTemplateFile,
  TEMPLATE_FILE,
  templateFileText,
  type Question,
} from './templateFile';

/** The question before a saved template is replaced; dismissing it keeps the saved one. */
const ask = (q: Question) =>
  new Promise<boolean>((resolve) =>
    Alert.alert(
      q.message,
      undefined,
      [
        { text: q.keep, style: 'cancel', onPress: () => resolve(false) },
        { text: q.use, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );

export function TemplateFiles({
  any,
  onDone,
}: {
  any: boolean;
  onDone: (message: string) => void;
}) {
  // One file action at a time.
  const working = useRef(false);

  const run = async (action: () => Promise<string | undefined>, failed: string) => {
    if (working.current) return;
    working.current = true;
    try {
      const message = await action();
      if (message !== undefined) onDone(message);
    } catch {
      onDone(failed);
    } finally {
      working.current = false;
    }
  };

  const exportFile = async () => {
    const text = templateFileText(phone.templates());
    const name = await saveFile(TEMPLATE_FILE, new TextEncoder().encode(text), 'application/json');
    if (name === null) return undefined;
    return name ? t('Templates saved: {name}', { name }) : t('Templates saved.');
  };

  const importFile = async () => {
    const picked = await pickText();
    if (picked.kind === 'cancelled') return undefined;
    if (picked.kind === 'too-large') return t('That file is too large to import (over 20 MB).');
    const file = readTemplateFile(picked.name, picked.text);
    if ('error' in file) return file.error;
    const { ok, kept, failed } = await importTemplates(
      file.templates,
      {
        templates: () => phone.templates(),
        usedIds: () => phone.stored().keys.templates ?? new Set<string>(),
        save: (x) => phone.saveTemplate(x),
        remove: (id) => phone.removeTemplate(id),
      },
      ask,
    );
    const done = `${t('{n|# template|# templates} imported', { n: ok })}${
      file.bad ? t(', {n} skipped (not valid)', { n: file.bad }) : ''
    }${kept ? t(', {n} kept as they were', { n: kept }) : ''}.`;
    return failed ? `${done} ${t('The template could not be saved on this phone.')}` : done;
  };

  return (
    <>
      <Button
        label={t('Export my templates')}
        disabled={!any}
        onPress={() => void run(exportFile, t('The templates could not be saved to a file.'))}
      />
      <Button
        label={t('Import templates')}
        onPress={() => void run(importFile, t('That file could not be read as a templates file.'))}
      />
    </>
  );
}
