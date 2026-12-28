// The run parts of a project (ADR-326): suggested worktop, plinth, fillers and covers, asked-for worktops and trims,
// worktop corners and edges, run handles, sinks and hobs, as the web app's run parts section. Nothing here works out a
// size: parts come from the shared plan, and sizes without a default stay empty until typed (ADR-010).
import { t, tr } from '@furniture-builder/i18n';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { newId } from '@furniture-builder/core/design';
import { variableScope } from '@furniture-builder/core/variableCore';
import { setRequestBinding } from '@furniture-builder/core/variables';
import type { RequestTarget } from '@furniture-builder/core/projectDoc';
import { projectBoards, roleBoard } from '@furniture-builder/core/finish';
import {
  BAR_SPACINGS,
  requestKey,
  type Project,
  type RunHandle,
  type RunPart,
  type RunSink,
  type TrimKind,
  type WorktopEdgeKind,
} from '@furniture-builder/core/projectDoc';
import { materialKey, type ProjectModel } from '@furniture-builder/core/projectModel';
import {
  parseProfile,
  profileBounds,
  profileText,
  profileValid,
} from '@furniture-builder/core/projectProfiles';
import { runHandleMembers, WORKTOP_OVERHANG } from '@furniture-builder/core/projectRuns';
import {
  planRuns,
  requestCandidates,
  runPartKey,
  runPartNames,
  worktopCorners,
} from '@furniture-builder/core/projectWorktops';
import type { Handle, Mm } from '@furniture-builder/core/types';
import { Button } from './Button';
import { Diagnostics } from './Diagnostics';
import { leave, useUnsaved } from './leaveGuard';
import { ProfileDrawing } from './ProfileDrawing';
import { commit, type Change } from './projectEdit';
import { BindField } from './VariableList';
import { Choice, confirm, Field, NumberField, SaveField, useProjectTheme } from './projectFields';
import {
  removeHob,
  removeRunHandle,
  removeRunPart,
  removeRunRequest,
  removeSink,
  setHob,
  setRunHandle,
  setRunRequest,
  setRunSettings,
  setSink,
  setWorktopEdge,
  setWorktopJoint,
  suggestRunParts,
  wholeMm,
} from './projectRunParts';

type Apply = (c: Change) => boolean;
interface Props {
  project: Project;
  change: Apply;
}

const pieceName = (project: Project, id: string) =>
  tr(project.items.find((i) => i.id === id)?.design.name ?? id);

export function ProjectRunParts(props: Props & { model: ProjectModel }) {
  const { styles } = useProjectTheme();
  const { project, model, change } = props;
  const parts = project.runParts ?? [];
  const removed = project.runPartsRemoved ?? [];
  const auto = project.runSettings?.auto;
  const notes = useMemo(
    () =>
      (parts.length || auto ? planRuns(project).notes : []).filter(
        // Requests that could not be made are listed with a way to remove them (ADR-075).
        (n) => !model.diagnostics.some((d) => d.code === 'run-request' && d.message === n),
      ),
    [project, parts.length, auto, model],
  );
  const suggest = () => {
    const run = () => change(suggestRunParts(project));
    if (parts.length || removed.length)
      confirm(
        t('Suggest the run parts again for where the pieces are now? Parts you removed come back.'),
        t('Suggest again'),
        run,
      );
    else run();
  };
  return (
    <>
      <Text style={styles.note}>
        {t(
          'For rows of base units side by side: one worktop, a filler in each gap, a cover panel on each open end, and one plinth along the run when the cabinets stand on their bottoms (it replaces their own plinths). Add a worktop over chosen pieces, or a crown, pelmet or ceiling filler over wall and tall units.',
        )}
      </Text>
      {!project.items.length && (
        <Text style={styles.note}>{t('Add a piece first: run parts are made over pieces.')}</Text>
      )}
      <Button
        label={parts.length ? t('Suggest again') : t('Suggest run parts')}
        disabled={!project.items.length}
        onPress={suggest}
      />
      {parts.map((rp) => (
        <Part key={rp.id} project={project} part={rp} change={change} />
      ))}
      {notes.map((n) => (
        <Text key={n} style={styles.warning}>
          {n}
        </Text>
      ))}
      <Corners project={project} change={change} />
      <Fittings project={project} change={change} />
      <Ask project={project} model={model} change={change} />
      {removed.length > 0 && (
        <Text style={styles.note}>
          {t('{n|# removed part stays|# removed parts stay} removed.', { n: removed.length })}
        </Text>
      )}
      <NumberField
        label={t('Scribe allowance for fillers')}
        value={project.runSettings?.scribe ?? 0}
        onSet={(scribe) => change(setRunSettings(project, { scribe }))}
      />
      <Text style={styles.note}>
        {t('Cut fillers this much wider to scribe them to fit; 0 = exact')}
      </Text>
      {(parts.length > 0 || auto) && (
        <Button
          label={t('Keep run parts up to date')}
          toggle
          on={!!auto}
          onPress={() => change(setRunSettings(project, { auto: !auto }))}
        />
      )}
      <Diagnostics model={{ ...model.model, diagnostics: model.diagnostics }} />
    </>
  );
}

/** One run part, with what can be set on it: a worktop's overhangs and edge, a trim's height and profile. */
function Part({ project, part, change }: Props & { part: RunPart }) {
  const { styles } = useProjectTheme();
  const name = tr(part.label);
  const request = project.runRequests?.find((r) => requestKey(r) === part.key);
  const bound = (target: string) => !!request?.bindings?.some((b) => b.target === target);
  const worktop = () =>
    request ?? {
      kind: 'worktop' as const,
      from: part.from ?? [],
      front: WORKTOP_OVERHANG,
      side: 0,
    };
  const trim = request && (request.kind === 'crown' || request.kind === 'pelmet') ? request : null;
  const key = runPartKey(part);
  const edge = project.worktopEdges?.find((e) => e.key === key);
  const edgeKind = edge?.kind ?? 'square';
  const shaped = !!trim?.profile && profileValid(trim.profile);
  const vars = project.variables ?? [];
  const scope = variableScope(vars);
  /** An overhang or a trim height follows a variable (ADR-209); a suggested worktop is asked for first. */
  const bindField = (target: RequestTarget, label: string) => (
    <BindField
      label={label}
      current={request?.bindings?.find((b) => b.target === target)?.expr}
      vars={vars}
      scope={scope}
      onBind={(expr) => {
        if (request)
          change(commit(project, setRequestBinding(project, requestKey(request), target, expr)));
        else if (expr !== null)
          change(
            setRunRequest(project, { ...worktop(), bindings: [{ target, expr: expr.trim() }] }),
          );
      }}
    />
  );
  return (
    <View style={styles.card}>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.note}>
        {t('{w} × {h} × {d} mm', { w: part.box.w, h: part.box.h, d: part.box.d })}
      </Text>
      <Text style={styles.note}>
        {tr(part.reason)}
        {part.changed ? ` · ${t('updated: {what}', { what: tr(part.changed) })}` : ''}
      </Text>
      {part.kind === 'worktop' && (
        <>
          <View style={styles.wrap}>
            {(['front', 'side'] as const).map((side) => {
              const label = side === 'front' ? t('Front overhang') : t('Side overhang');
              return bound(side) ? (
                <Text key={side} style={styles.note}>
                  {t('{field} follows a variable.', { field: label })}
                </Text>
              ) : (
                <NumberField
                  key={side}
                  of={name}
                  label={label}
                  value={request?.[side] ?? (side === 'front' ? WORKTOP_OVERHANG : 0)}
                  onSet={(v) => change(setRunRequest(project, { ...worktop(), [side]: v }))}
                />
              );
            })}
          </View>
          {bindField('front', t('Front overhang'))}
          {bindField('side', t('Side overhang'))}
          <Choice<WorktopEdgeKind>
            of={name}
            label={t('Edge profile')}
            value={edgeKind}
            onChange={(kind) => change(setWorktopEdge(project, { ...edge, key, kind }))}
            options={[
              { value: 'square', label: t('Square') },
              { value: 'rounded', label: t('Rounded') },
              { value: 'bevel', label: t('Bevelled') },
            ]}
          />
          {edgeKind !== 'square' && (
            <SaveField
              of={name}
              label={t('Edge size (mm)')}
              numeric
              value={edge?.size === undefined ? '' : String(edge.size)}
              problem={t('Whole number from 1 to 3000.')}
              onSave={(text) => {
                const size = wholeMm(text, 1, 3000);
                if (text !== '' && size === undefined) return false;
                // A refusal is said by the editor’s notice.
                change(
                  setWorktopEdge(project, {
                    key,
                    kind: edgeKind,
                    ...(size === undefined ? {} : { size }),
                  }),
                );
                return true;
              }}
            />
          )}
        </>
      )}
      {trim && (
        <>
          {shaped ? (
            <Text style={styles.note}>{t('The profile sets the height.')}</Text>
          ) : bound('height') ? (
            <Text style={styles.note}>
              {t('{field} follows a variable.', { field: t('Trim height') })}
            </Text>
          ) : (
            <NumberField
              of={name}
              label={t('Trim height')}
              value={trim.height ?? part.box.h}
              onSet={(height) => change(setRunRequest(project, { ...trim, height }))}
            />
          )}
          {!shaped && bindField('height', t('Trim height'))}
          <ProfileDrawing
            points={trim.profile ?? []}
            onChange={(points) => {
              const { profile: _p, ...rest } = trim;
              void _p;
              change(setRunRequest(project, points.length ? { ...rest, profile: points } : rest));
            }}
          />
          <SaveField
            of={name}
            label={t('Profile points')}
            value={trim.profile ? profileText(trim.profile) : ''}
            placeholder="0,0; 20,0; 20,45; 0,60"
            problem={t('Type whole-mm pairs: across,up; across,up.')}
            onSave={(text) => {
              const points = parseProfile(text);
              if (!points) return false;
              const { profile: _p, ...rest } = trim;
              void _p;
              // A refusal is said by the editor’s notice.
              change(setRunRequest(project, points.length ? { ...rest, profile: points } : rest));
              return true;
            }}
          />
        </>
      )}
      <Button
        label={t('Remove')}
        name={t('Remove {name}', { name })}
        onPress={() => change(removeRunPart(project, part.id))}
      />
    </View>
  );
}

/** Where two worktops meet: mitred or butt, and which runs through. No default (ADR-205). */
function Corners({ project, change }: Props) {
  const { styles } = useProjectTheme();
  const corners = useMemo(() => worktopCorners(project), [project]);
  return corners.map((c) => {
    const ka = runPartKey(c.a),
      kb = runPartKey(c.b);
    const j = c.joint;
    const names = { a: runPartNames(project, c.a), b: runPartNames(project, c.b) };
    // The worktop that runs through, as this corner's a or b.
    const through = j?.through ? ((j.through === 'a' ? j.a : j.b) === ka ? 'a' : 'b') : '';
    const save = (kind: 'mitre' | 'butt', thr?: 'a' | 'b') =>
      change(
        setWorktopJoint(project, {
          id: j?.id ?? newId(),
          a: ka,
          b: kb,
          kind,
          ...(kind === 'butt' && thr ? { through: thr } : {}),
        }),
      );
    const of = `${names.a} · ${names.b}`;
    return (
      <View key={`${ka}|${kb}`} style={styles.card}>
        <Text style={styles.name}>{t('Worktop corner')}</Text>
        <Text style={styles.note}>{of}</Text>
        <View style={styles.wrap}>
          <Button
            label={t('Mitred joint')}
            name={`${t('Mitred joint')}: ${of}`}
            on={j?.kind === 'mitre'}
            onPress={() => save('mitre')}
          />
          <Button
            label={t('Butt joint')}
            name={`${t('Butt joint')}: ${of}`}
            on={j?.kind === 'butt'}
            onPress={() => save('butt', through || undefined)}
          />
        </View>
        {j?.kind === 'butt' && (
          <Choice<'a' | 'b' | ''>
            of={of}
            label={t('Runs through')}
            value={through}
            onChange={(k) => k && save('butt', k)}
            options={[
              { value: 'a', label: names.a },
              { value: 'b', label: names.b },
            ]}
          />
        )}
        {(!j || (j.kind === 'butt' && !through)) && (
          <Text style={styles.warning}>
            {t('Joint not chosen yet: export is blocked until you choose one.')}
          </Text>
        )}
      </View>
    );
  });
}

const handleText = (h: RunHandle['handle']) =>
  h.kind === 'bar'
    ? t('Bar, {n} mm centres', { n: h.holeSpacing ?? 128 })
    : h.kind === 'knob'
      ? t('Knob')
      : t('Push to open');

/** The handles of runs, and the sinks and hobs with their cut-outs. */
function Fittings({ project, change }: Props) {
  const { styles } = useProjectTheme();
  const name = (id: string) => pieceName(project, id);
  const cutout = (kind: 'sink' | 'hob', cut: RunSink) => {
    const title =
      kind === 'sink'
        ? t('Sink over {name}', { name: name(cut.baseId) })
        : t('Hob over {name}', { name: name(cut.baseId) });
    const set = kind === 'sink' ? setSink : setHob;
    return (
      <View key={cut.id} style={styles.card}>
        <Text style={styles.name}>{title}</Text>
        <Text style={styles.note}>{t('cut-out {w} × {d}', { w: cut.w, d: cut.d })}</Text>
        {(['x', 'z'] as const).map((axis) => (
          <SaveField
            key={axis}
            of={title}
            label={axis === 'x' ? t('From left') : t('From front')}
            numeric
            placeholder={t('centred')}
            value={cut[axis] === undefined ? '' : String(cut[axis])}
            problem={t('Whole number from 0 to 3000.')}
            onSave={(text) => {
              const v = wholeMm(text, 0, 3000);
              if (text !== '' && v === undefined) return false;
              const next = { ...cut };
              if (v === undefined) delete next[axis];
              else next[axis] = v;
              // A refusal is said by the editor’s notice.
              change(set(project, next));
              return true;
            }}
          />
        ))}
        <Text style={styles.note}>{t('Empty = centred.')}</Text>
        <Button
          label={t('Remove')}
          name={
            kind === 'sink'
              ? t('Remove the sink over {name}', { name: name(cut.baseId) })
              : t('Remove the hob over {name}', { name: name(cut.baseId) })
          }
          onPress={() =>
            change(kind === 'sink' ? removeSink(project, cut.id) : removeHob(project, cut.id))
          }
        />
      </View>
    );
  };
  return (
    <>
      {(project.runHandles ?? []).map((rh) => {
        const members = runHandleMembers(project, rh);
        const names = members.map(name).join(' + ');
        return (
          <View key={rh.id} style={styles.card}>
            <Text style={styles.name}>{t('Handles for this run')}</Text>
            <Text style={styles.note}>
              {handleText(rh.handle)} ·{' '}
              {rh.height === undefined
                ? t('top of fronts')
                : t('line {n} mm above the floor', { n: rh.height })}{' '}
              · {names || t('no run now')}
            </Text>
            {members.length > 0 && <Text style={styles.note}>{t('Keeps its own handles')}</Text>}
            <View style={styles.wrap}>
              {members.map((id) => (
                <Button
                  key={id}
                  label={name(id)}
                  name={`${t('Keeps its own handles')}: ${name(id)}`}
                  toggle
                  on={!!rh.own?.includes(id)}
                  onPress={() => {
                    const own = rh.own?.includes(id)
                      ? rh.own.filter((x) => x !== id)
                      : [...(rh.own ?? []), id];
                    change(setRunHandle(project, { ...rh, own: own.length ? own : undefined }));
                  }}
                />
              ))}
            </View>
            <Button
              label={t('Remove')}
              name={t('Remove handles for the run of {names}', { names })}
              onPress={() => change(removeRunHandle(project, rh.id))}
            />
          </View>
        );
      })}
      {(project.sinks ?? []).map((s) => cutout('sink', s))}
      {(project.hobs ?? []).map((h) => cutout('hob', h))}
    </>
  );
}

type Form = 'worktop' | 'trim' | 'handles' | 'sink' | 'hob';

const START = {
  ticked: [] as string[],
  front: String(WORKTOP_OVERHANG),
  side: '0',
  trim: 'crown' as TrimKind,
  height: '',
  profile: '',
  board: '',
  run: '0',
  handle: 'bar' as Handle['kind'],
  spacing: '128',
  line: 'height' as 'height' | 'top',
  lineHeight: '',
  base: '',
  w: '',
  d: '',
};

/** Ticked ids in left → right order, when they sit next to each other in one row. */
function picked(rows: string[][], ticked: string[]): string[] | null {
  for (const row of rows) {
    const at = row.flatMap((id, i) => (ticked.includes(id) ? [i] : []));
    if (!at.length) continue;
    return at.length === ticked.length && at.every((v, i) => v === at[0]! + i)
      ? at.map((i) => row[i]!)
      : null;
  }
  return null;
}

/** What the user asks for: a worktop or trim over chosen pieces, handles for a run, a sink or a hob. */
function Ask({ project, model, change }: Props & { model: ProjectModel }) {
  const { styles } = useProjectTheme();
  const [open, setOpen] = useState<Form>();
  const [f, setForm] = useState(START);
  const set = (patch: Partial<typeof START>) => setForm((x) => ({ ...x, ...patch }));
  useUnsaved(
    open && JSON.stringify(f) !== JSON.stringify(START) ? t('Discard what you typed?') : undefined,
  );
  const close = () => {
    setOpen(undefined);
    setForm(START);
  };
  const done = (c: Change) => {
    if (change(c)) close();
  };
  const cand = useMemo(() => requestCandidates(project), [project]);
  const boards = useMemo(() => projectBoards(project), [project]);
  const name = (id: string) => pieceName(project, id);
  const failed = (project.runRequests ?? []).flatMap((r) => {
    const d = model.diagnostics.find((x) => x.nodeId === `request:${requestKey(r)}`);
    return d ? [{ key: requestKey(r), message: d.message }] : [];
  });

  const rows = open === 'worktop' ? cand.runs : cand.trims;
  const choice = picked(rows, f.ticked);
  const front = wholeMm(f.front, 0, 1000);
  const side = wholeMm(f.side, 0, 1000);
  // Until the user picks one: the front board of the first wall or tall unit, so the trim matches the doors.
  const first = project.items.find((i) => i.id === cand.trims[0]?.[0])?.design;
  const frontId = first && roleBoard(first, 'front');
  const frontBoard = first?.materials.find((m) => m.id === frontId);
  const board =
    boards.find((b) => materialKey(b) === (f.board || (frontBoard && materialKey(frontBoard)))) ??
    boards[0];
  const needsHeight = f.trim !== 'ceiling-filler';
  const height = wholeMm(f.height, 1, 3000);
  const profile = parseProfile(f.profile);
  // A crown or pelmet with a profile takes its height from it (ADR-209).
  const pb = profile?.length ? profileBounds(profile) : null;
  const shaped = needsHeight && !!pb && pb.w > 0 && pb.h > 0;
  const run = cand.runs[Number(f.run)] ?? cand.runs[0];
  const byHeight = f.handle !== 'push' && f.line === 'height';
  const lineHeight = wholeMm(f.lineHeight, 1, 3000);
  const bases = cand.runs.flat();
  const base = bases.includes(f.base) ? f.base : bases[0];
  const w = wholeMm(f.w, 1, 3000),
    d = wholeMm(f.d, 1, 3000);

  const pieces = (
    <>
      <Text style={styles.note}>{t('Pieces (side by side)')}</Text>
      <View style={styles.wrap}>
        {rows.flat().map((id) => (
          <Button
            key={id}
            label={name(id)}
            toggle
            on={f.ticked.includes(id)}
            onPress={() =>
              set({
                ticked: f.ticked.includes(id)
                  ? f.ticked.filter((x) => x !== id)
                  : [...f.ticked, id],
              })
            }
          />
        ))}
      </View>
    </>
  );
  const openers: [Form, string][] = [
    ['worktop', t('Add worktop over…')],
    ['trim', t('Add trim…')],
    ['handles', t('Handles for this run…')],
    ['sink', t('Add sink…')],
    ['hob', t('Add hob…')],
  ];
  const cutSizes = (hint: string) => (
    <>
      <View style={styles.wrap}>
        <Field label={t('Cut-out width')} value={f.w} onChange={(v) => set({ w: v })} numeric />
        <Field label={t('Cut-out depth')} value={f.d} onChange={(v) => set({ d: v })} numeric />
      </View>
      <Text style={styles.note}>{hint}</Text>
    </>
  );
  const noBase = (
    <Text style={styles.note}>{t('No base units on the floor facing the room yet.')}</Text>
  );
  return (
    <>
      {failed.map((x) => (
        <View key={x.key} style={styles.card}>
          <Text accessibilityRole="alert" style={styles.error}>
            {x.message}
          </Text>
          <Button
            label={t('Remove request')}
            onPress={() => change(removeRunRequest(project, x.key))}
          />
        </View>
      ))}
      <View style={styles.wrap}>
        {openers.map(([id, label]) => (
          <Button
            key={id}
            label={label}
            on={open === id}
            disabled={!project.items.length}
            onPress={() =>
              leave(() => {
                setForm(START);
                setOpen(open === id ? undefined : id);
              })
            }
          />
        ))}
      </View>
      {open === 'worktop' && (
        <View style={styles.card}>
          {!cand.runs.length ? (
            noBase
          ) : (
            <>
              {pieces}
              <View style={styles.wrap}>
                <Field
                  label={t('Front overhang')}
                  value={f.front}
                  onChange={(v) => set({ front: v })}
                  numeric
                />
                <Field
                  label={t('Side overhang')}
                  value={f.side}
                  onChange={(v) => set({ side: v })}
                  numeric
                />
              </View>
              <Text style={styles.note}>{t('Past each end of the worktop')}</Text>
              {f.ticked.length > 0 && !choice && (
                <Text style={styles.error}>
                  {t('Tick base units next to each other in one run.')}
                </Text>
              )}
              <Button
                label={t('Add worktop')}
                disabled={!choice || front === undefined || side === undefined}
                onPress={() =>
                  done(setRunRequest(project, { kind: 'worktop', from: choice!, front, side }))
                }
              />
            </>
          )}
        </View>
      )}
      {open === 'trim' && (
        <View style={styles.card}>
          {!cand.trims.length ? (
            <Text style={styles.note}>{t('No wall or tall units facing the room yet.')}</Text>
          ) : (
            <>
              <Choice<TrimKind>
                label={t('Trim')}
                value={f.trim}
                onChange={(trim) => set({ trim })}
                options={[
                  { value: 'crown', label: t('Crown') },
                  { value: 'pelmet', label: t('Pelmet') },
                  { value: 'ceiling-filler', label: t('Ceiling filler') },
                ]}
              />
              {pieces}
              <Choice
                label={t('Board')}
                value={board ? materialKey(board) : ''}
                onChange={(v) => set({ board: v })}
                options={boards.map((b) => ({
                  value: materialKey(b),
                  label: t('{name}, {thickness} mm', {
                    name: tr(b.name),
                    thickness: b.thickness,
                  }),
                }))}
              />
              {needsHeight ? (
                <>
                  {!shaped && (
                    <Field
                      label={t('Trim height')}
                      value={f.height}
                      onChange={(v) => set({ height: v })}
                      numeric
                    />
                  )}
                  <Field
                    label={t('Profile points')}
                    value={f.profile}
                    onChange={(v) => set({ profile: v })}
                    placeholder="0,0; 20,0; 20,45; 0,60"
                  />
                  <ProfileDrawing
                    points={profile ?? []}
                    onChange={(points) => set({ profile: profileText(points) })}
                  />
                  {!profile && (
                    <Text style={styles.error}>
                      {t('Type whole-mm pairs: across,up; across,up.')}
                    </Text>
                  )}
                  <Text style={styles.note}>{t('Enter the height; there is no default.')}</Text>
                </>
              ) : (
                <Text style={styles.note}>
                  {project.room
                    ? t('From the top of the units up to the room height ({height} mm).', {
                        height: project.room.height,
                      })
                    : t('Needs the room height: set the room first (Room).')}
                </Text>
              )}
              {f.ticked.length > 0 && !choice && (
                <Text style={styles.error}>{t('Tick units next to each other.')}</Text>
              )}
              <Button
                label={t('Add trim')}
                disabled={
                  !choice ||
                  !board ||
                  (needsHeight && (!profile || (!shaped && height === undefined)))
                }
                onPress={() =>
                  done(
                    setRunRequest(project, {
                      kind: f.trim,
                      from: choice!,
                      ...(needsHeight && height !== undefined ? { height } : {}),
                      ...(needsHeight && profile?.length ? { profile } : {}),
                      material: { ...board! },
                    }),
                  )
                }
              />
            </>
          )}
        </View>
      )}
      {open === 'handles' && (
        <View style={styles.card}>
          {!run ? (
            noBase
          ) : (
            <>
              <Choice
                label={t('Run')}
                value={String(cand.runs.indexOf(run))}
                onChange={(v) => set({ run: v })}
                options={cand.runs.map((r, i) => ({
                  value: String(i),
                  label: r.map(name).join(' + '),
                }))}
              />
              <Choice<Handle['kind']>
                label={t('Handle')}
                value={f.handle}
                onChange={(handle) => set({ handle })}
                options={[
                  { value: 'bar', label: t('Bar') },
                  { value: 'knob', label: t('Knob') },
                  { value: 'push', label: t('Push to open') },
                ]}
              />
              {f.handle === 'bar' && (
                <Choice
                  label={t('Hole centres')}
                  value={f.spacing}
                  onChange={(spacing) => set({ spacing })}
                  options={BAR_SPACINGS.map((v: Mm) => ({
                    value: String(v),
                    label: t('{n} mm', { n: v }),
                  }))}
                />
              )}
              {f.handle !== 'push' && (
                <Choice<'height' | 'top'>
                  label={t('Handle line')}
                  value={f.line}
                  onChange={(line) => set({ line })}
                  options={[
                    { value: 'height', label: t('Height') },
                    { value: 'top', label: t('Top of fronts') },
                  ]}
                />
              )}
              {byHeight && (
                <>
                  <Field
                    label={t('Line height above the floor')}
                    value={f.lineHeight}
                    onChange={(v) => set({ lineHeight: v })}
                    numeric
                  />
                  <Text style={styles.note}>
                    {t(
                      'Enter the height; there is no default. A front the line does not cross gets the handle near its top.',
                    )}
                  </Text>
                </>
              )}
              <Button
                label={t('Add handles')}
                disabled={byHeight && lineHeight === undefined}
                onPress={() =>
                  done(
                    setRunHandle(project, {
                      id: newId(),
                      from: run,
                      handle:
                        f.handle === 'bar'
                          ? { kind: f.handle, holeSpacing: Number(f.spacing) }
                          : { kind: f.handle },
                      ...(byHeight ? { height: lineHeight! } : {}),
                    }),
                  )
                }
              />
            </>
          )}
        </View>
      )}
      {(open === 'sink' || open === 'hob') && (
        <View style={styles.card}>
          {!base ? (
            noBase
          ) : (
            <>
              <Choice
                label={open === 'sink' ? t('Sink over') : t('Hob over')}
                value={base}
                onChange={(v) => set({ base: v })}
                options={bases.map((id) => ({ value: id, label: name(id) }))}
              />
              {cutSizes(
                open === 'sink'
                  ? t("From the sink's installation drawing; there is no default.")
                  : t("From the hob's installation drawing; there is no default."),
              )}
              <Button
                label={open === 'sink' ? t('Add sink') : t('Add hob')}
                disabled={w === undefined || d === undefined}
                onPress={() =>
                  done(
                    (open === 'sink' ? setSink : setHob)(project, {
                      id: newId(),
                      baseId: base,
                      w: w!,
                      d: d!,
                    }),
                  )
                }
              />
            </>
          )}
        </View>
      )}
    </>
  );
}
