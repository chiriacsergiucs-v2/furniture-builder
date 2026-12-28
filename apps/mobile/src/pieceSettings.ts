// ADR-326: the Settings place's edits, without screen code. Every rule is the model's own; nothing is clamped.
import { keptOfBand } from '@furniture-builder/core/bandDraft';
import {
  DEFAULT_MOUNT_HEIGHT,
  makeBays,
  MAX_TEXT,
  newId,
  SCHEMA_VERSION,
  validateDesign,
} from '@furniture-builder/core/design';
import { withBoard } from '@furniture-builder/core/finish';
import { fitToBack } from '@furniture-builder/core/infill';
import { kitBlocked } from '@furniture-builder/core/kit';
import { bandFromList, decorPatch, type Band, type Decor } from '@furniture-builder/core/materials';
import { pieceRailGap } from '@furniture-builder/core/railGap';
import { settleDesign } from '@furniture-builder/core/settleDesign';
import { openBothSidesHangBlocked } from '@furniture-builder/core/twoFaced';
import type {
  CabinetParams,
  CornerParams,
  DeskParams,
  Design,
  DrawerSettings,
  FrameParams,
  LoosePanel,
  Material,
  PanelParams,
  PanelSetParams,
  Product,
  RuleSettings,
} from '@furniture-builder/core/types';
import { t } from '@furniture-builder/i18n';
import type { Edit } from './edit';

export { MAX_TEXT };

/** A kit refuses its locked parts; bindings and staggered rows are settled; then the document is checked. */
export function checked(prev: Design, edited: Design): Edit {
  const locked = kitBlocked(prev, edited);
  if (locked) return { ok: false, errors: [locked] };
  const next = settleDesign(edited);
  const errors = validateDesign(next);
  return errors.length ? { ok: false, errors } : { ok: true, design: next };
}

/** A typed whole number; NaN for anything else. */
export const whole = (text: string) => (/^\s*\d+\s*$/.test(text) ? Number(text) : NaN);

const outOfRange = (min: number, max: number): Edit => ({
  ok: false,
  errors: [t('Enter a whole number from {min} to {max}.', { min, max })],
});

/** A typed number inside the limits of the web app's field, then the edit it makes. */
export function ranged(text: string, min: number, max: number, edit: (v: number) => Edit): Edit {
  const value = whole(text);
  return value >= min && value <= max ? edit(value) : outOfRange(min, max);
}

/** Construction of a cabinet, desk or corner unit, with the web store's rules (ADR-254, ADR-292, ADR-293). */
function patchParams(design: Design, kind: Product['kind'], patch: object): Edit {
  const p = design.product;
  if (p.kind !== kind) return { ok: true, design };
  // A corner's mount is a schemaVersion 7 field (ADR-177); Open both sides a schemaVersion 11 one (ADR-292).
  const newer =
    (kind === 'corner' && ('mount' in patch || 'mountHeight' in patch)) ||
    (kind === 'cabinet' && 'twoFaced' in patch);
  const next: Design = {
    ...design,
    schemaVersion: newer ? SCHEMA_VERSION : design.schemaVersion,
    product: fitToBack({ ...p, params: { ...p.params, ...patch } } as Product),
  };
  const n = next.product;
  if (n.kind === 'cabinet' && n.params.twoFaced && n.params.back !== 'none') {
    const hung = n.params.mount === 'wall' ? openBothSidesHangBlocked(next) : null;
    return { ok: false, errors: [hung ?? t('Open both sides needs a piece with no back')] };
  }
  return checked(design, next);
}

export function patchCabinet(design: Design, patch: Partial<CabinetParams>): Edit {
  const p = design.product;
  const rails = patch.topKind !== undefined && patch.topKind !== 'panel';
  // Two rails or no top take a single top (ADR-254).
  const single = rails && p.kind === 'cabinet' && (p.params.topLayers ?? 1) > 1;
  return patchParams(design, 'cabinet', single ? { ...patch, topLayers: 1 } : patch);
}

export const patchDesk = (design: Design, patch: Partial<DeskParams>): Edit =>
  patchParams(design, 'desk', patch);

export const patchCorner = (design: Design, patch: Partial<CornerParams>): Edit =>
  patchParams(design, 'corner', patch);

export const patchFrame = (design: Design, patch: Partial<FrameParams>): Edit =>
  patchParams(design, 'frame', patch);

export const patchPanel = (design: Design, patch: Partial<PanelParams>): Edit =>
  patchParams(design, 'panel', patch);

export const patchPanelSet = (design: Design, patch: Partial<PanelSetParams>): Edit =>
  patchParams(design, 'panels', patch);

export function patchLoosePanel(design: Design, id: string, patch: Partial<LoosePanel>): Edit {
  const p = design.product;
  if (p.kind !== 'panels') return { ok: true, design };
  return patchPanelSet(design, {
    panels: p.params.panels.map((lp) => (lp.id === id ? { ...lp, ...patch } : lp)),
  });
}

/** A new loose panel as the web app adds it; the person edits it. */
export function addLoosePanel(design: Design): Edit {
  const p = design.product;
  if (p.kind !== 'panels') return { ok: true, design };
  const { panels } = p.params;
  return patchPanelSet(design, {
    panels: [
      ...panels,
      {
        id: newId(),
        name: `Panel ${panels.length + 1}`,
        length: 600,
        width: 300,
        materialId: panels.at(-1)?.materialId ?? design.materials[0]!.id,
        quantity: 1,
      },
    ],
  });
}

/** A removed panel takes its joints with it. */
export function removeLoosePanel(design: Design, id: string): Edit {
  const p = design.product;
  if (p.kind !== 'panels') return { ok: true, design };
  return patchPanelSet(design, {
    panels: p.params.panels.filter((x) => x.id !== id),
    joints: (p.params.joints ?? []).filter((j) => j.a !== id && j.b !== id),
  });
}

export function setLoosePanelBoard(design: Design, panelId: string, board: Material): Edit {
  if (design.product.kind !== 'panels') return { ok: true, design };
  const { design: d, id } = withBoard(design, board);
  if (d.product.kind !== 'panels') return { ok: true, design };
  const panels = d.product.params.panels.map((lp) =>
    lp.id === panelId ? { ...lp, materialId: id } : lp,
  );
  return checked(design, {
    ...d,
    product: { ...d.product, params: { ...d.product.params, panels } },
  });
}

/** Quick layout of a cabinet's whole inside: equal bays (core `makeBays`). */
export function setBays(design: Design, layout: Parameters<typeof makeBays>[0]): Edit {
  const p = design.product;
  if (p.kind !== 'cabinet') return { ok: true, design };
  return patchCabinet(design, { interior: makeBays(layout, p.params.interior) });
}

/** The piece's warning thresholds (ADR-035); an absent one is the typical default. */
export function setRules(design: Design, patch: Partial<RuleSettings>): Edit {
  return checked(design, {
    ...design,
    settings: { ...design.settings, rules: { ...design.settings?.rules, ...patch } },
  });
}

/** "Hardware to choose" is ticked off (ADR-033). */
export function hardwareChosen(design: Design): Edit {
  if (!design.catalog) return { ok: true, design };
  const { hardwareToChoose: _drop, ...catalog } = design.catalog;
  void _drop;
  return checked(design, { ...design, catalog });
}

/** A diagonal corner holds shelves only (ADR-254): other contents become one shelf and a door. */
export const replacesInside = (p: CornerParams, variant: CornerParams['variant']) =>
  variant === 'diagonal' && p.interior.kind !== 'shelves';

export function setCornerVariant(design: Design, variant: CornerParams['variant']): Edit {
  const p = design.product;
  if (p.kind !== 'corner') return { ok: true, design };
  return patchCorner(
    design,
    replacesInside(p.params, variant)
      ? {
          variant,
          interior: {
            id: p.params.interior.id,
            kind: 'shelves',
            count: 1,
            front: { kind: 'doors', count: 1 },
          },
        }
      : { variant },
  );
}

/** Stands on the floor or on wall brackets; hung, the back is set in by the rail gap (ADR-318). */
export function setMount(design: Design, mount: 'floor' | 'wall'): Edit {
  const p = design.product;
  if (p.kind !== 'cabinet' && p.kind !== 'corner') return { ok: true, design };
  const patch =
    mount === 'wall'
      ? {
          mount,
          mountHeight: p.params.mountHeight ?? DEFAULT_MOUNT_HEIGHT,
          back: 'inset' as const,
          backInset: pieceRailGap(null, null),
        }
      : { mount };
  return patchParams(design, p.kind, patch);
}

export function patchDrawers(design: Design, patch: Partial<DrawerSettings>): Edit {
  const p = design.product;
  if (p.kind !== 'cabinet' && p.kind !== 'desk') return { ok: true, design };
  return patchParams(design, p.kind, { drawers: { ...p.params.drawers, ...patch } });
}

/** Runner lengths, saved only when every entry is a positive whole number (ADR-254). */
export function setRunnerLengths(design: Design, text: string): Edit {
  const parts = text.split(/[,\s]+/).filter(Boolean);
  if (!parts.length || !parts.every((x) => /^\d+$/.test(x) && Number(x) > 0))
    return {
      ok: false,
      errors: [t('Whole numbers in mm, separated by commas. Not saved until they are.')],
    };
  return patchDrawers(design, {
    runnerLengths: [...new Set(parts.map(Number))].sort((a, b) => a - b),
  });
}

export function setKerf(design: Design, text: string): Edit {
  return ranged(text, 0, 20, (kerf) =>
    checked(design, { ...design, cutting: { ...design.cutting, kerf } }),
  );
}

export function patchBoard(design: Design, id: string, patch: Partial<Material>): Edit {
  return checked(design, {
    ...design,
    materials: design.materials.map((m) => (m.id === id ? { ...m, ...patch } : m)),
  });
}

/** A new board as the web app adds it; the person edits it. */
export function addBoard(design: Design): Edit {
  const board = {
    id: newId(),
    name: t('New board'),
    thickness: 18,
    grain: false,
    color: '#d8d4cc',
  };
  return checked(design, { ...design, materials: [...design.materials, board] });
}

export function removeBoard(design: Design, id: string): Edit {
  const next = { ...design, materials: design.materials.filter((m) => m.id !== id) };
  if (validateDesign(next).length)
    return {
      ok: false,
      errors: [
        t('This board is still used by parts of the piece. Choose another board for them first.'),
      ],
    };
  return checked(design, next);
}

export const setDecor = (design: Design, id: string, decor: Decor | undefined): Edit =>
  patchBoard(design, id, decor ? decorPatch(decor) : { decor: undefined });

/**
 * A band from the person's list (ADR-212): what they typed themselves (trim allowance, tolerances, edgebander,
 * ADR-301) stays. None removes the band.
 */
export function setBand(design: Design, id: string, band: Band | undefined): Edit {
  const old = design.materials.find((m) => m.id === id)?.band;
  return patchBoard(design, id, { band: band && { ...bandFromList(band), ...keptOfBand(old) } });
}
