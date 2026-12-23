/** The app's own address (no query, no #part), for share links. */
export const appBase = () =>
  typeof location === 'undefined' ? '' : `${location.origin}${location.pathname}`;
