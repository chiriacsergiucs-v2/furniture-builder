import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef } from 'react';

/**
 * One drag in the 3D view that follows the pointer with window listeners (walls ADR-308, wall pictures ADR-146). The
 * camera does not orbit while it runs; `clear` drops the drag's live state when it ends or the view goes. What a
 * cancel means is the caller's: `cancel` gets a cancelled pointer, another press (capture phase) and the keys.
 */
export function useDragSession(clear: () => void) {
  const get = useThree((s) => s.get);
  const cleanup = useRef<(() => void) | null>(null);
  const orbit = useCallback(
    (on: boolean) => {
      const c = get().controls as { enabled: boolean } | null;
      if (c) c.enabled = on;
    },
    [get],
  );
  const end = useCallback(() => {
    cleanup.current?.();
    cleanup.current = null;
    clear();
    orbit(true);
  }, [clear, orbit]);
  useEffect(() => end, [end]);

  const busy = useCallback(() => cleanup.current !== null, []);
  const begin = useCallback(
    (on: {
      move: (e: PointerEvent) => void;
      up: (e: PointerEvent) => void;
      cancel: (e: Event) => void;
    }) => {
      orbit(false);
      const { move, up, cancel } = on;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', cancel);
      window.addEventListener('pointerdown', cancel, true);
      window.addEventListener('keydown', cancel, true);
      window.addEventListener('keyup', cancel, true);
      cleanup.current = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', cancel);
        window.removeEventListener('pointerdown', cancel, true);
        window.removeEventListener('keydown', cancel, true);
        window.removeEventListener('keyup', cancel, true);
      };
    },
    [orbit],
  );
  return { busy, begin, end };
}
