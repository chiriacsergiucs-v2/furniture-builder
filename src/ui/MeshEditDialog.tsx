import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import { checkGltf } from '@furniture-builder/core/model3d';
import { isNeutral, parseEdit, type EditField } from '@furniture-builder/core/meshEdit';
import type { StoredModel } from '../store/libraryStore';
import { Dialog } from './Dialog';
import { ErrorAlert } from './controls';
import { askConfirm } from './Confirm';
import { setUnsaved } from '../store/unloadGuard';
import { saveFile } from '../shared/platform';

/**
 * Edit meshes (ADR-309): a tool of its own, opened from My 3D models. It reads the stored file's bytes, lets the user
 * pick a node (from the list or by a tap on its 3D view), move, turn and scale it by typed values, hide, show or delete
 * it, set a mesh's base colour or replace it with a panel (G-633), and downloads a new .glb. It never writes the stored model, the project or the original file. This module is loaded on demand; the three
 * scene it draws lives in src/viewer/meshEditScene.ts and is imported only when the dialog opens (ADR-014).
 */

type Scene = typeof import('../viewer/meshEditScene');
type Session = Awaited<ReturnType<Scene['openSession']>>;

const FIELDS: { field: EditField; label: string; unit?: string }[] = [
  { field: 'moveX', label: t('Move x'), unit: t('mm') },
  { field: 'moveY', label: t('Move y'), unit: t('mm') },
  { field: 'moveZ', label: t('Move z'), unit: t('mm') },
  { field: 'turn', label: t('Turn'), unit: '°' },
  { field: 'scaleX', label: t('Scale x'), unit: '×' },
  { field: 'scaleY', label: t('Scale y'), unit: '×' },
  { field: 'scaleZ', label: t('Scale z'), unit: '×' },
];
const BLANK: Record<EditField, string> = {
  moveX: '',
  moveY: '',
  moveZ: '',
  turn: '',
  scaleX: '',
  scaleY: '',
  scaleZ: '',
};

type Load =
  | { state: 'loading' }
  | { state: 'failed'; text: string }
  | { state: 'ready'; session: Session; scene: Scene };

export default function MeshEditDialog({
  model,
  onClose,
}: {
  model: StoredModel;
  onClose: () => void;
}) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  // Changes not yet downloaded: closing asks first, and so does leaving the page.
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    setUnsaved('mesh', dirty);
    return () => setUnsaved('mesh', false);
  }, [dirty]);
  const close = async () => {
    if (
      dirty &&
      !(await askConfirm(t('Discard the changes to this model?'), {
        confirmLabel: t('Discard'),
        danger: true,
      }))
    )
      return;
    onClose();
  };
  useEffect(() => {
    let live = true;
    let made: Session | undefined;
    (async () => {
      const file = `${model.name}.${model.format}`;
      const check = checkGltf(file, new Uint8Array(model.bytes));
      if (!check.ok) return live && setLoad({ state: 'failed', text: check.problem });
      let scene: Scene;
      try {
        scene = await import('../viewer/meshEditScene');
      } catch (e) {
        console.error('The mesh editor chunk could not be loaded', e);
        if (live) setLoad({ state: 'failed', text: t('The 3D tool could not be loaded.') });
        return;
      }
      try {
        const { parseGltf } = await import('../persist/gltf');
        made = await scene.openSession(model.bytes, parseGltf);
        if (live) setLoad({ state: 'ready', session: made, scene });
        else made.dispose();
      } catch (e) {
        console.error('The model could not be opened for editing', e);
        if (live)
          setLoad({
            state: 'failed',
            text: t('{file} could not be read as a 3D model.', { file }),
          });
      }
    })();
    return () => {
      live = false;
      made?.dispose();
    };
  }, [model]);

  return (
    <Dialog
      open
      wide
      onClose={() => void close()}
      backdropClose={!dirty}
      title={t('Edit meshes: {name}', { name: model.name })}
      footer={
        <button type="button" className="btn outline" onClick={() => void close()}>
          {t('Close')}
        </button>
      }
    >
      {load.state === 'loading' && (
        <p className="hint" role="status">
          {t('Loading…')}
        </p>
      )}
      {load.state === 'failed' && <ErrorAlert message={load.text} />}
      {load.state === 'ready' && (
        <Editor model={model} session={load.session} scene={load.scene} onDirty={setDirty} />
      )}
    </Dialog>
  );
}

/** The name a node is listed under; unnamed nodes are numbered in file order. */
const nodeName = (n: { name: string; index: number }) => n.name || t('Node {n}', { n: n.index });

function Editor({
  model,
  session,
  scene,
  onDirty,
}: {
  model: StoredModel;
  session: Session;
  scene: Scene;
  onDirty: (dirty: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<ReturnType<Scene['mountCanvas']>>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState(BLANK);
  // Bumped after every change to the session, so the readout and the buttons read it again.
  const [rev, setRev] = useState(0);
  // The change the last download holds.
  const [savedRev, setSavedRev] = useState(0);
  const [noGl, setNoGl] = useState(false);
  const [lost, setLost] = useState<string[]>([]);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const idBase = useId();

  useEffect(() => {
    if (!host.current) return;
    const c = scene.mountCanvas(host.current, session, pick);
    canvas.current = c;
    // null from mountCanvas means WebGL itself is missing.
    setNoGl(!c);
    return () => {
      c?.dispose();
      canvas.current = null;
    };
    // `pick` only sets state, so it is stable for this effect's purpose.
  }, [scene, session]);

  function pick(id: number) {
    // What was typed stays in the fields: a stray tap on another mesh must not lose it.
    setPicked(id);
    setNote(null);
    canvas.current?.select(id);
  }

  const parsed = useMemo(
    () =>
      parseEdit({
        move: [text.moveX, text.moveY, text.moveZ],
        turn: text.turn,
        scale: [text.scaleX, text.scaleY, text.scaleZ],
      }),
    [text],
  );
  const problems = parsed.ok ? [] : parsed.problems;
  const problemOf = (f: EditField) => problems.find((p) => p.field === f)?.text;

  const neutral = parsed.ok && isNeutral(parsed.edit);
  const apply = () => {
    if (live === null || !parsed.ok) return;
    if (neutral) return setNote({ ok: false, text: t('Nothing to apply.') });
    const r = session.apply(live, parsed.edit);
    if (r.status === 'problem') return setNote({ ok: false, text: r.problem });
    if (r.status === 'same') return setNote({ ok: false, text: t('Nothing to apply.') });
    setText(BLANK);
    setNote(null);
    setLost([]);
    setRev((x) => x + 1);
  };
  const step = (f: () => boolean) => {
    if (f()) {
      setNote(null);
      setLost([]);
      setRev((r) => r + 1);
    }
  };
  const download = async () => {
    const file = `${model.name}-edited.glb`;
    try {
      const { bytes, lost: left } = await session.exportGlb();
      const check = checkGltf(file, new Uint8Array(bytes));
      if (!check.ok) {
        setNote({
          ok: false,
          text: t('The edited file did not pass the check: {problem}', { problem: check.problem }),
        });
        return;
      }
      if (!(await saveFile(file, bytes, 'model/gltf-binary'))) return;
      setNote({ ok: true, text: t('Download started: {name}.', { name: file }) });
      setSavedRev(rev);
      setLost(left);
    } catch {
      setNote({
        ok: false,
        text: t(
          'The edited file could not be written. Try “Download edited .glb” again; if it fails again, close the editor and repeat the edit.',
        ),
      });
    }
  };

  const dirty = (session.canUndo && rev !== savedRev) || Object.values(text).some((v) => v.trim());
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  // `rev` makes these read the session again after each change.
  const left = (void rev, session.leftOut());
  const gone = new Set(left.deleted);
  const offNodes = new Set(left.hidden);
  // A node deleted (also by Redo) is no longer picked.
  const live = picked !== null && !gone.has(picked) ? picked : null;
  const now = live === null ? null : session.fields(live);
  const pickedNode = live === null ? undefined : session.nodes[live];
  const colour = live === null ? null : session.colourOf(live);
  const hidden = live !== null && session.isHidden(live);
  const panel = live !== null && session.isPanel(live);
  useEffect(() => {
    if (picked !== null && live === null) canvas.current?.select(null);
  }, [picked, live]);
  const changed = () => {
    setNote(null);
    setLost([]);
    setRev((r) => r + 1);
  };
  const toggleHidden = () => {
    if (live === null) return;
    const r = session.setHidden(live, !hidden);
    if (r.status === 'applied') changed();
  };
  const remove = () => {
    if (live === null || !pickedNode) return;
    const name = nodeName(pickedNode);
    if (session.remove(live).status !== 'applied') return;
    changed();
    setPicked(null);
    setNote({ ok: true, text: t('Deleted: {name}. Undo brings it back.', { name }) });
  };
  const toPanel = () => {
    if (live === null) return;
    const r = session.replaceWithPanel(live);
    if (r.status === 'problem') return setNote({ ok: false, text: r.problem });
    if (r.status === 'applied') changed();
  };
  const colourInput = useRef<HTMLInputElement>(null);
  const recolour = () => {
    if (live === null || !colourInput.current) return;
    const r = session.recolour(live, colourInput.current.value);
    if (r.status === 'problem') return setNote({ ok: false, text: r.problem });
    if (r.status === 'same') return setNote({ ok: false, text: t('Nothing to apply.') });
    changed();
  };

  return (
    <div className="mesh-edit">
      <div ref={host} className="mesh-canvas" />
      {noGl ? (
        <p className="hint" role="status">
          {t('The 3D view needs WebGL, which is not available here. Pick a node from the list.')}
        </p>
      ) : (
        <p className="hint">
          {t('Tap a mesh in the 3D view or a node in the list to pick it. Drag to look around.')}
        </p>
      )}
      <h3 className="list-head" id={`${idBase}-nodes`}>
        {t('Nodes of the model')}
      </h3>
      {session.nodes.length === 0 ? (
        <p className="hint">{t('This model has no nodes to edit.')}</p>
      ) : (
        <ul className="mesh-nodes" aria-labelledby={`${idBase}-nodes`}>
          {session.nodes
            .filter((n) => !gone.has(n.id))
            .map((n) => (
              <li key={n.id} style={{ paddingLeft: `${n.depth * 12}px` }}>
                <button
                  type="button"
                  className={`row-btn ${n.id === live ? 'on' : ''}`}
                  aria-pressed={n.id === live}
                  onClick={() => pick(n.id)}
                >
                  <strong>{nodeName(n)}</strong>
                  {offNodes.has(n.id) && <span className="hint"> {t('(hidden)')}</span>}
                </button>
              </li>
            ))}
        </ul>
      )}
      <section className="section" aria-label={t('Edit the picked node')}>
        {pickedNode && now ? (
          <>
            <h3>{t('Picked: {name}', { name: nodeName(pickedNode) })}</h3>
            <p className="hint num" role="status">
              {t('Position: {x}, {y}, {z} mm', {
                x: now.position[0],
                y: now.position[1],
                z: now.position[2],
              })}
              <br />
              {t('Rotation (Euler, order YXZ): {x}°, {y}°, {z}°', {
                x: now.rotation[0],
                y: now.rotation[1],
                z: now.rotation[2],
              })}
              <br />
              {t('Scale: {x}, {y}, {z}', { x: now.scale[0], y: now.scale[1], z: now.scale[2] })}
            </p>
            <p className="hint">
              {t(
                'What you type is added to the node as it is now; leave a field empty to keep it.',
              )}
            </p>
            <p className="hint">
              {t(
                'Move is along the parent’s x, y, z axes; turn is about the node’s own vertical axis; scale is a factor along the node’s own axes.',
              )}
            </p>
            <div className="dims3">
              {FIELDS.map(({ field, label, unit }) => {
                const id = `${idBase}-${field}`;
                const problem = problemOf(field);
                return (
                  <div className="field" key={field}>
                    <label htmlFor={id}>{label}</label>
                    <div className={`mm ${problem ? 'invalid' : ''}`}>
                      <input
                        id={id}
                        inputMode="decimal"
                        autoComplete="off"
                        value={text[field]}
                        aria-invalid={!!problem}
                        aria-describedby={problem ? `${id}-err` : undefined}
                        onChange={(e) => setText({ ...text, [field]: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') apply();
                        }}
                      />
                      <span className="unit">{unit}</span>
                    </div>
                    {problem && (
                      <p className="field-error" id={`${id}-err`} role="alert">
                        {problem}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="mesh-actions">
              <button
                type="button"
                className="btn sm outline"
                aria-pressed={hidden}
                onClick={toggleHidden}
              >
                {hidden ? t('Show node') : t('Hide node')}
              </button>
              <button type="button" className="btn sm outline" onClick={remove}>
                {t('Delete node')}
              </button>
              {pickedNode?.isMesh && (
                <button type="button" className="btn sm outline" disabled={panel} onClick={toPanel}>
                  {panel ? t('Replaced with a panel') : t('Replace with panel')}
                </button>
              )}
            </div>
            <p className="hint">
              {t(
                'A hidden or deleted node and the nodes inside it are left out of the new file; Undo brings them back.',
              )}
            </p>
            {colour !== null && (
              <div className="field">
                <label htmlFor={`${idBase}-colour`}>{t('Base colour')}</label>
                <div className="mesh-actions">
                  <input
                    id={`${idBase}-colour`}
                    ref={colourInput}
                    key={`${live}-${rev}`}
                    type="color"
                    defaultValue={colour}
                  />
                  <button type="button" className="btn sm outline" onClick={recolour}>
                    {t('Apply colour')}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <p className="hint">{t('Nothing is picked yet.')}</p>
        )}
        <div className="mesh-actions">
          <button
            type="button"
            className="btn sm primary"
            disabled={live === null || !parsed.ok}
            onClick={apply}
          >
            {t('Apply')}
          </button>
          <button
            type="button"
            className="btn sm outline"
            disabled={!session.canUndo}
            onClick={() => step(() => session.undo())}
          >
            {t('Undo')}
          </button>
          <button
            type="button"
            className="btn sm outline"
            disabled={!session.canRedo}
            onClick={() => step(() => session.redo())}
          >
            {t('Redo')}
          </button>
          <button
            type="button"
            className="btn sm outline"
            disabled={!session.canUndo && !session.canRedo}
            onClick={() => {
              session.reset();
              setText(BLANK);
              setNote(null);
              setRev((r) => r + 1);
            }}
          >
            {t('Reset all')}
          </button>
        </div>
      </section>
      <div className="mesh-actions">
        <button type="button" className="btn primary" onClick={() => void download()}>
          {t('Download edited .glb')}
        </button>
      </div>
      <p className="hint">
        {t(
          'The new file is written by three.js and may leave out parts of the model that three.js does not load, such as unknown extensions, animations and skins; what differs is listed after the download. The stored model and the original file are not changed.',
        )}
      </p>
      {note && (
        <p className={note.ok ? 'hint' : 'alert error'} role={note.ok ? 'status' : 'alert'}>
          {note.text}
        </p>
      )}
      {lost.length > 0 && (
        <div className="hint" role="status">
          <p>{t('Not the same as the original:')}</p>
          <ul>
            {lost.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
