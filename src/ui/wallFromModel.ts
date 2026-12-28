import { t } from '@furniture-builder/i18n';
import type { Room, WallFinish } from '@furniture-builder/core/room';
import { importImage } from '../persist/images';
import { useDesign } from '../store/designStore';
import { deleteImages } from '../store/libraryStore';
import { applyWallFinish } from './wallFinishTarget';
import { heldScanFor } from './roomScanHold';

type Held = NonNullable<ReturnType<typeof heldScanFor>>;

/** One wall of the held model as that wall's background: drawn, stored as a picture, applied (ADR-145, ADR-146). */
type Applied = { ok: true; note?: string } | { ok: false; problem: string };
type WallFromModel = Applied | { stale: true };
/** A wall drawn and stored, not applied yet: `apply` puts it on the wall, or removes it when the wall changed. */
type Prepared =
  { ok: true; apply: () => Applied } | { ok: false; problem: string } | { stale: true };

/** One wall drawn from the model and applied: the per-wall button. Never throws. */
export async function wallFromModel(
  ...args: Parameters<typeof prepareWall>
): Promise<WallFromModel> {
  const r = await prepareWall(...args);
  return 'apply' in r ? r.apply() : r;
}

/**
 * The one step both the per-wall button and "Use this room" use: draw wall `wall` from the model, keep it with
 * `importImage`, ready to apply with `applyWallFinish` (a new picture covers the whole wall). `isStale` is asked after
 * each await; when it says so the work stops quietly. Never throws.
 */
async function prepareWall(
  projectId: string,
  room: Room,
  wall: number,
  held: Pick<Held, 'scene' | 'rotationDeg'>,
  isStale: () => boolean,
): Promise<Prepared> {
  let drawn: Awaited<ReturnType<typeof import('../persist/gltfRoom').drawWall>>;
  try {
    const { drawWall } = await import('../persist/gltfRoom');
    drawn = await drawWall(held.scene, room, wall, held.rotationDeg);
  } catch (e) {
    console.error('wall picture from the model failed', e);
    drawn = { ok: false, problem: t('The 3D model could not draw this wall.') };
  }
  if (isStale()) return { stale: true };
  if (!drawn.ok) return drawn;
  const r = await importImage(drawn.file);
  if (!r.ok) return { ok: false, problem: r.problem };
  // The picture was just stored under a new id and nothing refers to it yet, so a wall that does not take it can drop
  // it without touching any other wall's picture.
  const drop = async () => {
    try {
      await deleteImages([r.image.id]);
    } catch (e) {
      console.error('could not remove an unused wall picture', e);
    }
  };
  if (isStale()) {
    await drop();
    return { stale: true };
  }
  const next: Omit<WallFinish, 'wall'> = {
    colour: r.color,
    image: { id: r.image.id, name: r.image.name },
  };
  const apply = (): Applied => {
    if (!applyWallFinish(projectId, room, wall, next)) {
      void drop();
      return {
        ok: false,
        problem: t('The prepared picture was not applied because its wall or background changed.'),
      };
    }
    if (!drawn.ok || !drawn.scaledDown) return { ok: true };
    return {
      ok: true,
      // A picture drawn smaller than asked is told, not hidden (G-631).
      note: t(
        '{name} was drawn at {p} pixels per metre instead of {q}, because its picture would be longer than {max} pixels.',
        {
          name: t('Wall {n}', { n: wall + 1 }),
          p: drawn.scaledDown.pxPerMetre,
          q: drawn.scaledDown.askedPxPerMetre,
          max: drawn.scaledDown.maxPx,
        },
      ),
    };
  };
  return { ok: true, apply };
}

/**
 * Every wall of the room, one after another (one WebGL context at a time). A wall that fails keeps its background and
 * its reason is returned; the others still run. `onWall` reports "wall n of m" before each. Stops quietly when stale.
 * The pictures go on together at the end (or at the stop), as one undo step and one save (G-632).
 */
export async function wallsFromModel(
  projectId: string,
  room: Room,
  held: Pick<Held, 'scene' | 'rotationDeg'>,
  isStale: () => boolean,
  onWall: (n: number, of: number) => void,
): Promise<{
  drawn: number;
  total: number;
  done: number[];
  problems: string[];
  notes: string[];
  stopped: boolean;
}> {
  const total = room.outline.length;
  const problems: string[] = [];
  const notes: string[] = [];
  const done: number[] = [];
  const ready: { wall: number; apply: () => Applied }[] = [];
  const failed = (w: number, problem: string) =>
    problems.push(
      `${t('Wall {n}', { n: w + 1 })}: ${problem} ${t('{name} keeps its current background.', { name: t('Wall {n}', { n: w + 1 }) })}`,
    );
  let stopped = false;
  for (let w = 0; w < total && !stopped; w++) {
    if (isStale()) stopped = true;
    else {
      onWall(w + 1, total);
      const r = await prepareWall(projectId, room, w, held, isStale);
      if ('stale' in r) stopped = true;
      else if (r.ok) ready.push({ wall: w, apply: r.apply });
      else failed(w, r.problem);
    }
  }
  useDesign.getState().transact(t('Wall pictures from the 3D model'), () => {
    for (const { wall, apply } of ready) {
      const r = apply();
      if (!r.ok) {
        failed(wall, r.problem);
        continue;
      }
      done.push(wall + 1);
      if (r.note) notes.push(r.note);
    }
  });
  return { drawn: done.length, total, done, problems, notes, stopped };
}
