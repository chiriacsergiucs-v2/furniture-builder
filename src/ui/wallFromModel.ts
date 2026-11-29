import { t } from '@furniture-builder/i18n';
import type { Room, WallFinish } from '../core/room';
import { importImage } from '../persist/images';
import { applyWallFinish } from './wallFinishTarget';
import { heldScanFor } from './roomScanHold';

type Held = NonNullable<ReturnType<typeof heldScanFor>>;

/** One wall of the held model as that wall's background: drawn, stored as a picture, applied (ADR-145, ADR-146). */
type WallFromModel = { ok: true } | { ok: false; problem: string } | { stale: true };

/**
 * The one step both the per-wall button and "Use this room" use: draw wall `wall` from the model, keep it with
 * `importImage`, apply it with `applyWallFinish` (a new picture covers the whole wall). `isStale` is asked after each
 * await; when it says so the work stops quietly. Never throws.
 */
export async function wallFromModel(
  projectId: string,
  room: Room,
  wall: number,
  held: Pick<Held, 'scene' | 'rotationDeg'>,
  isStale: () => boolean,
): Promise<WallFromModel> {
  let drawn: { ok: true; file: File } | { ok: false; problem: string };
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
  if (isStale()) return { stale: true };
  if (!r.ok) return { ok: false, problem: r.problem };
  const next: Omit<WallFinish, 'wall'> = {
    colour: r.color,
    image: { id: r.image.id, name: r.image.name },
  };
  return applyWallFinish(projectId, room, wall, next)
    ? { ok: true }
    : {
        ok: false,
        problem: t('The prepared picture was not applied because its wall or background changed.'),
      };
}

/**
 * Every wall of the room, one after another (one WebGL context at a time). A wall that fails keeps its background and
 * its reason is returned; the others still run. `onWall` reports "wall n of m" before each. Stops quietly when stale.
 */
export async function wallsFromModel(
  projectId: string,
  room: Room,
  held: Pick<Held, 'scene' | 'rotationDeg'>,
  isStale: () => boolean,
  onWall: (n: number, of: number) => void,
): Promise<{ drawn: number; total: number; problems: string[]; stopped: boolean }> {
  const total = room.outline.length;
  const problems: string[] = [];
  let drawn = 0;
  for (let w = 0; w < total; w++) {
    if (isStale()) return { drawn, total, problems, stopped: true };
    onWall(w + 1, total);
    const r = await wallFromModel(projectId, room, w, held, isStale);
    if ('stale' in r) return { drawn, total, problems, stopped: true };
    if (r.ok) drawn++;
    else
      problems.push(
        `${t('Wall {n}', { n: w + 1 })}: ${r.problem} ${t('{name} keeps its current background.', { name: t('Wall {n}', { n: w + 1 }) })}`,
      );
  }
  return { drawn, total, problems, stopped: false };
}
