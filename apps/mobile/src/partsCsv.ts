// ADR-326: the parts CSV, the web app's own text (core `cutlistCsvRo`), in the print language. Pure.
import { cutlistCsvRo } from '@furniture-builder/core/ro';
import { fileName, pieceNamesOf, type OutputData } from './outputData';

/** Null when the design has errors: nothing is exported (ADR-008). */
export function partsCsv(
  data: OutputData,
  /** Panel ids of run parts bought as their product; their rows are marked (G-759). */
  bought?: ReadonlySet<string>,
): { name: string; text: string } | null {
  if (data.blocked) return null;
  return {
    name: `${fileName(data.title)}-parts.csv`,
    text: cutlistCsvRo(data.cutRows, data.project ? pieceNamesOf(data) : undefined, bought),
  };
}
