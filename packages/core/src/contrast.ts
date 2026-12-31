/**
 * Whether a label drawn on a colour reads better in light or dark text (WCAG relative luminance, contrast against
 * white versus black); 'dark' for anything that is not a 3- or 6-digit hex colour.
 */
export function textOnColor(hex: string): 'light' | 'dark' {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 'dark';
  const h = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  const lin = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const lum = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  // Contrast with white is 1.05 / (lum + 0.05); with black (lum + 0.05) / 0.05.
  return 1.05 / (lum + 0.05) > (lum + 0.05) / 0.05 ? 'light' : 'dark';
}

/** White or black, whichever reads better on the colour. */
export const onColour = (hex: string): '#ffffff' | '#000000' =>
  textOnColor(hex) === 'light' ? '#ffffff' : '#000000';
