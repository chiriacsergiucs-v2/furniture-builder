// ADR-326: a board's leftover pieces, a design's (ADR-302) or a project's (ADR-317), as `src/ui/Sheets.tsx` edits
// them. A refused change says why and changes nothing. No screen code.
import {
  leftoverListProblem,
  sheetOf,
  upgradeDesign,
  validateDesign,
} from '@furniture-builder/core/design';
import { kitBlocked } from '@furniture-builder/core/kit';
import {
  moveProjectLeftovers,
  withProjectLeftovers,
  type Project,
} from '@furniture-builder/core/projectDoc';
import type { Design, Leftover, Material } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import { commit, type Change } from './projectEdit';

/** The largest side of a leftover piece, mm (ADR-302). */
const MAX_SIDE = 20_000;

/** The smallest side that leaves something after the trim on both edges. */
const minSide = (m: Material) => 2 * sheetOf(m).trim + 1;

export const newLeftover = (m: Material): Leftover => {
  const sheet = sheetOf(m);
  return { length: Math.round(sheet.length / 2), width: Math.round(sheet.width / 2) };
};

/** A typed side in whole mm; null when it is not one. Never rounded or clamped. */
export function parseSide(text: string, m: Material): number | null {
  const n = /^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN;
  return n >= minSide(m) && n <= MAX_SIDE ? n : null;
}

export const sideProblem = (m: Material) =>
  t('A whole number from {min} to {max} mm', { min: minSide(m), max: MAX_SIDE });

export function designLeftovers(
  design: Design,
  materialId: string,
  list: Leftover[],
): { ok: true; design: Design } | { ok: false; error: string } {
  const problem = leftoverListProblem(list);
  if (problem) return { ok: false, error: problem };
  const current = upgradeDesign(design);
  const next: Design = {
    ...current,
    materials: current.materials.map((m) => {
      if (m.id !== materialId) return m;
      const { leftovers: _was, ...rest } = m;
      void _was;
      return list.length ? { ...rest, leftovers: list } : rest;
    }),
  };
  const error = kitBlocked(design, next) ?? validateDesign(next)[0];
  return error ? { ok: false, error } : { ok: true, design: next };
}

export function projectLeftovers(project: Project, key: string, list: Leftover[]): Change {
  const problem = leftoverListProblem(list);
  if (problem) return { ok: false, errors: [problem] };
  return commit(project, withProjectLeftovers(project, key, list));
}

/** Leftovers of a board no piece uses, moved to a board that is laid out (G-714). */
export function moveLeftovers(project: Project, from: string, to: string): Change {
  const moved = moveProjectLeftovers(project, from, to);
  if (!moved.ok)
    return {
      ok: false,
      errors: [t('Cannot move these leftovers: {problem}', { problem: moved.problem })],
    };
  return commit(project, moved.project);
}
