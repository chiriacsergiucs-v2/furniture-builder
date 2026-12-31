// Appearance: the light or dark theme and the accent and primary colours of each, kept on this device only.
import { t } from '@furniture-builder/i18n';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from './Button';
import { phone } from './device';
import { Choice, Commit, Heading, Note, Page, Row, Status } from './form';
import {
  applyColours,
  applyTheme,
  COLOURS_KEY,
  DEFAULTS,
  HEX,
  parseColours,
  parseTheme,
  THEME_KEY,
  themed,
  type ColourName,
  type ColourSet,
  type Custom,
  type ThemeChoice,
} from './theme';

const SWATCHES = ['#2d5b4c', '#1f5f99', '#6a4c93', '#a23b3b', '#9a5b00', '#3f4a50'];
// The dark accent is drawn on the dark cards as text and lines, so it gets light tones (4.5:1 or more on #1e2326).
const DARK_ACCENT_SWATCHES = ['#8fc7b2', '#8ab8e8', '#bfa8e6', '#f2a09a', '#e3b268', '#b4c0c8'];
const swatchName = (c: string): string =>
  ({
    '#2d5b4c': t('Green'),
    '#8fc7b2': t('Green'),
    '#1f5f99': t('Blue'),
    '#8ab8e8': t('Blue'),
    '#6a4c93': t('Purple'),
    '#bfa8e6': t('Purple'),
    '#a23b3b': t('Red'),
    '#f2a09a': t('Red'),
    '#9a5b00': t('Brown'),
    '#e3b268': t('Brown'),
    '#3f4a50': t('Slate grey'),
    '#b4c0c8': t('Slate grey'),
  })[c] ?? c;

const useInk = themed((colours) => colours.ink);

export default function AppearancePlace() {
  const [theme, setTheme] = useState(() => parseTheme(phone.setting(THEME_KEY)));
  const [colours, setColours] = useState(() => parseColours(phone.setting(COLOURS_KEY)));
  const [error, setError] = useState('');
  const ink = useInk();

  const save = (next: Custom) => {
    setColours(next);
    applyColours(next);
    setError(
      phone.saveSetting(COLOURS_KEY, JSON.stringify(next))
        ? ''
        : t('The setting could not be saved on this device.'),
    );
  };
  const choose = (next: ThemeChoice) => {
    setTheme(next);
    applyTheme(next);
    setError(
      phone.saveSetting(THEME_KEY, next) ? '' : t('The setting could not be saved on this device.'),
    );
  };
  const set = (set: ColourSet, name: ColourName, value: string | undefined) => {
    if (value !== undefined && !HEX.test(value))
      return setError(t('Type a colour as # and six digits or letters a to f.'));
    const rest = { ...colours[set] };
    if (value === undefined || value === DEFAULTS[set][name]) delete rest[name];
    else rest[name] = value;
    save({ ...colours, [set]: rest });
  };

  return (
    <Page>
      <Choice<ThemeChoice>
        label={t('Theme')}
        value={theme}
        options={[
          { value: 'system', label: t('As the phone') },
          { value: 'light', label: t('Light theme') },
          { value: 'dark', label: t('Dark theme') },
        ]}
        onChange={choose}
      />
      <Status text={error || undefined} error />
      {(['light', 'dark'] as const).map((s) => (
        <View key={s}>
          <Heading>{s === 'light' ? t('Light theme') : t('Dark theme')}</Heading>
          {(['accent', 'primary'] as const).map((name) => {
            const label = name === 'accent' ? t('Accent') : t('Primary');
            const value = colours[s][name] ?? DEFAULTS[s][name];
            return (
              <View key={name}>
                <Commit
                  key={value}
                  label={t('{set}: {colour}', {
                    set: s === 'light' ? t('Light theme') : t('Dark theme'),
                    colour: label,
                  })}
                  value={value}
                  onCommit={(text) => set(s, name, text.trim().toLowerCase())}
                />
                <Row>
                  {(s === 'dark' && name === 'accent' ? DARK_ACCENT_SWATCHES : SWATCHES).map(
                    (c) => (
                      <Pressable
                        key={c}
                        accessibilityRole="button"
                        accessibilityLabel={`${label}: ${swatchName(c)}`}
                        accessibilityState={{ selected: c === value }}
                        onPress={() => set(s, name, c)}
                        // The chosen one has a ring in the text colour with a gap inside: clear on either theme.
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 24,
                          padding: 4,
                          borderWidth: 3,
                          borderColor: c === value ? ink : 'transparent',
                        }}
                      >
                        <View style={{ flex: 1, borderRadius: 24, backgroundColor: c }} />
                      </Pressable>
                    ),
                  )}
                  <Button
                    label={t('Reset')}
                    name={t('Reset {name}', { name: label })}
                    disabled={!colours[s][name]}
                    onPress={() => set(s, name, undefined)}
                  />
                </Row>
              </View>
            );
          })}
        </View>
      ))}
      <Note>{t('Changes apply at once and stay on this device.')}</Note>
    </Page>
  );
}
