// ADR-326: the user's prices and fasteners, stored on the phone as the web app's `prices` rows (ADR-062, ADR-074), so a
// backup carries them both ways. A row that cannot be read is skipped and left as it is (ADR-012). Pure.
import { decodeRow } from '@furniture-builder/core/backup';
import { validFastenerChoice, type FastenerChoice } from '@furniture-builder/core/fasteners';
import { isObj } from '@furniture-builder/core/guards';
import { validatePrice, type PriceEntry } from '@furniture-builder/core/prices';

const FASTENER_PREFIX = 'fastener:';

export function readPriceRows(texts: readonly string[]): {
  prices: PriceEntry[];
  fasteners: FastenerChoice[];
} {
  const prices: PriceEntry[] = [];
  const fasteners: FastenerChoice[] = [];
  for (const text of texts) {
    let row: unknown;
    try {
      row = decodeRow(text);
    } catch {
      continue;
    }
    if (!isObj(row) || typeof row.id !== 'string') continue;
    if (row.id.startsWith(FASTENER_PREFIX)) {
      const choice = {
        joint: row.id.slice(FASTENER_PREFIX.length),
        name: row.text ?? '',
        per: row.per,
        ...(row.edge !== undefined ? { edge: row.edge } : {}),
        ...(row.spacing !== undefined ? { spacing: row.spacing } : {}),
      };
      if (validFastenerChoice(choice)) fasteners.push(choice);
    } else if (!validatePrice(row).length) prices.push(row as unknown as PriceEntry);
  }
  return { prices, fasteners };
}
