// ADR-326: the assistant on the phone (ADR-239, ADR-240), without screen or network code. The actions carry the web
// app's names, as the server passes on only those; each runs the model's own functions on a copy of the open piece.
import {
  changesBetween,
  newDiagnostics,
  planProblems,
  type ActionSpec,
  type ArgSpec,
  type AssistantRequest,
  type Change,
  type ChatTurn,
  type PlanCall,
} from '@furniture-builder/core/assistant';
import { buildModel } from '@furniture-builder/core/build';
import { countRows, countSubject, stepCount, type CountKey } from '@furniture-builder/core/counts';
import {
  findInProduct,
  mapProductSpace,
  SCHEMA_VERSION,
  validateDesign,
} from '@furniture-builder/core/design';
import { fitToBack, hasInfill, withoutStrayInfill } from '@furniture-builder/core/infill';
import { resizeBed, resizeProduct, sizeFields } from '@furniture-builder/core/pieceSize';
import type {
  CabinetParams,
  Design,
  Diagnostic,
  Material,
  Space,
} from '@furniture-builder/core/types';
import { patchBoard, patchCabinet, setKerf } from './pieceSettings';
import type { Edit } from './edit';

/** The assistant function's longest text (supabase/functions/assistant/validate.ts). */
export const ASSISTANT_MAX_TEXT = 8000;

const str = (name: string, description?: string, extra: Partial<ArgSpec> = {}): ArgSpec => ({
  name,
  type: 'string',
  description,
  ...extra,
});
const int = (name: string): ArgSpec => ({ name, type: 'integer' });
const obj = (name: string): ArgSpec => ({ name, type: 'object' });

// Descriptions are for the model only (never shown), so they are not translated.
export const NATIVE_ACTIONS: ActionSpec[] = [
  { name: 'rename', description: 'Rename the open piece.', args: [str('name')] },
  { name: 'setKerf', description: 'Saw cut width in mm.', args: [int('kerf')] },
  {
    name: 'updateCabinet',
    description: "Change a cabinet's params (patch of product.params).",
    args: [obj('patch')],
  },
  {
    name: 'resizePiece',
    description: 'Width, height or depth of the whole open piece, whole mm.',
    args: [str('key', undefined, { enum: ['width', 'height', 'depth'] }), int('value')],
  },
  {
    name: 'updateSpace',
    description:
      'Change one space of the open piece (a node of product.root by id): patch replaces the given fields of the space, e.g. its contents, division or doors, using the shapes seen in the document.',
    args: [str('id', 'Space id.'), obj('patch')],
  },
  {
    name: 'select',
    description: 'Select a space of the open piece by id (null = the whole piece) before stepCount.',
    args: [str('id', undefined, { nullable: true })],
  },
  {
    name: 'stepCount',
    description: 'One step of a quick count on the selected space or piece: +1 or -1.',
    args: [
      str('key', undefined, {
        enum: ['vdiv', 'hdiv', 'shelves', 'drawers', 'doors', 'sliding'],
      }),
      str('delta', undefined, { enum: ['1', '-1'] }),
    ],
  },
  {
    name: 'updateMaterial',
    description: 'Change a board of the open piece by id.',
    args: [str('id'), obj('patch')],
  },
];

export function assistantRequest(
  message: string,
  history: ChatTurn[],
  design: Design,
): AssistantRequest {
  return {
    message,
    history,
    document: { kind: 'design', value: design },
    selection: { itemIds: [], spaceId: null },
    actions: NATIVE_ACTIONS,
  };
}

function taken(edit: Edit): Design {
  if (!edit.ok) throw new Error(edit.errors.join('; '));
  return edit.design;
}

function withSpace(design: Design, id: string, fn: (s: Space) => Space): Design {
  const product = fitToBack(mapProductSpace(design.product, id, (s) => withoutStrayInfill(fn(s))));
  return {
    ...design,
    schemaVersion: hasInfill(product) ? SCHEMA_VERSION : design.schemaVersion,
    product,
  };
}

function runCall(state: { design: Design; selected: string | null }, call: PlanCall): void {
  const a = call.args;
  const d = state.design;
  switch (call.action) {
    case 'rename':
      state.design = { ...d, name: String(a.name).trim() };
      break;
    case 'setKerf':
      state.design = taken(setKerf(d, String(a.kerf)));
      break;
    case 'updateCabinet':
      if (d.product.kind !== 'cabinet') throw new Error('This piece is not a cabinet.');
      state.design = taken(patchCabinet(d, a.patch as Partial<CabinetParams>));
      break;
    case 'resizePiece': {
      const field = sizeFields(d.product).find((x) => x.key === a.key);
      if (!field) throw new Error(`This piece has no ${String(a.key)} to set.`);
      const value = Number(a.value);
      const product = resizeBed(resizeProduct(d.product, field.key, value), field.key, value);
      state.design = { ...d, product };
      break;
    }
    case 'updateSpace':
      if (!findInProduct(d.product, String(a.id))) throw new Error(`No space ${String(a.id)}.`);
      state.design = withSpace(d, String(a.id), (s) => ({ ...s, ...(a.patch as object) }) as Space);
      break;
    case 'select':
      state.selected = typeof a.id === 'string' ? a.id : null;
      break;
    case 'stepCount': {
      const key = a.key as CountKey;
      const id = countSubject(d.product, state.selected);
      const row = id ? countRows(d.product, id).find((r) => r.key === key) : undefined;
      if (!row) throw new Error(`There is no ${key} count here.`);
      state.design = withSpace(d, row.target, (s) =>
        stepCount(s, key, Number(a.delta) as 1 | -1),
      );
      break;
    }
    case 'updateMaterial':
      state.design = taken(patchBoard(d, String(a.id), a.patch as Partial<Material>));
      break;
    default:
      throw new Error(`Unknown action ${call.action}`);
  }
}

export interface Preview {
  /** The piece the preview was made on: Apply refuses when it changed since. */
  base: Design;
  next: Design;
  changes: Change[];
  /** What the plan adds, errors first (ADR-008). */
  diagnostics: Diagnostic[];
}

/** Runs a plan on a copy; a step that fails, or a result that cannot be saved, rejects the whole plan. */
export function previewPlan(
  design: Design,
  calls: PlanCall[],
): { ok: true; preview: Preview } | { ok: false; problems: string[] } {
  const problems = planProblems(calls, NATIVE_ACTIONS);
  if (problems.length) return { ok: false, problems };
  try {
    const state = { design, selected: null as string | null };
    for (const call of calls) runCall(state, call);
    const next = state.design;
    const was = new Set(validateDesign(design));
    const invalid = validateDesign(next).filter((p) => !was.has(p));
    if (invalid.length) return { ok: false, problems: invalid };
    return {
      ok: true,
      preview: {
        base: design,
        next,
        changes: changesBetween(design, next),
        diagnostics: newDiagnostics(buildModel(design).diagnostics, buildModel(next).diagnostics),
      },
    };
  } catch (e) {
    return { ok: false, problems: [e instanceof Error ? e.message : String(e)] };
  }
}
