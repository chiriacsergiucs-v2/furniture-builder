import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { t } from '@furniture-builder/i18n';
import { checkGltf } from '../core/model3d';
import { isNeutral, parseEdit, type EditField } from '../core/meshEdit';
import type { StoredModel } from '../store/libraryStore';
import { Dialog } from './Dialog';
import { ErrorAlert } from './controls';

/**
 * Edit meshes (ADR-309): a tool of its own, opened from My 3D models. It reads the stored file's bytes, lets the user
 * pick a node (from the list or by a tap on its 3D view), move, turn and scale it by typed values, and downloads a new
 * .glb. It never writes the stored model, the project or the original file. This module is loaded on demand; the three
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
  useEffect(() => {
    let live = true;
    let made: Session | undefined;
    (async () => {
      const file = `${model.name}.${model.format}`;
      const check = checkGltf(file, new Uint8Array(model.bytes));
      if (!check.ok) return live && setLoad({ state: 'failed', text: check.problem });
      try {
        const scene = await import('../viewer/meshEditScene');
        made = await scene.openSession(model.bytes);
        if (live) setLoad({ state: 'ready', session: made, scene });
        else made.dispose();
      } catch {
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
      onClose={onClose}
      title={t('Edit meshes: {name}', { name: model.name })}
      footer={
        <button type="button" className="btn outline" onClick={onClose}>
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
      {load.state === 'ready' && <Editor model={model} session={load.session} scene={load.scene} />}
    </Dialog>
  );
}

/** The name a node is listed under; unnamed nodes are numbered in file order. */
const nodeName = (n: { name: string; index: number }) => n.name || t('Node {n}', { n: n.index });

function Editor({ model, session, scene }: { model: StoredModel; session: Session; scene: Scene }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<ReturnType<Scene['mountCanvas']>>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState(BLANK);
  // Bumped after every change to the session, so the readout and the buttons read it again.
  const [rev, setRev] = useState(0);
  const [noGl, setNoGl] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const idBase = useId();

  useEffect(() => {
    const c = host.current ? scene.mountCanvas(host.current, session, pick) : null;
    canvas.current = c;
    setNoGl(!c);
    return () => {
      c?.dispose();
      canvas.current = null;
    };
    // `pick` only sets state, so it is stable for this effect's purpose.
  }, [scene, session]);

  function pick(id: number) {
    setPicked(id);
    setText(BLANK);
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

  const apply = () => {
    if (picked === null || !parsed.ok || isNeutral(parsed.edit)) return;
    if (session.apply(picked, parsed.edit)) {
      setText(BLANK);
      setNote(null);
      setRev((r) => r + 1);
    }
  };
  const step = (f: () => boolean) => {
    if (f()) {
      setNote(null);
      setRev((r) => r + 1);
    }
  };
  const download = async () => {
    const file = `${model.name}-edited.glb`;
    try {
      const bytes = await session.exportGlb();
      const check = checkGltf(file, new Uint8Array(bytes));
      if (!check.ok) {
        setNote({
          ok: false,
          text: t('The edited file did not pass the check: {problem}', { problem: check.problem }),
        });
        return;
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: 'model/gltf-binary' }));
      Object.assign(document.createElement('a'), { href: url, download: file }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNote({ ok: true, text: t('Saved {name}.', { name: file }) });
    } catch (e) {
      setNote({
        ok: false,
        text: t('The edited file could not be written: {message}', {
          message: e instanceof Error ? e.message : String(e),
        }),
      });
    }
  };

  // `rev` makes this read the session again after each change.
  const now = picked === null ? null : (void rev, session.fields(picked));
  const pickedNode = picked === null ? undefined : session.nodes[picked];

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
          {session.nodes.map((n) => (
            <li key={n.id} style={{ paddingLeft: `${n.depth * 12}px` }}>
              <button
                type="button"
                className={`row-btn ${n.id === picked ? 'on' : ''}`}
                aria-pressed={n.id === picked}
                onClick={() => pick(n.id)}
              >
                <strong>{nodeName(n)}</strong>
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
              {t('Now: move {x}, {y}, {z} mm; turn {deg}°; scale {sx}, {sy}, {sz}', {
                x: now.move[0],
                y: now.move[1],
                z: now.move[2],
                deg: now.turnDeg,
                sx: now.scale[0],
                sy: now.scale[1],
                sz: now.scale[2],
              })}
            </p>
            <p className="hint">
              {t(
                'What you type is added to the node as it is now; leave a field empty to keep it. Move is along the model’s x, y, z; turn is about the vertical axis; scale is a factor above 0.',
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
          </>
        ) : (
          <p className="hint">{t('Nothing is picked yet.')}</p>
        )}
        <div className="mesh-actions">
          <button
            type="button"
            className="btn sm primary"
            disabled={picked === null}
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
          'The new file is written by three.js and may leave out parts of the model that three.js does not load, such as unknown extensions. The stored model and the original file are not changed.',
        )}
      </p>
      {note && (
        <p className={note.ok ? 'hint' : 'alert error'} role={note.ok ? 'status' : 'alert'}>
          {note.text}
        </p>
      )}
    </div>
  );
}
