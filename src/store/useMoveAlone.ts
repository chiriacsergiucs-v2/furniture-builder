import { useSyncExternalStore } from 'react';
import { createListeners } from './deviceValue';

/**
 * **Move alone** (ADR-251; one move only since N482): off by default and never stored. On, the next drag, arrow-key
 * move or Move to action acts as if Alt were held for connections: the piece moves without its connected neighbours.
 * That move turns it off again (user 2026-12-06: "a one-time toggle 'move alone' which appears when move is also on,
 * so it moves separately"), so a forgotten toggle cannot tear the next snapped run apart. Phones have no Alt key; this
 * is their path.
 */
const { subscribe, notify } = createListeners();
let on = false;

/** The toggle as it is now, for handlers outside React. */
export const moveAloneIsOn = () => on;

function setMoveAlone(v: boolean) {
  if (on === v) return;
  on = v;
  notify();
}

/** Whether this move goes alone; using it turns the toggle off (one move only). */
export function takeMoveAlone(): boolean {
  const was = on;
  setMoveAlone(false);
  return was;
}

export function useMoveAlone(): [boolean, (v: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => on), setMoveAlone];
}
