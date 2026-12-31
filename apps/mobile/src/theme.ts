// The tokens of docs/ui-design.md (src/styles.css). The app follows the system's light or dark theme, unless the person
// chose one; the accent and primary colours of each can be changed on this device (G-588).
import { onColour } from '@furniture-builder/core/contrast';
import { useSyncExternalStore } from 'react';
import { Appearance, useColorScheme } from 'react-native';

const light = {
  page: '#eef0ee',
  card: '#ffffff',
  ink: '#22272a',
  muted: '#5a625e',
  line: '#cdd3cf',
  control: '#7f8883',
  accent: '#2d5b4c',
  primary: '#2d5b4c',
  onPrimary: '#ffffff',
  error: '#b3261e',
  warn: '#9a5b00',
  board: '#dbe7e1',
};

export type Colours = typeof light;

const dark: Colours = {
  page: '#15181a',
  card: '#1e2326',
  ink: '#e8ebe9',
  muted: '#a8b1ac',
  line: '#343c3f',
  control: '#6f7873',
  accent: '#8fc7b2',
  primary: '#3a7260',
  onPrimary: '#ffffff',
  error: '#ff9a90',
  warn: '#f0b55a',
  board: '#24403a',
};

export type ThemeChoice = 'system' | 'light' | 'dark';
export type ColourSet = 'light' | 'dark';
export type ColourName = 'accent' | 'primary';
export type Custom = Record<ColourSet, Partial<Record<ColourName, string>>>;

export const DEFAULTS: Record<ColourSet, Record<ColourName, string>> = { light, dark };
export const THEME_KEY = 'theme';
export const COLOURS_KEY = 'theme-colours';
export const HEX = /^#[0-9a-f]{6}$/;

export const parseTheme = (raw: string | undefined): ThemeChoice =>
  raw === 'light' || raw === 'dark' ? raw : 'system';

/** Saved colours; anything that is not a `#rrggbb` value of a known name is left at its default. */
export function parseColours(raw: string | undefined): Custom {
  const out: Custom = { light: {}, dark: {} };
  try {
    const data = JSON.parse(raw ?? '{}') as Partial<Record<ColourSet, Record<string, unknown>>>;
    for (const set of ['light', 'dark'] as const)
      for (const name of ['accent', 'primary'] as const) {
        const v = data?.[set]?.[name];
        if (typeof v === 'string' && HEX.test(v)) out[set][name] = v;
      }
  } catch {
    // The defaults.
  }
  return out;
}

let custom: Custom = { light: {}, dark: {} };
let version = 0;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const current = () => version;

export function applyTheme(choice: ThemeChoice) {
  Appearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
}

export function applyColours(next: Custom) {
  custom = next;
  version++;
  listeners.forEach((l) => l());
}

/** A hook giving what `make` builds from the current theme's colours; built once per theme and colour change. */
export function themed<T>(make: (colours: Colours) => T): () => T {
  const built = new Map<string, T>();
  return () => {
    const at = useSyncExternalStore(subscribe, current);
    const set: ColourSet = useColorScheme() === 'dark' ? 'dark' : 'light';
    const key = `${set}${at}`;
    let made = built.get(key);
    if (made === undefined) {
      const colours = { ...(set === 'dark' ? dark : light), ...custom[set] };
      // A pale custom primary takes black text.
      made = make({ ...colours, onPrimary: onColour(colours.primary) });
      built.set(key, made);
    }
    return made;
  };
}
