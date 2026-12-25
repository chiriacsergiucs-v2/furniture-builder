import { platform } from '../shared/platform';

/** The published app's address (no query, no #part), for share links: in the Android app the page's own is no use. */
export const appBase = () => platform().publicUrl();
