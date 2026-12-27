/** Asks the browser to confirm leaving the page only while something typed is not saved. */
const dirty = new Set<string>();
const warn = (e: BeforeUnloadEvent) => {
  e.preventDefault();
  // Older browsers ask only when `returnValue` is set.
  e.returnValue = '';
};

export function setUnsaved(key: string, on: boolean): void {
  if (on) dirty.add(key);
  else dirty.delete(key);
  if (typeof window === 'undefined') return;
  if (dirty.size) window.addEventListener?.('beforeunload', warn);
  else window.removeEventListener?.('beforeunload', warn);
}
