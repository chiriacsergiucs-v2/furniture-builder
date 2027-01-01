import { useEffect, useRef } from 'react';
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

/** As `useAnnounce`, for a value that is on screen from the start: only a change is said, never the first one. */
export function useAnnounceChange(message: string): void {
  const last = useRef(message);
  useEffect(() => {
    if (last.current === message) return;
    last.current = message;
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);
}
