// ADR-326: template design mode (ADR-195): one variant's design opened in the editor. It is held here only, so
// nothing is saved as a piece; "Save to template" hands it back.
import { upgradeDesign } from '@furniture-builder/core/design';
import type { LocalTemplate } from '@furniture-builder/core/catalog/local';
import type { Design } from '@furniture-builder/core/types';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { useCommitted } from './commitFirst';
import { StyleSheet, View } from 'react-native';
import { Button } from './Button';
import { DesignEditor } from './DesignEditor';
import { Choice, Note, Page } from './form';
import { useUnsaved } from './leaveGuard';
import { PieceSettings } from './SettingsPlace';

export function TemplateDesign({
  template,
  variantId,
  onSave,
  onCancel,
}: {
  template: LocalTemplate;
  variantId: string;
  onSave: (design: Design) => void;
  /** Asks first when there are changes. */
  onCancel: () => void;
}) {
  const variant = template.family.variants.find((v) => v.id === variantId)!;
  const [start] = useState(() => upgradeDesign(structuredClone(variant.design!)));
  const [open, setOpen] = useState<{ design: Design; past: Design[]; future: Design[] }>({
    design: start,
    past: [],
    future: [],
  });
  const [view, setView] = useState<'drawing' | 'settings'>('drawing');
  const { design } = open;
  const changed = JSON.stringify(design) !== JSON.stringify(start);
  useUnsaved(changed ? t('Discard the changes to this design?') : undefined);

  const save = useCommitted(() => onSave(design));
  const cancel = useCommitted(onCancel);
  const show = useCommitted(setView);
  const store = (next: Design) => {
    setOpen({
      design: { ...next, updatedAt: new Date().toISOString() },
      past: [...open.past, design],
      future: [],
    });
  };
  // The editor has already stamped what it hands back.
  const edited = (next: Design) =>
    setOpen({ design: next, past: [...open.past, design], future: [] });
  const undo = () => {
    const earlier = open.past.at(-1);
    if (earlier)
      setOpen({ design: earlier, past: open.past.slice(0, -1), future: [design, ...open.future] });
  };
  const redo = () => {
    const [later, ...future] = open.future;
    if (later) setOpen({ design: later, past: [...open.past, design], future });
  };

  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <Note>{`${tr(template.family.name)} · ${tr(variant.name)}`}</Note>
        <View style={styles.row}>
          <Button label={t('Save to template')} onPress={() => save()} />
          <Button label={t('Cancel')} onPress={() => cancel()} />
        </View>
        <Choice<'drawing' | 'settings'>
          label={t('Editing')}
          value={view}
          options={[
            { value: 'drawing', label: t('Drawing') },
            { value: 'settings', label: t('Settings') },
          ]}
          onChange={(v) => show(v)}
        />
      </View>
      {view === 'drawing' ? (
        <DesignEditor
          design={design}
          update={edited}
          undo={undo}
          redo={redo}
          canUndo={open.past.length > 0}
          canRedo={open.future.length > 0}
        />
      ) : (
        <Page>
          <PieceSettings design={design} update={store} />
        </Page>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { paddingHorizontal: 16, paddingBottom: 8, gap: 6 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
