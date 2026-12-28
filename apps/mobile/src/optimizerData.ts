// ADR-326: the cut list optimizer's part rows as the sheet drawing reads them. The job and its checks are the core's
// (`optimizer.ts`). Pure.
import type { OptimizerInput } from '@furniture-builder/core/optimizer';

/** A part is named as typed, or by its size. */
export const optimizerRows = (input: OptimizerInput) =>
  input.parts.map((p) => ({
    panelIds: [p.id],
    labels: [p.label.trim() || `${p.length}×${p.width}`],
  }));
