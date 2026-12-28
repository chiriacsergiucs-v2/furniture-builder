import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Says a status message on iOS, which has no live regions; Android reads the view marked `accessibilityLiveRegion`.
 * `raised` says it again when the same words are raised again.
 */
export function useAnnounce(message: string, raised?: unknown): void {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message, raised]);
}
