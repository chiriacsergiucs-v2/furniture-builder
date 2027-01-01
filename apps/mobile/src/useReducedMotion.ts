import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// Read at import, so a modal that opens on its first render already knows the setting.
let now = false;
void AccessibilityInfo.isReduceMotionEnabled().then((on) => (now = on));
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => (now = on));

/** Whether the phone asks for less motion (its Reduce Motion setting). */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(now);
  useEffect(() => {
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}
