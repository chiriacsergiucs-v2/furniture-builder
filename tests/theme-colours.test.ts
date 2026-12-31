// @vitest-environment jsdom
// Accent and primary colours of the light and dark sets (G-588): defaults equal src/styles.css, bad saved values are
// dropped (never repaired), and the rules use the dark set's selectors so a light colour never reaches the dark set.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  parseThemeColours,
  resetAllThemeColours,
  resetThemeColour,
  setThemeColour,
  THEME_COLOURS,
  themeColourCss,
} from '../src/store/themeColours';

const css = readFileSync('src/styles.css', 'utf8');
const root = /:root\s*{([^}]*)}/.exec(css)![1];
const dark = /:root\[data-theme='dark'\]\s*{([^}]*)}/.exec(css)![1];
const token = (block: string, name: string) =>
  new RegExp(`${name}:\\s*([^;\\s]+);`).exec(block)?.[1];
const styleText = () => document.getElementById('fb-theme-colours')?.textContent ?? '';

describe('phone dark accent swatches', () => {
  it('each reads at 4.5:1 or more on the dark card', () => {
    const source = readFileSync('apps/mobile/src/AppearancePlace.tsx', 'utf8');
    const list = /DARK_ACCENT_SWATCHES = \[([^\]]*)\]/.exec(source)![1]!;
    const swatches = list.match(/#[0-9a-f]{6}/g)!;
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    expect(swatches).toHaveLength(6);
    for (const c of swatches)
      expect((lum(c) + 0.05) / (lum('#1e2326') + 0.05), c).toBeGreaterThanOrEqual(4.5);
  });
});

describe('theme colours', () => {
  beforeEach(() => {
    resetAllThemeColours();
  });

  it('each default equals its token in styles.css (dark falls back to :root)', () => {
    for (const c of THEME_COLOURS) {
      expect(token(root, c.name), c.name).toBe(c.light);
      expect(token(dark, c.name) ?? token(root, c.name), c.name).toBe(c.dark);
      expect(token(dark, c.hover) ?? token(root, c.hover), c.hover).toBe(c.darkHover);
    }
  });

  it('keeps #rrggbb values of known names and drops the rest', () => {
    const r = parseThemeColours(
      JSON.stringify({
        light: { '--accent': '#ff0000', '--primary': 'red', '--ink': '#000000' },
        dark: { '--primary': '#112233' },
        sepia: {},
      }),
    );
    expect(r.values).toEqual({
      light: { '--accent': '#ff0000' },
      dark: { '--primary': '#112233' },
    });
    expect(r.ignored).toBe(3);
    expect(parseThemeColours('{bad').ignored).toBe(1);
    expect(parseThemeColours(null)).toEqual({ values: { light: {}, dark: {} }, ignored: 0 });
  });

  it('a light colour goes on :root and the dark set restates its default', () => {
    const out = themeColourCss({ light: { '--accent': '#ff0000' }, dark: {} });
    expect(out).toContain(':root { --accent: #ff0000;');
    expect(out).toContain(
      ":root[data-theme='dark'] { --accent: #f2c230; --accent-hover: #ebb81c; }",
    );
    expect(out).toContain(":root:not([data-theme='light'])");
  });

  it('a dark colour goes only under the dark selectors', () => {
    const out = themeColourCss({ light: {}, dark: { '--primary': '#112233' } });
    expect(out).not.toMatch(/^:root \{/m);
    expect(out).toContain(":root[data-theme='dark'] { --primary: #112233;");
    expect(themeColourCss({ light: {}, dark: {} })).toBe('');
  });

  it('a changed primary brings the text colour that reads on it, an accent does not', () => {
    const pale = themeColourCss({ light: { '--primary': '#f2e9a0' }, dark: {} });
    expect(pale).toMatch(/^:root \{[^}]*--on-primary: #000000;/m);
    // The dark set restates its own default primary, so it takes that colour's text, not the light one's.
    expect(pale).toMatch(/\[data-theme='dark'\] \{[^}]*--on-primary: #ffffff;/);
    const deep = themeColourCss({ light: {}, dark: { '--primary': '#112233' } });
    expect(deep).toContain('--on-primary: #ffffff;');
    expect(themeColourCss({ light: { '--accent': '#f2e9a0' }, dark: {} })).not.toContain(
      '--on-primary',
    );
  });

  it('set writes the style element and saves it; its default or a reset removes it', () => {
    setThemeColour('light', '--primary', '#AA0000');
    expect(styleText()).toContain('--primary: #aa0000;');
    expect(JSON.parse(localStorage.getItem('fb:theme-colours')!)).toEqual({
      light: { '--primary': '#aa0000' },
      dark: {},
    });
    setThemeColour('light', '--primary', 'nope');
    expect(styleText()).toContain('--primary: #aa0000;');
    resetThemeColour('light', '--primary');
    expect(document.getElementById('fb-theme-colours')).toBeNull();
    expect(localStorage.getItem('fb:theme-colours')).toBeNull();
    setThemeColour('dark', '--primary', '#3a7260');
    expect(localStorage.getItem('fb:theme-colours')).toBeNull();
  });
});
