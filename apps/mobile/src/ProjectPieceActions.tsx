// The piece card's further actions (web PieceMenu and its card, ADR-160): edit, replace, update, save to catalog,
// template line, differences from the original, linked copies, mirror, merge, split, connections and the wall.
import { catalogFamilies, insertable, insertVariant } from '@furniture-builder/core/catalog';
import { templateOrigin } from '@furniture-builder/core/catalog/local';
import { connectionsOf, kindName, wallAgainst, wallsOf } from '@furniture-builder/core/connections';
import { identicalPieces, linkCount } from '@furniture-builder/core/linked';
import { mergeCandidates } from '@furniture-builder/core/merge';
import { designEdited } from '@furniture-builder/core/replace';
import { differsFromOriginal } from '@furniture-builder/core/ownEdits';
import { keepTemplate, linkItemOrigin } from '@furniture-builder/core/projectMove';
import { pieceName } from '@furniture-builder/core/project';
import type { ProjectItem, Project } from '@furniture-builder/core/projectDoc';
import type { ProjectModel } from '@furniture-builder/core/projectModel';
import { touchingRun } from '@furniture-builder/core/arrange';
import { splitIssues, splitPoints } from '@furniture-builder/core/split';
import { templateStatus } from '@furniture-builder/core/templateRevision';
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { Button } from './Button';
import { ReplacePick, useFamilies } from './CatalogPick';
import { phone } from './device';
import {
  againstWall,
  linkedCopy,
  linkSame,
  mergePieces,
  mirrorPiece,
  mirrorTheRun,
  replacePiece,
  splitPiece,
} from './pieceOps';
import { commit, setLinkAll, type Change } from './projectEdit';
import { confirm, useProjectTheme } from './projectFields';
import { Fold } from './SettingsFields';
import { SaveTemplateForm } from './TemplateForms';
import { useAnnounce } from './useAnnounce';

export const LINK_ALL_KEY = 'link-all-off';

type Props = {
  project: Project;
  model: ProjectModel;
  item: ProjectItem;
  change: (c: Change) => boolean;
  onSelect: (id: string) => void;
  onEdit: (kind: 'draw' | 'wizard') => void;
};

export function ProjectPieceActions(props: Props) {
  const { styles } = useProjectTheme();
  const { project, item, change } = props;
  const [replacing, setReplacing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [said, setSaid] = useState<string>();
  useAnnounce(said ?? '');
  const name = tr(item.design.name);
  const set = item.set;

  const replace = (
    design: Parameters<typeof replacePiece>[2],
    families: Parameters<typeof replacePiece>[3],
    target: string,
  ) => {
    const go = () => {
      setReplacing(false);
      change(replacePiece(project, item.id, design, families));
    };
    if (designEdited(item.design, families))
      confirm(
        t(
          '“{name}” was edited after it was added. Its own changes go onto {target} where it has the same setting; the result lists what was kept and what was not. Position, turn, quantity, placement, zones and boards stay.',
          { name, target },
        ),
        t('Replace'),
        go,
      );
    else go();
  };
  const updateFromSaved = () => {
    const d = phone.load().designs.find((x) => x.id === item.libraryId);
    if (!d) return setSaid(t('The saved piece this came from no longer exists.'));
    confirm(
      t(
        'Replace “{name}” in this project with the current saved version? Position, turn and quantity stay.',
        { name },
      ),
      t('Replace'),
      () => {
        const ok = change(
          commit(project, {
            ...project,
            items: project.items.map((i) =>
              i.id === item.id ? { ...i, design: structuredClone(d) } : i,
            ),
          }),
        );
        setSaid(ok ? t('Updated from the saved piece.') : undefined);
      },
    );
  };
  return (
    <>
      {!set && (
        <Button
          label={t('Edit this piece')}
          name={t('Edit {name}', { name })}
          onPress={() => props.onEdit('draw')}
        />
      )}
      {!set && item.design.wizard && (
        <Button
          label={t('Change “{name}” in the wizard', { name })}
          onPress={() => props.onEdit('wizard')}
        />
      )}
      {/* A set copy follows its set-1 piece, so a replacement here would be undone (ADR-167). */}
      {set ? (
        <Text style={styles.note}>
          {t('A copy of the set-1 piece: replace or update that piece instead.')}
        </Text>
      ) : (
        <Button
          label={t('Replace…')}
          name={t('Replace {name}', { name })}
          on={replacing}
          onPress={() => setReplacing(!replacing)}
        />
      )}
      {!set && replacing && <ReplacePick item={item} onPick={replace} />}
      <Button
        label={t('Save to catalog')}
        on={saving}
        onPress={() => {
          setSaid(undefined);
          setSaving(!saving);
        }}
      />
      {saving && (
        <SaveTemplateForm
          design={item.design}
          from={catalogFamilies.find((f) => f.id === item.design.catalog?.origin?.catalogId)}
          onCancel={() => setSaving(false)}
          onSave={(template) => {
            if (!phone.saveTemplate(template)) {
              setSaid(t('The template could not be saved on this phone.'));
              return false;
            }
            change(commit(project, linkItemOrigin(project, item.id, templateOrigin(template))));
            setSaving(false);
            setSaid(t('Saved to the catalog.'));
            return true;
          }}
        />
      )}
      {!set && !!item.libraryId && (
        <Button label={t('Update from saved piece')} onPress={updateFromSaved} />
      )}
      {!!said && (
        <Text accessibilityLiveRegion="polite" style={styles.note}>
          {said}
        </Text>
      )}
      <TemplateLine {...props} />
      <Differs item={item} />
      <SetNote {...props} />
      <Linked {...props} />
      <Fold title={t('Arrange this piece')}>
        <Button
          label={t('Add a linked copy')}
          onPress={() => {
            const r = linkedCopy(project, item.id);
            if (change(r.change) && r.id) props.onSelect(r.id);
          }}
        />
        <Button label={t('Mirror')} onPress={() => change(mirrorPiece(project, item.id))} />
        <Run {...props} />
      </Fold>
      <Connections {...props} />
      <Fold title={t('Merge')}>
        <Merge {...props} />
      </Fold>
      <Fold title={t('Split')}>
        <Split {...props} />
      </Fold>
    </>
  );
}

function Run({ project, model, item, change }: Props) {
  const run = useMemo(
    () => touchingRun(project, item.id, new Map(model.pieces.map((pc) => [pc.item.id, pc.bounds]))),
    [project, model, item.id],
  );
  if (run.length < 2) return null;
  return (
    <Button
      label={t('Mirror the run ({n} pieces)', { n: run.length })}
      onPress={() => change(mirrorTheRun(project, item.id))}
    />
  );
}

function TemplateLine({ project, item, change }: Props) {
  const { styles } = useProjectTheme();
  const families = useFamilies();
  const [locals] = useState(() => {
    try {
      return phone.templates();
    } catch {
      return [];
    }
  });
  const status = useMemo(() => templateStatus(item, catalogFamilies, locals), [item, locals]);
  if (!status) return null;
  if (status.kind === 'own') return <Text style={styles.note}>{t('Your own design')}</Text>;
  const from = t('From {name}, revision {revision}', {
    name: tr(status.name),
    revision: String(status.revision),
  });
  if (status.kind === 'gone')
    return (
      <Text
        style={styles.note}
      >{`${from} ${t('(the template is no longer in the catalog)')}`}</Text>
    );
  if (status.kind === 'current')
    return (
      <Text style={styles.note}>
        {status.kept
          ? `${from} ${t('(kept; the template is at revision {latest})', { latest: status.latest })}`
          : from}
      </Text>
    );
  const o = item.design.catalog?.origin;
  const family = o && families.find((f) => f.id === o.catalogId);
  const variant = family?.variants.find((v) => v.id === o?.variantId);
  const source = family && variant && insertable(variant) ? { family, variant } : null;
  const replace = () => {
    if (!source) return;
    const go = () => {
      const d = insertVariant(source.family, source.variant);
      if (d) change(replacePiece(project, item.id, d, families));
    };
    if (designEdited(item.design))
      confirm(
        t(
          '“{name}” was edited after it was added. Its own changes go onto revision {latest} where it has the same setting; the result lists what was kept and what was not. Position, turn, quantity, placement, zones and boards stay.',
          { name: tr(item.design.name), latest: status.latest },
        ),
        t('Replace'),
        go,
      );
    else go();
  };
  return (
    <>
      <Text style={styles.warning}>
        {`${t('Template updated (revision {revision} → {latest})', {
          revision: status.revision,
          latest: status.latest,
        })}. ${from}`}
      </Text>
      {item.set ? (
        <Text style={styles.note}>
          {t('A copy of the set-1 piece: replace or update that piece instead.')}
        </Text>
      ) : (
        <Button
          label={t('Keep mine')}
          onPress={() => change(commit(project, keepTemplate(project, item.id, status.latest)))}
        />
      )}
      {item.set ? null : source ? (
        <Button label={t('Replace with the new revision')} onPress={replace} />
      ) : (
        <Text style={styles.note}>
          {t(
            'The item it was taken from is no longer in the template; use Replace… to choose another.',
          )}
        </Text>
      )}
    </>
  );
}

function Differs({ item }: { item: ProjectItem }) {
  const { styles } = useProjectTheme();
  const families = useFamilies();
  const diffs = useMemo(
    () => differsFromOriginal({ design: item.design, ref: item.ref }, families),
    [item.design, item.ref, families],
  );
  if (!diffs.length) return null;
  return (
    <Fold title={t('Differs from original ({n})', { n: diffs.length })}>
      {diffs.map((d) => (
        <Text key={d.path} style={styles.note}>
          {tr(d.label)}
        </Text>
      ))}
    </Fold>
  );
}

function SetNote({ project, item, onSelect }: Props) {
  const { styles } = useProjectTheme();
  if (!item.set) return null;
  const set = project.variableSets?.find((s) => s.id === item.set!.id);
  const of = project.items.find((i) => i.id === item.set!.of);
  return (
    <>
      <Text style={styles.note}>
        {`${t('{set} of {name}', {
          set: set?.name ?? t('Set'),
          name: tr(of?.design.name ?? item.design.name),
        })}. ${t('Edit the set-1 piece; this copy follows it.')}`}
      </Text>
      {of && <Button label={t('Go to it')} onPress={() => onSelect(of.id)} />}
    </>
  );
}

/** Linked copies (ADR-111): how many share the design, and whether a change reaches all of them. */
function Linked({ project, item, change }: Props) {
  const { styles } = useProjectTheme();
  const [all, setAll] = useState(() => phone.setting(LINK_ALL_KEY) !== '1');
  const n = linkCount(project, item.id);
  const same = identicalPieces(project, item.id).length;
  if (n < 2 && !same) return null;
  return (
    <>
      {n >= 2 && (
        <Text style={styles.note}>
          {`${t('Linked: {n} copies', { n })}. ${
            all
              ? t('A change to this piece changes every copy, inside too.')
              : t('A change to this piece changes it alone and unlinks it.')
          }`}
        </Text>
      )}
      {n >= 2 && (
        <Button
          label={t('Change all copies')}
          toggle
          on={all}
          onPress={() => {
            setAll(!all);
            setLinkAll(!all);
            phone.saveSetting(LINK_ALL_KEY, all ? '1' : null);
          }}
        />
      )}
      {same > 0 && (
        <Button
          label={t('Link {n} identical pieces', { n: same })}
          onPress={() => change(linkSame(project, item.id))}
        />
      )}
    </>
  );
}

function Connections({ project, model, item, change }: Props) {
  const { styles } = useProjectTheme();
  const names = connectionsOf(project, item.id).map((c) =>
    c.other
      ? t('{name} ({kind})', { name: tr(pieceName(project, c.other)), kind: kindName(c.kind) })
      : kindName(c.kind, c.wall),
  );
  const on = wallsOf(project, item.id).length > 0;
  const why = useMemo(
    () => (on ? null : wallAgainst(project, item.id, model.pieces).reason),
    [project, item.id, model, on],
  );
  return (
    <>
      {!!names.length && (
        <Text style={styles.note}>{t('Connected to {names}', { names: names.join(', ') })}</Text>
      )}
      <Button
        label={t('Against the wall')}
        toggle
        on={on}
        disabled={!!why}
        onPress={() => change(againstWall(project, item.id, !on))}
      />
      {!!why && <Text style={styles.note}>{why}</Text>}
    </>
  );
}

function Merge({ project, item, change, onSelect }: Props) {
  const { styles } = useProjectTheme();
  const candidates = useMemo(() => mergeCandidates(project, item.id), [project, item.id]);
  if (!candidates.length)
    return (
      <Text style={styles.note}>
        {t(
          'Nothing touches it on the left or right. Set the gap to 0 next to another cabinet to merge the two.',
        )}
      </Text>
    );
  return candidates.map((c) => (
    <Fold
      key={c.item.id}
      title={
        c.side === 'right'
          ? t('Merge with {name} on the right', { name: tr(c.item.design.name) })
          : t('Merge with {name} on the left', { name: tr(c.item.design.name) })
      }
    >
      <Button
        label={t('Merge')}
        disabled={c.issues.length > 0}
        onPress={() => {
          const [l, r] = c.side === 'right' ? [item, c.item] : [c.item, item];
          confirm(
            t(
              'Merge “{a}” and “{b}” into one cabinet? The two sides that meet become one divider; each keeps its contents and fronts. Undo brings the two pieces back.',
              { a: tr(l.design.name), b: tr(r.design.name) },
            ),
            t('Merge'),
            () => {
              const res = mergePieces(project, item.id, c.item.id);
              if (change(res.change) && res.id) onSelect(res.id);
            },
          );
        }}
      />
      {c.issues.map((x) => (
        <Text key={x} style={styles.note}>
          {x}
        </Text>
      ))}
    </Fold>
  ));
}

function Split({ project, item, change, onSelect }: Props) {
  const { styles } = useProjectTheme();
  const issues = useMemo(() => splitIssues(item), [item]);
  const points = useMemo(() => splitPoints(item), [item]);
  if (!points.length)
    return (
      <Text style={styles.note}>
        {t('It has no divider or fixed shelf across the whole piece to split at.')}
      </Text>
    );
  return (
    <>
      {points.map((sp) => (
        <Button
          key={sp.index}
          label={
            sp.axis === 'x'
              ? t('Split at divider {n}: {a} left, {b} right', {
                  n: sp.index + 1,
                  a: sp.first,
                  b: sp.second,
                })
              : t('Split at fixed shelf {n}: {a} top, {b} bottom', {
                  n: sp.index + 1,
                  a: sp.first,
                  b: sp.second,
                })
          }
          disabled={issues.length > 0}
          onPress={() =>
            confirm(
              t(
                'Split “{name}” into two pieces? The divider goes and each piece gets its own board there; the outside size stays the same. Undo brings the piece back.',
                { name: tr(item.design.name) },
              ),
              t('Split'),
              () => {
                const res = splitPiece(project, item.id, sp.index);
                if (change(res.change) && res.id) onSelect(res.id);
              },
            )
          }
        />
      ))}
      {issues.map((x) => (
        <Text key={x} style={styles.note}>
          {x}
        </Text>
      ))}
    </>
  );
}
