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
import { Drawing } from './Drawing';
import type { Edit } from './edit';
import { Choice, Note, Page } from './form';
import { useUnsaved } from './leaveGuard';
import { PieceSettings } from './SettingsPlace';
import type { Problem } from './SizeFields';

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
  const [open, setOpen] = useState<{ design: Design; past: Design[] }>({ design: start, past: [] });
  const [selected, setSelected] = useState<string>();
  const [inside, setInside] = useState(false);
  const [problem, setProblem] = useState<Problem>();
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
    });
    setProblem(undefined);
  };
  const apply = (edit: Edit) => {
    if (!edit.ok) return setProblem({ field: edit.field, messages: edit.errors });
    if (JSON.stringify(edit.design.product) === JSON.stringify(design.product))
      return setProblem(undefined);
    store(edit.design);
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
        <Drawing
          design={design}
          selected={selected}
          inside={inside}
          problem={problem}
          onClear={() => setProblem(undefined)}
          canUndo={open.past.length > 0}
          onSelect={setSelected}
          onInside={() => setInside(!inside)}
          onUndo={() => {
            setOpen({ design: open.past.at(-1)!, past: open.past.slice(0, -1) });
            setProblem(undefined);
          }}
          apply={apply}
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
