// The project's problems with "Select it" and previewed repairs (ADR-071): computed in the core, smallest move first.
// Nothing changes until Apply, which is one undo step, and no diagnostic is hidden or softened (ADR-008).
import type { Project } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import {
  applicable,
  mayRepair,
  repairsFor,
  sameProblem,
  type Repair,
} from '@furniture-builder/core/repairs';
import type { Diagnostic } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from './Button';
import { commit, type Change } from './projectEdit';
import { useProjectTheme } from './projectFields';
import { useAnnounce } from './useAnnounce';

/** The problem picked in the list as it stands now, with its repairs. */
export function useProblemRepairs(project: Project, model: ProjectModel) {
  const [picked, setPicked] = useState<{ d: Diagnostic; choice: number }>();
  const found = useMemo(() => {
    const d = picked && model.diagnostics.find((e) => sameProblem(picked.d, e));
    return d ? { d, repairs: repairsFor(project, model, d) } : undefined;
  }, [picked, project, model]);
  const at = found?.repairs[picked?.choice ?? 0];
  // Only a repair that applies can be chosen (ADR-176); otherwise the first that does.
  const chosen = at && applicable(at) ? at : found?.repairs.find(applicable);
  return {
    found,
    chosen,
    open: (d: Diagnostic | undefined) => setPicked(d && { d, choice: 0 }),
    choose: (choice: number) => picked && setPicked({ ...picked, choice }),
  };
}

export function ProjectProblems(props: {
  project: Project;
  model: ProjectModel;
  problem: ReturnType<typeof useProblemRepairs>;
  change: (c: Change) => boolean;
  onSelect: (itemId: string) => void;
}) {
  const { styles } = useProjectTheme();
  const { project, model, problem, change } = props;
  const list = [...model.diagnostics].sort(
    (a, b) => Number(a.severity !== 'error') - Number(b.severity !== 'error'),
  );
  useAnnounce(
    list
      .filter((d) => d.severity === 'error')
      .map((d) => d.message)
      .join('. '),
  );
  const apply = (r: Repair) => {
    if (
      change(
        commit(project, r.project, t('Applied: {repair}. Undo puts it back.', { repair: r.label })),
      )
    )
      problem.open(undefined);
  };
  return list.map((d, i) => {
    const open = problem.found?.d === d;
    const item = d.itemIds?.[0];
    const error = d.severity === 'error';
    return (
      <View key={i} style={styles.card}>
        <Text
          accessibilityRole={error ? 'alert' : undefined}
          accessibilityLiveRegion={error ? 'polite' : undefined}
          style={error ? styles.error : styles.warning}
        >
          {d.message}
        </Text>
        <View style={styles.wrap}>
          {item !== undefined && project.items.some((x) => x.id === item) && (
            <Button
              label={t('Select it')}
              name={`${t('Select it')}: ${d.message}`}
              onPress={() => props.onSelect(item)}
            />
          )}
          {mayRepair(d) && (
            <Button
              label={t('Repairs')}
              name={`${t('Repairs')}: ${d.message}`}
              on={open}
              onPress={() => problem.open(open ? undefined : d)}
            />
          )}
        </View>
        {open && (
          <>
            <Text style={styles.note}>
              {problem.found!.repairs.length
                ? t('Repairs — the dashed outline on the plan shows the chosen one')
                : t(
                    'No repair clears this without causing another problem. Move or change the pieces yourself.',
                  )}
            </Text>
            {problem.found!.repairs.map((r, n) => (
              <View key={r.id}>
                <Button
                  label={r.label}
                  on={r === problem.chosen}
                  disabled={!!r.refused}
                  onPress={() => problem.choose(n)}
                />
                {r.refused && (
                  <Text style={styles.warning}>
                    {t('Refused: {reason}', { reason: r.refused })}
                  </Text>
                )}
              </View>
            ))}
            {problem.chosen && <Button label={t('Apply')} onPress={() => apply(problem.chosen!)} />}
          </>
        )}
      </View>
    );
  });
}
