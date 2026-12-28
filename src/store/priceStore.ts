/**
 * The user's price list on this device (ADR-062), read once and shared by the Shopping list and the running estimate
 * chip (ADR-172), so a price saved on the list reaches the chip at once. Nothing here leaves the device.
 */
import { create } from 'zustand';
import type { PriceEntry } from '@furniture-builder/core/prices';
import { deletePrice, listPrices, savePrice } from '../persist/db';
import { onSavedTable } from './onSavedTable';

interface PriceStore {
  prices: PriceEntry[];
  /** 'idle' until the first read, 'ready' after it, 'failed' when the browser refused. */
  state: 'idle' | 'loading' | 'ready' | 'failed';
  load: () => void;
  /** Read the list again (after a CSV import). */
  reload: () => Promise<void>;
  /** Keep one price here and on the device; the returned promise rejects when the device refused. */
  setPrice: (e: PriceEntry) => Promise<void>;
  /** Forget one price here and on the device. */
  removePrice: (id: string) => Promise<void>;
}

export const usePrices = create<PriceStore>((set, get) => ({
  prices: [],
  state: 'idle',
  load: () => {
    if (get().state !== 'idle') return;
    set({ state: 'loading' });
    void get().reload();
  },
  reload: async () => {
    try {
      set({ prices: await listPrices(), state: 'ready' });
    } catch {
      set({ state: 'failed' });
    }
  },
  setPrice: (e) => {
    set({ prices: [...get().prices.filter((p) => p.id !== e.id), e] });
    return savePrice(e).then(
      () => undefined,
      async (err) => {
        // Show what the device holds, not the value it refused.
        await get().reload();
        throw err;
      },
    );
  },
  removePrice: (id) => {
    set({ prices: get().prices.filter((p) => p.id !== id) });
    return deletePrice(id).then(
      () => undefined,
      async (err) => {
        await get().reload();
        throw err;
      },
    );
  },
}));

// A restore writes prices directly: a list already read follows it.
onSavedTable('prices', async () => {
  if (usePrices.getState().state === 'ready') await usePrices.getState().reload();
});
