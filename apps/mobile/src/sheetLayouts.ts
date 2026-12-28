// ADR-326: what the Sheets list lays out and says. The jobs are the web app's own (the cut list without the parts
// already owned, ADR-271, through `nestingJobs`); the label rules follow `src/ui/Sheets.tsx`. Pure.
import { cutlist, type CutRow } from '@furniture-builder/core/cutlist';
import type { NestJob, NestResult } from '@furniture-builder/core/nesting';
import { nestingJobs } from '@furniture-builder/core/nesting/fromDesign';
import { applyOwned } from '@furniture-builder/core/owned';
import type { Design, FurnitureModel } from '@furniture-builder/core/types';

export function sheetInput(
  design: Design,
  model: FurnitureModel,
): { jobs: NestJob[]; rows: CutRow[] } {
  const all = cutlist(model, design.materials);
  return nestingJobs(design, model, applyOwned(all, design.ownedParts, design.materials).cut);
}

/** The parts not placed, counted by part and reason. */
export function unplacedOf(result: NestResult) {
  const found = new Map<string, { key: string; reason: string; n: number }>();
  for (const { key, reason } of result.unplaced) {
    const id = `${key}|${reason}`;
    const entry = found.get(id) ?? { key, reason, n: 0 };
    entry.n++;
    found.set(id, entry);
  }
  return [...found.values()];
}

/** Light or dark text on a board colour (WCAG relative luminance); 'dark' when it is not a hex colour. */
export function textOnColor(hex: string): 'light' | 'dark' {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 'dark';
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  const lin = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  return 1.05 / (lum + 0.05) > (lum + 0.05) / 0.05 ? 'light' : 'dark';
}

/** Font size and turn that fit `text` inside a part `l` × `w` (sheet units), at most `fs`. */
export function fitText(text: string, l: number, w: number, fs: number) {
  const em = text.length * 0.62;
  const across = Math.min(fs, (l * 0.9) / em, w * 0.75);
  const upright = Math.min(fs, (w * 0.9) / em, l * 0.75);
  return upright > across * 1.2 ? { size: upright, turn: true } : { size: across, turn: false };
}

/** A part's name cut to the room its rectangle gives, ending in "…". */
export function clipLabel(text: string, room: number, size: number): string {
  const fits = Math.floor((room * 0.9) / (size * 0.62));
  if (text.length <= fits) return text;
  return fits < 4 ? '' : `${text.slice(0, fits - 1).trimEnd()}…`;
}
