// The piece as a tree of its spaces (ADR-268). A projection of the design, never separate state (ADR-004).
import { productRoots } from '@furniture-builder/core/design';
import type { Selection } from '@furniture-builder/core/selectPath';
import { ancestorIds, structureRows } from '@furniture-builder/core/spaceTree';
import type { Design, FurnitureModel } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from './Button';

export function StructureTree(props: {
  design: Design;
  model: FurnitureModel;
  selected: Selection;
  onSelect: (id: string | null) => void;
}) {
  const { design, selected } = props;
  // Branches the person opened or closed; the way to the selection is open unless closed by hand.
  const [byHand, setByHand] = useState<Record<string, boolean>>({});
  if (!productRoots(design.product).length) return null;
  const path =
    typeof selected === 'string' ? [...ancestorIds(design.product, selected), selected] : [];
  const open = new Set([
    ...path.filter((id) => byHand[id] !== false),
    ...Object.keys(byHand).filter((id) => byHand[id]),
  ]);
  return (
    <View style={{ gap: 6 }} accessibilityLabel={t('Whole piece tree')}>
      {structureRows(design.product, open).map((r) => {
        const box =
          r.id === null
            ? undefined
            : props.model.spaces.find((s) => s.nodeId === r.id && s.view !== 'side')?.box;
        const name = box
          ? t('{name}, {size} mm', { name: r.label, size: `${box.w} × ${box.h}` })
          : r.label;
        return (
          <View
            key={r.id ?? 'whole'}
            style={{ flexDirection: 'row', gap: 6, marginLeft: (r.depth - 1) * 16 }}
          >
            {r.id !== null && r.hasChildren && (
              <Button
                label={r.open ? '▾' : '▸'}
                name={
                  r.open
                    ? t('Close {name}', { name: r.label })
                    : t('Open {name}', { name: r.label })
                }
                onPress={() => setByHand({ ...byHand, [r.id!]: !r.open })}
              />
            )}
            <Button label={name} on={selected === r.id} onPress={() => props.onSelect(r.id)} />
          </View>
        );
      })}
    </View>
  );
}
