// The Settings part of an open project (ADR-326): what every piece follows (ADR-124), Save as project template and the
// kept versions (ADR-123). The rules are the shared model's.
import { useAnnounce } from './useAnnounce';
import { t, tr } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { projectBoards } from '@furniture-builder/core/finish';
import type { Project, ProjectItem, ProjectSettings } from '@furniture-builder/core/projectDoc';
import { materialKey } from '@furniture-builder/core/projectModel';
import {
  follows,
  SETTING_KEYS,
  SETTING_LABEL,
  settingSource,
  settingText,
  type SettingKey,
} from '@furniture-builder/core/projectSettings';
import { RAIL_GAP_MAX, railGapOf } from '@furniture-builder/core/railGap';
import type { FrontStyle, Handle } from '@furniture-builder/core/types';
import { Button } from './Button';
import { MaterialForm } from './MaterialForm';
import { commit, followSetting, setSetting, type Change } from './projectEdit';
import { Fold } from './SettingsFields';
import { Choice, NumberField, useProjectTheme } from './projectFields';
import { ProjectRules } from './ProjectRules';
import { ProjectHistory } from './ProjectHistory';
import { SaveAsTemplate } from './ProjectTemplates';

const HANDLES: Record<string, Handle | null> = {
  bar: { kind: 'bar' },
  knob: { kind: 'knob' },
  push: { kind: 'push' },
  none: null,
};

export function ProjectSettingsTab(props: { project: Project; change: (c: Change) => boolean }) {
  const { styles } = useProjectTheme();
  const { project, change } = props;
  const [said, setSaid] = useState('');
  useAnnounce(said);
  const s: ProjectSettings = project.settings ?? {};
  const boards = projectBoards(project);
  const apply = (key: SettingKey, value: ProjectSettings[SettingKey] | undefined) => {
    const res = setSetting(project, key, value);
    // A refusal (a size-locked piece) is said by the editor's notice.
    if (!change(res.change)) return setSaid('');
    const setting = SETTING_LABEL[key];
    setSaid(
      value === undefined
        ? t('{setting}: not set. Pieces keep what they have.', { setting })
        : res.applied
          ? t('{setting}: applied to {n|# piece|# pieces}.', { setting, n: res.applied })
          : t('{setting}: no piece follows it.', { setting }),
    );
  };
  const board = (key: 'body' | 'front' | 'back') => (
    <Choice
      label={SETTING_LABEL[key]}
      value={s[key] ? materialKey(s[key]) : ''}
      onChange={(v) =>
        apply(
          key,
          boards.find((b) => materialKey(b) === v),
        )
      }
      options={[
        { value: '', label: t('Not set') },
        // A set board no piece uses any more stays in the list, so it is shown as chosen.
        ...[
          ...boards,
          ...(s[key] && !boards.some((b) => materialKey(b) === materialKey(s[key]!))
            ? [s[key]!]
            : []),
        ].map((b) => ({
          value: materialKey(b),
          label: t('{name} {t} mm', { name: tr(b.name), t: b.thickness }),
        })),
      ]}
    />
  );
  return (
    <>
      <Text accessibilityRole="header" style={styles.head}>
        {t('Project settings')}
      </Text>
      <Text style={styles.note}>
        {t(
          "Every piece follows these while its own value is the project's. A piece changed on its own keeps its value; its card offers Follow project.",
        )}
      </Text>
      {board('body')}
      {board('front')}
      {board('back')}
      <Choice
        label={SETTING_LABEL.handle}
        value={s.handle === undefined ? '' : s.handle === null ? 'none' : s.handle.kind}
        onChange={(v) => apply('handle', v === '' ? undefined : HANDLES[v])}
        options={[
          { value: '', label: t('Not set') },
          { value: 'bar', label: t('Bar handle') },
          { value: 'knob', label: t('Knob handle') },
          { value: 'push', label: t('Push-to-open') },
          { value: 'none', label: t('No handle') },
        ]}
      />
      <Choice<'' | FrontStyle>
        label={SETTING_LABEL.frontStyle}
        value={s.frontStyle ?? ''}
        onChange={(v) => apply('frontStyle', v === '' ? undefined : v)}
        options={[
          { value: '', label: t('Not set') },
          { value: 'overlay', label: t('Overlay') },
          { value: 'half', label: t('Half overlay') },
          { value: 'inset', label: t('Inset') },
        ]}
      />
      <Button
        label={t('Same plinth height for every piece')}
        toggle
        on={s.plinthHeight !== undefined}
        onPress={() => apply('plinthHeight', s.plinthHeight === undefined ? 100 : undefined)}
      />
      {s.plinthHeight !== undefined && (
        <NumberField
          label={SETTING_LABEL.plinthHeight}
          value={s.plinthHeight}
          onSet={(v) =>
            v >= 0 && v <= 500
              ? apply('plinthHeight', v)
              : change({ ok: false, errors: [t('Whole number from 0 to {max}.', { max: 500 })] })
          }
        />
      )}
      <NumberField
        label={SETTING_LABEL.railGap}
        value={railGapOf(s)}
        onSet={(v) =>
          v >= 0 && v <= RAIL_GAP_MAX
            ? apply('railGap', v)
            : change({
                ok: false,
                errors: [t('Whole number from 0 to {max}.', { max: RAIL_GAP_MAX })],
              })
        }
      />
      <Text style={styles.note}>
        {t('Wall-hung pieces get their back set in by this much, for the wall rail.')}
      </Text>
      {!!said && (
        <Text accessibilityLiveRegion="polite" style={styles.note}>
          {said}
        </Text>
      )}
      <NumberField
        label={t('Saw cut (kerf) for this project')}
        value={project.cutting?.kerf ?? 4}
        onSet={(kerf) =>
          kerf >= 0 && kerf <= 20
            ? change(commit(project, { ...project, cutting: { kerf } }))
            : change({ ok: false, errors: [t('Whole number from 0 to {max}.', { max: 20 })] })
        }
      />
      {project.items.length > 0 && <ProjectBoards project={project} change={change} />}
      <ProjectRules project={project} change={change} />
      <SaveAsTemplate project={project} />
      <ProjectHistory project={project} change={change} />
    </>
  );
}

/** "Choose a board for parts…" (ADR-188): the same form a piece has, its scope up to the whole project. */
function ProjectBoards(props: { project: Project; change: (c: Change) => boolean }) {
  const { project, change } = props;
  const [picked, setPicked] = useState(project.items[0]!.id);
  const item = project.items.find((i) => i.id === picked) ?? project.items[0]!;
  return (
    <Fold title={t('Choose a board for parts…')}>
      <Choice
        label={t('Piece')}
        value={item.id}
        options={project.items.map((i) => ({ value: i.id, label: tr(i.design.name) }))}
        onChange={setPicked}
      />
      <MaterialForm key={item.id} project={project} itemId={item.id} change={change} />
    </Fold>
  );
}

/** A piece's project settings (ADR-124): follows the project, or its own value with Follow project. */
export function PieceSettingRows(props: {
  project: Project;
  item: ProjectItem;
  change: (c: Change) => boolean;
}) {
  const { styles } = useProjectTheme();
  const { project, item, change } = props;
  const rows = SETTING_KEYS.map((key) => ({ key, state: follows(project, item, key) })).filter(
    (r) => r.state !== 'n/a',
  );
  return rows.map(({ key, state }) => {
    const list = settingSource(project, item, key) === 'list';
    const follow = list ? t('Follow list') : t('Follow project');
    return (
      <View key={key} style={styles.wrap}>
        <Text style={styles.note}>
          {SETTING_LABEL[key]}:{' '}
          {state === 'follows'
            ? list
              ? t('Follows list')
              : t('Follows project')
            : t('Own: {value}', { value: settingText(item.design, key) })}
        </Text>
        {state === 'own' && (
          <Button
            label={follow}
            name={`${follow}: ${SETTING_LABEL[key]}`}
            onPress={() => change(followSetting(project, item.id, key))}
          />
        )}
      </View>
    );
  });
}
