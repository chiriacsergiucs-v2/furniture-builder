// A typed field saves when it loses focus, which a tap on a button does not do (ADR-326).
import { useEffect, useState } from 'react';
import { TextInput } from 'react-native';
import { latest } from './latest';

/** Runs `action` after the focused field has given up its text, as the render after that has it. */
export function useCommitted<A extends unknown[]>(action: (...args: A) => void) {
  const [held] = useState(() => latest<(...args: A) => void>());
  useEffect(() => held.set(action));
  return (...args: A) => {
    const field = TextInput.State.currentlyFocusedInput();
    if (!field) return held.get()?.(...args);
    field.blur();
    setTimeout(() => held.get()?.(...args), 100);
  };
}
