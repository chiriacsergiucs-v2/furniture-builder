import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const PATHS = {
  designs: 'M3 4h8v7H3zM13 4h8v7h-8zM3 13h8v7H3zM13 13h8v7h-8z',
  drawing: 'M4 3h16v18H4zM12 3v18M4 12h8',
  cutlist: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  view3d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
};

/** The picture above a tab's label; a screen reader hears the label only. */
export function TabIcon({ tab, colour }: { tab: keyof typeof PATHS; colour: string }) {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path
          d={PATHS[tab]}
          stroke={colour}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </View>
  );
}
