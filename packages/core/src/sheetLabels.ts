/** How a part's text is fitted inside its rectangle on a sheet layout (screen and print). */

/** Font size and turn that fit `text` inside a part `l` × `w` (sheet units), at most `fs`. */
export function fitText(text: string, l: number, w: number, fs: number) {
  const em = text.length * 0.62;
  const across = Math.min(fs, (l * 0.9) / em, w * 0.75);
  const upright = Math.min(fs, (w * 0.9) / em, l * 0.75);
  return upright > across * 1.2 ? { size: upright, turn: true } : { size: across, turn: false };
}

/** A part's name cut to the room its rect gives, ending in "…" (mobile review 2026-12-09, F15); the full name is
 * the part's title and its accessible name. */
export function clipLabel(text: string, room: number, size: number): string {
  const fits = Math.floor((room * 0.9) / (size * 0.62));
  if (text.length <= fits) return text;
  return fits < 4 ? '' : `${text.slice(0, fits - 1).trimEnd()}…`;
}
