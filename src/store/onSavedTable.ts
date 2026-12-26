import { onSavedChange } from '../persist/events';

/** Run `read` once after a burst of saved-data changes to one table; a failed read keeps the list as it is. */
export function onSavedTable(table: string, read: () => Promise<void>): void {
  let queued = false;
  onSavedChange((c) => {
    if (queued || c.table !== table) return;
    queued = true;
    setTimeout(() => {
      queued = false;
      void read().catch(() => {});
    }, 0);
  });
}
