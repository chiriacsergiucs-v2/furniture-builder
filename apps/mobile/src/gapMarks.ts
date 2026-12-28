// ADR-101, ADR-326: the gap marks as the phone keeps them. A row that cannot be read is skipped and left as it is
// (ADR-012). Pure.
import { decodeRow } from '@furniture-builder/core/backup';
import { validateGapMark, type GapMark } from '@furniture-builder/core/gaps';

export function readGapMarks(texts: readonly string[]): Record<string, GapMark> {
  const marks: Record<string, GapMark> = {};
  for (const text of texts) {
    let row: unknown;
    try {
      row = decodeRow(text);
    } catch {
      continue;
    }
    if (validateGapMark(row)) marks[row.gapId] = row;
  }
  return marks;
}
