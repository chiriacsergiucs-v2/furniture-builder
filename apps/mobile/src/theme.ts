// The tokens of docs/ui-design.md (src/styles.css). The app follows the system's light or dark theme.
import { useColorScheme } from 'react-native';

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

/** A hook giving what `make` builds from the current theme's colours; both themes are built once. */
export function themed<T>(make: (colours: Colours) => T): () => T {
  const day = make(light);
  const night = make(dark);
  return () => (useColorScheme() === 'dark' ? night : day);
}
