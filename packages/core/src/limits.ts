/**
 * The furthest a piece may sit from the origin on x or z, and the largest length a size field takes, in mm.
 * One definition for the position fields in `src/ui` and the variable range in `variables.ts`. No imports.
 */
export const POSITION_MIN = -20000;
export const POSITION_MAX = 20000;

/**
 * The most shelves and drawers one space holds (G-546, user pick 2026-12-10 "One limit: 12/10", then "Load, then
 * warn"): the editors stop here and the model reports more as an error that blocks export. Saved and imported designs
 * with more still load (their validation keeps its wider bound), so the user can reduce them.
 */
export const MAX_SHELVES = 12;
export const MAX_DRAWERS = 10;

/** The spacing of shelf pin holes in a row, mm. */
export const PIN_PITCH = 32;

/** Largest handle depth accepted (ADR-330): an input bound, not a property of any handle. */
export const HANDLE_DEPTH_MAX = 500;
