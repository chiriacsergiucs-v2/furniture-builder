import type { Handle } from '@furniture-builder/core/types';

/** The handle choices of a project or a definition list; `''` is "not set here". */
export const HANDLES: Record<string, Handle | null> = {
  bar: { kind: 'bar' },
  knob: { kind: 'knob' },
  push: { kind: 'push' },
  none: null,
};
export const handleValue = (h: Handle | null | undefined) =>
  h === undefined ? '' : h === null ? 'none' : h.kind;
