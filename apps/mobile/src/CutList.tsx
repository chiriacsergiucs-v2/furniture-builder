import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { buildModel, hasErrors } from '@furniture-builder/core/build';
import {
  boardBandText,
  cutlist,
  hardwareSummary,
  type CutRow,
} from '@furniture-builder/core/cutlist';
import { applyOwned } from '@furniture-builder/core/owned';
import type { Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import {
  projectCutlist,
  projectHardware,
  projectNestingJobs,
} from '@furniture-builder/core/projectProfiles';
import type { Design, FurnitureModel, HardwareItem, Material } from '@furniture-builder/core/types';
import { Button } from './Button';
import { Diagnostics } from './Diagnostics';
import { Sheets } from './Sheets';
import { sheetInput } from './sheetLayouts';
import { themed } from './theme';

/** One row as one sentence, with units, for a screen reader. */
function spoken(row: CutRow): string {
  return [
    row.labels.map((x) => tr(x)).join(', '),
    t('{name}, {thickness} mm', { name: tr(row.materialName), thickness: row.thickness }),
    t('length {l} mm, width {w} mm, quantity {n}', {
      l: row.length,
      w: row.width,
      n: row.quantity,
    }),
    t('Banded: {l} along length, {w} along width', { l: row.edgesL, w: row.edgesW }),
    boardBandText([row]),
    row.grain ? t('grain along length') : null,
  ]
    .filter(Boolean)
    .join('. ');
}

export function CutList({ design }: { design: Design }) {
  const model = useMemo(() => buildModel(design), [design]);
  const rows = useMemo(() => cutlist(model, design.materials), [model, design.materials]);
  const hardware = useMemo(() => hardwareSummary(model), [model]);
  const layout = useMemo(
    () => ({
      input: hasErrors(model) ? undefined : sheetInput(design, model),
      materials: design.materials,
    }),
    [design, model],
  );
  return (
    <Lists
      layout={layout}
      model={model}
      rows={rows}
      hardware={hardware}
      blockedText={t('Fix these errors on Drawing before cutting.')}
    />
  );
}

/** An imported project's combined lists, as the web app's: parts already owned are not cut. Read only. */
export function ProjectCutList({ project }: { project: Project }) {
  const view = useMemo(() => {
    const built = buildProjectModel(project);
    const { cut, owned } = applyOwned(
      projectCutlist(project, built),
      project.ownedParts,
      built.materials,
    );
    const model = { ...built.model, diagnostics: built.diagnostics };
    return {
      model,
      layout: {
        input: hasErrors(model)
          ? undefined
          : { jobs: projectNestingJobs(project, cut, built.materials), rows: cut },
        materials: built.materials,
      },
      rows: cut,
      hardware: projectHardware(project, built),
      owned: owned.reduce((n, e) => n + e.owned, 0),
    };
  }, [project]);
  return (
    <Lists
      {...view}
      blockedText={t('This project has errors. Fix them in the web app before cutting.')}
    />
  );
}

function Lists({
  layout,
  model,
  rows,
  hardware,
  blockedText,
  owned = 0,
}: {
  /** What the Sheets view lays out. */
  layout: { input: ReturnType<typeof sheetInput> | undefined; materials: Material[] };
  model: FurnitureModel;
  rows: CutRow[];
  hardware: HardwareItem[];
  blockedText: string;
  owned?: number;
}) {
  const styles = useStyles();
  const total = rows.reduce((n, r) => n + r.quantity, 0);
  const blocked = model.diagnostics.some((d) => d.severity === 'error');
  const [list, setList] = useState<'parts' | 'hardware' | 'sheets'>('parts');
  const top = (
    <View style={styles.notes}>
      <View style={styles.switch}>
        <Button label={t('Cut list')} on={list === 'parts'} onPress={() => setList('parts')} />
        <Button
          label={t('Hardware')}
          on={list === 'hardware'}
          onPress={() => setList('hardware')}
        />
        <Button label={t('Sheets')} on={list === 'sheets'} onPress={() => setList('sheets')} />
      </View>
      {blocked && (
        <Text accessibilityRole="alert" style={styles.blocked}>
          {blockedText}
        </Text>
      )}
      <Diagnostics model={model} />
      {list === 'parts' && (
        <Text style={styles.note}>
          {t('{n|# part|# parts} in the cut list', { n: total })}
          {owned > 0 && ` ${t('{n} owned, not cut.', { n: owned })}`}
        </Text>
      )}
    </View>
  );
  if (list === 'sheets') return <Sheets {...layout} header={top} />;
  if (list === 'hardware')
    return (
      <FlatList
        key="hardware"
        data={hardware}
        keyExtractor={(_, i) => String(i)}
        ListHeaderComponent={top}
        ListEmptyComponent={
          <Text style={[styles.note, styles.empty]}>
            {t('No hardware needed yet. Add drawers, doors or a hanging rail.')}
          </Text>
        }
        renderItem={({ item }) => (
          <View accessible style={styles.row}>
            <View style={styles.main}>
              <Text style={styles.name}>{tr(item.label)}</Text>
              {item.sizeMm ? (
                <Text style={styles.note}>{t('{n} mm', { n: item.sizeMm })}</Text>
              ) : null}
              {item.note ? <Text style={styles.note}>{tr(item.note)}</Text> : null}
            </View>
            <Text style={[styles.size, styles.count, styles.bold]}>{item.quantity}</Text>
          </View>
        )}
      />
    );
  return (
    <FlatList
      key="parts"
      data={rows}
      keyExtractor={(_, i) => String(i)}
      ListHeaderComponent={
        <View>
          {top}
          <View style={styles.row}>
            <View style={styles.main} />
            <Text style={styles.note}>{t('Length × width, mm')}</Text>
            <Text style={[styles.note, styles.count]}>{t('Qty')}</Text>
          </View>
        </View>
      }
      renderItem={({ item }) => {
        const band = boardBandText([item]);
        return (
          <View accessible accessibilityLabel={spoken(item)} style={styles.row}>
            <View style={styles.main}>
              <Text style={styles.name}>{item.labels.map((x) => tr(x)).join(', ')}</Text>
              <Text style={styles.note}>
                {t('{name}, {thickness} mm', {
                  name: tr(item.materialName),
                  thickness: item.thickness,
                })}
              </Text>
              <Text style={styles.note}>
                {t('L{l} W{w}', { l: item.edgesL, w: item.edgesW })}
                {item.grain ? t(', grain along length') : ''}
              </Text>
              {band && <Text style={styles.note}>{band}</Text>}
            </View>
            <Text style={styles.size}>{`${item.length} × ${item.width}`}</Text>
            <Text style={[styles.size, styles.count, styles.bold]}>{item.quantity}</Text>
          </View>
        );
      }}
    />
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    notes: { paddingHorizontal: 16, paddingBottom: 8, gap: 6 },
    switch: { flexDirection: 'row', gap: 8 },
    empty: { paddingHorizontal: 16 },
    blocked: { fontSize: 15, fontWeight: '700', color: colours.error },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colours.line,
    },
    main: { flex: 1 },
    name: { fontSize: 15, color: colours.ink },
    note: { fontSize: 12, color: colours.muted },
    size: { fontSize: 15, fontVariant: ['tabular-nums'], color: colours.ink },
    count: { minWidth: 36, textAlign: 'right' },
    bold: { fontWeight: '700' },
  }),
);
