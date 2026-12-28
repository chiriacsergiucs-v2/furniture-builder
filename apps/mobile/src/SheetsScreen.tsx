// More › Sheet layouts (ADR-326): the boards of the open piece or a saved project laid out on sheets, with their
// leftover pieces.
import { t } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import {
  orphanLeftovers,
  projectLeftoversOf,
  type Project,
} from '@furniture-builder/core/projectDoc';
import type { Leftover } from '@furniture-builder/core/types';
import { boughtRows } from '@furniture-builder/core/cutlist';
import { withoutRunParts } from '@furniture-builder/core/shopping';
import { StyleSheet, Text, View } from 'react-native';
import { phone } from './device';
import { Diagnostics } from './Diagnostics';
import { LeftoverEditor, type LeftoverChange } from './LeftoverEditor';
import { designLeftovers, moveLeftovers, projectLeftovers } from './leftovers';
import { outputData } from './outputData';
import { useBought } from './useBought';
import type { PlaceProps } from './places';
import type { Change } from './projectEdit';
import { Sheets } from './Sheets';
import { readPriceRows } from './storedPrices';
import { SubjectPicker, useSubject } from './SubjectPicker';
import { themed } from './theme';
import { ErrorText } from './ErrorText';

export default function SheetsScreen({ design, update, reload }: PlaceProps) {
  const styles = useStyles();
  const picker = useSubject(design);
  const [fasteners] = useState(() => readPriceRows(phone.priceRows()).fasteners);
  const data = useMemo(() => outputData(picker.subject, fasteners), [picker.subject, fasteners]);
  // Bought run parts take no sheet; they are named under the sheets to buy (G-759).
  const { bought, ready } = useBought(data);
  const input = useMemo(
    () =>
      data.blocked || !ready
        ? undefined
        : { jobs: data.jobs(bought), rows: withoutRunParts(data.cutRows, bought) },
    [data, bought, ready],
  );
  const { project } = data;
  const laidOut = new Set(input?.jobs.map((j) => j.materialId));
  const boards = data.materials.filter((m) => laidOut.has(m.id));
  /** What each change replaced, for Undo; kept with the piece or project it belongs to. */
  const [past, setPast] = useState<{ id: string; back: () => void; design?: typeof design }[]>([]);
  const id = project?.id ?? design.id;
  const mine = past.filter((x) => x.id === id);

  const [unkept, setUnkept] = useState(false);
  const saveProject = (next: Project) => {
    setUnkept(!picker.save(next));
    reload();
  };
  const changed = (back: () => void) => setPast((all) => [...all, { id, back }]);
  const projectChange = (c: Change): LeftoverChange => {
    if (!c.ok) return c.errors.join(' ');
    if (project && c.project !== project) {
      saveProject(c.project);
      changed(() => saveProject({ ...project, updatedAt: new Date().toISOString() }));
    }
  };
  const save = (materialId: string, list: Leftover[]): LeftoverChange => {
    if (project) return projectChange(projectLeftovers(project, materialId, list));
    const next = designLeftovers(design, materialId, list);
    if (!next.ok) return next.error;
    update(next.design);
    setPast((all) => [...all, { id, back: () => {}, design }]);
  };
  const undo = () => {
    const last = mine.at(-1);
    if (!last) return;
    // The current `update`, so the app's own history stays whole.
    if (last.design) update(last.design);
    else last.back();
    setPast((all) => all.filter((x) => x !== last));
  };

  return (
    <Sheets
      input={input}
      materials={data.materials}
      notCut={boughtRows(data.cutRows, bought)}
      header={
        <View style={styles.top}>
          <SubjectPicker picker={picker} />
          {data.blocked && (
            <ErrorText>{t('Fix the errors before sheets can be laid out.')}</ErrorText>
          )}
          <Diagnostics model={data.model} />
          {!ready && <Text style={styles.note}>{t('Loading seller products…')}</Text>}
          {unkept && <ErrorText>{t('The version could not be saved on this device.')}</ErrorText>}
          {!data.blocked && (
            <LeftoverEditor
              key={id}
              boards={boards}
              project={!!project}
              listOf={(m) => (project ? projectLeftoversOf(project, m.id) : (m.leftovers ?? []))}
              orphans={
                project
                  ? orphanLeftovers(
                      project,
                      data.materials.map((m) => m.id),
                    )
                  : []
              }
              save={save}
              move={(from, to) =>
                project ? projectChange(moveLeftovers(project, from, to)) : undefined
              }
              undo={mine.length ? undo : undefined}
            />
          )}
        </View>
      }
    />
  );
}

const useStyles = themed((colours) =>
  StyleSheet.create({
    top: { padding: 16, gap: 10 },
    note: { fontSize: 13, color: colours.muted },
    error: { fontSize: 14, color: colours.error },
  }),
);
