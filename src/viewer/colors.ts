// Colours of the 3D view. WebGL cannot read CSS variables, so these mirror the light tokens in src/styles.css.
/** `--ok`: the selection tint. */
export const OK = '#2d5b4c';
/** `--error`: errors and repair previews. */
export const ERROR = '#b3261e';
/** A dragged piece that snapped. Not a token: `--ok` equals the selection tint and would hide the snap. */
export const SNAP = '#2e7d4f';
