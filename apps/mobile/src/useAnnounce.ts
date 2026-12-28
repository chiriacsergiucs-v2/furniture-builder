import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Says a status message on iOS, which has no live regions; Android reads the view marked `accessibilityLiveRegion`.
 * `everywhere`: the message has no such view, so Android is told here too (never both, or it is said twice).
 * `raised` says it again when the same words are raised again.
 */
export function useAnnounce(message: string, raised?: unknown, everywhere = false): void {
  useEffect(() => {
    if (message && (everywhere || Platform.OS === 'ios'))
      AccessibilityInfo.announceForAccessibility(message);
  }, [message, raised, everywhere]);
}
