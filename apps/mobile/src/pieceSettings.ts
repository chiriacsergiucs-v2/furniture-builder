// ADR-326: the Settings place's edits, without screen code. Every rule is the model's own; nothing is clamped.
import {
  MAX_TEXT,
  SCHEMA_VERSION,
  validateDesign,
} from '@furniture-builder/core/design';
import { fitToBack } from '@furniture-builder/core/infill';
import type { CabinetParams, Design, Material, Product } from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import type { Edit } from './edit';

export { MAX_TEXT };

function checked(design: Design): Edit {
  const errors = validateDesign(design);
  return errors.length ? { ok: false, errors } : { ok: true, design };
}

/** A typed whole number; NaN for anything else. */
export const whole = (text: string) => (/^\s*\d+\s*$/.test(text) ? Number(text) : NaN);

/** A cabinet's construction, with the web store's rules (ADR-254, ADR-292, ADR-293). */
export function patchCabinet(design: Design, patch: Partial<CabinetParams>): Edit {
  const p = design.product;
  if (p.kind !== 'cabinet') return { ok: true, design };
  const rails = patch.topKind !== undefined && patch.topKind !== 'panel';
  const params = {
    ...p.params,
    ...patch,
    ...(rails && (p.params.topLayers ?? 1) > 1 ? { topLayers: 1 as const } : {}),
  };
  if (params.twoFaced && params.back !== 'none')
    return { ok: false, errors: [t('Open both sides needs a piece with no back')] };
  return checked({
    ...design,
    schemaVersion: 'twoFaced' in patch ? SCHEMA_VERSION : design.schemaVersion,
    product: fitToBack({ ...p, params } as Product),
  });
}

/** A number field of a cabinet's construction, inside the limits of the web app's field. */
export function setCabinetNumber(
  design: Design,
  key: keyof CabinetParams,
  text: string,
  min: number,
  max: number,
): Edit {
  const value = whole(text);
  if (!(value >= min && value <= max)) return outOfRange(min, max);
  return patchCabinet(design, { [key]: value });
}

const outOfRange = (min: number, max: number): Edit => ({
  ok: false,
  errors: [t('Enter a whole number from {min} to {max}.', { min, max })],
});

export function setKerf(design: Design, text: string): Edit {
  const kerf = whole(text);
  if (!(kerf >= 0 && kerf <= 20)) return outOfRange(0, 20);
  return checked({ ...design, cutting: { ...design.cutting, kerf } });
}

export function patchBoard(design: Design, id: string, patch: Partial<Material>): Edit {
  return checked({
    ...design,
    materials: design.materials.map((m) => (m.id === id ? { ...m, ...patch } : m)),
  });
}
