// What the assistant function accepts (ADR-239): every field of a request is checked and size-capped, and only the
// app's own action names reach the model. Pure and without imports, so tests can load it.

/** The names of the app's action catalog (`CATALOG` in src/store/assistantActions.ts; a test keeps them equal). */
export const ACTION_NAMES: readonly string[] = [
  'rename',
  'setKerf',
  'updateParams',
  'updateCabinet',
  'updateDesk',
  'updateCorner',
  'updatePanelSet',
  'updatePanel',
  'updateFrame',
  'setLoosePanelBoard',
  'setPartMaterial',
  'clearPartBoard',
  'resizePiece',
  'updateMeta',
  'updateSpace',
  'select',
  'stepCount',
  'updateMaterial',
  'addMaterial',
  'removeMaterial',
  'setHardwareProduct',
  'setHardwareProductIn',
  'addSellerItem',
  'setSellerItemQuantity',
  'setProjectSellerItemQuantity',
  'setRunProduct',
  'addDesignVariable',
  'updateDesignVariable',
  'deleteDesignVariable',
  'bindDesignTarget',
  'setAssembly',
  'selectItem',
  'selectItems',
  'toggleItem',
  'selectAll',
  'addTemplatePiece',
  'removeItem',
  'duplicateItem',
  'addLinkedCopy',
  'linkIdentical',
  'mergeItems',
  'splitItem',
  'updateItem',
  'resizeItem',
  'resizeGroup',
  'setItemHeight',
  'moveItemBy',
  'moveItemTo',
  'setGap',
  'turnItem',
  'turnModel',
  'setRotation',
  'mirrorItem',
  'mirrorRun',
  'setLocked',
  'setSizeLocked',
  'setTurnLocked',
  'setAxisLocked',
  'setBoardsLocked',
  'setConstructionLocked',
  'keepTemplate',
  'setAgainstWall',
  'setLinkAll',
  'moveSelectionBy',
  'turnSelectionBy',
  'mirrorSelection',
  'deleteSelection',
  'duplicateSelection',
  'alignSelection',
  'distributeSelection',
  'groupSelection',
  'ungroup',
  'renameGroup',
  'setCommon',
  'setShared',
  'setConnected',
  'setWallHung',
  'applyMaterial',
  'applyFinish',
  'applyStyle',
  'setProjectSetting',
  'followProject',
  'addVariable',
  'updateVariable',
  'deleteVariable',
  'bindTarget',
  'addVariableSet',
  'updateVariableSet',
  'removeVariableSet',
  'addDefinitionList',
  'renameDefinitionList',
  'setDefinitionListValue',
  'setDefinitionListSetting',
  'removeDefinitionList',
  'linkToList',
  'setListOverride',
  'suggestRunParts',
  'removeRunPart',
  'setRunSettings',
  'setRunRequest',
  'removeRunRequest',
  'setRunHandle',
  'removeRunHandle',
  'setSink',
  'removeSink',
  'setHob',
  'removeHob',
  'setWorktopJoint',
  'setWorktopEdge',
  'bindRequest',
  'setRoom',
];
const KNOWN = new Set(ACTION_NAMES);

/** The longest user message accepted, in characters. */
export const MAX_MESSAGE_CHARS = 8_000;
/** The longest text of one history turn accepted, in characters. */
const MAX_HISTORY_TEXT_CHARS = 8_000;
/** The most history turns accepted in one request. */
const MAX_HISTORY_TURNS = 100;
const MAX_DOCUMENT_CHARS = 560_000;
const MAX_SELECTED = 2000;
const MAX_ID_CHARS = 100;
const MAX_ACTIONS = 300;
// The app's whole catalog is about 21,000 characters. The descriptions are the caller's own text and go to the
// model, so their total is capped too.
const MAX_ACTIONS_CHARS = 60_000;
const MAX_ARGS = 30;
const MAX_ENUM = 50;
const MAX_NAME_CHARS = 60;
const MAX_DESCRIPTION_CHARS = 500;
const TYPES = ['integer', 'number', 'string', 'boolean', 'object', 'array', 'any'];

export interface AssistantRequest {
  message: string;
  history: { role: 'user' | 'assistant'; text: string }[];
  document: { kind: 'design' | 'project'; value: unknown };
  selection: { itemIds: string[]; spaceId: string | null | undefined };
  actions: {
    name: string;
    description: string;
    args: {
      name: string;
      type: string;
      enum?: string[];
      nullable?: boolean;
      optional?: boolean;
      description?: string;
    }[];
  }[];
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const optionalText = (v: unknown, max: number) => v === undefined || v === null || text(v, max);
const list = (v: unknown, max: number): v is unknown[] => Array.isArray(v) && v.length <= max;

function validArg(a: unknown): boolean {
  return (
    isObj(a) &&
    text(a.name, MAX_NAME_CHARS) &&
    TYPES.includes(a.type as string) &&
    optionalText(a.description, MAX_DESCRIPTION_CHARS) &&
    (a.enum === undefined ||
      (list(a.enum, MAX_ENUM) && a.enum.every((x) => text(x, MAX_NAME_CHARS))))
  );
}

/** Whether the request's document alone is over the limit: the caller then says "too large", not "not a request". */
export const documentTooLarge = (body: unknown): boolean =>
  isObj(body) &&
  isObj(body.document) &&
  isObj(body.document.value) &&
  JSON.stringify(body.document.value).length > MAX_DOCUMENT_CHARS;

/**
 * The request to send on, or null when it is not acceptable. Actions the server does not know are left out (a stale
 * app keeps working); only the checked fields of an action and its arguments are kept.
 */
export function checkedRequest(body: unknown): AssistantRequest | null {
  if (!isObj(body)) return null;
  const { message, history, document, selection, actions } = body;
  if (!text(message, MAX_MESSAGE_CHARS) || !message.trim()) return null;
  if (
    !list(history, MAX_HISTORY_TURNS) ||
    !history.every(
      (h) =>
        isObj(h) &&
        (h.role === 'user' || h.role === 'assistant') &&
        text(h.text, MAX_HISTORY_TEXT_CHARS),
    )
  )
    return null;
  if (
    !isObj(document) ||
    (document.kind !== 'design' && document.kind !== 'project') ||
    !isObj(document.value) ||
    JSON.stringify(document.value).length > MAX_DOCUMENT_CHARS
  )
    return null;
  const sel = selection === undefined ? {} : selection;
  if (!isObj(sel) || !optionalText(sel.spaceId, MAX_ID_CHARS)) return null;
  const ids = sel.itemIds ?? [];
  if (!list(ids, MAX_SELECTED) || !ids.every((x) => text(x, MAX_ID_CHARS))) return null;
  if (!list(actions, MAX_ACTIONS)) return null;
  const kept: AssistantRequest['actions'] = [];
  const seen = new Set<string>();
  for (const a of actions) {
    if (!isObj(a) || typeof a.name !== 'string') return null;
    if (!KNOWN.has(a.name) || seen.has(a.name)) continue;
    if (
      !text(a.description, MAX_DESCRIPTION_CHARS) ||
      !list(a.args, MAX_ARGS) ||
      !a.args.every(validArg)
    )
      return null;
    seen.add(a.name);
    const args = a.args as AssistantRequest['actions'][number]['args'];
    kept.push({
      name: a.name,
      description: a.description,
      args: args.map((g) => ({
        name: g.name,
        type: g.type,
        ...(g.enum ? { enum: g.enum } : {}),
        ...(g.nullable !== undefined ? { nullable: !!g.nullable } : {}),
        ...(g.optional !== undefined ? { optional: !!g.optional } : {}),
        ...(g.description ? { description: g.description } : {}),
      })),
    });
  }
  if (JSON.stringify(kept).length > MAX_ACTIONS_CHARS) return null;
  return {
    message,
    // An empty turn (a plan with no summary) is left out: the model API does not take it.
    history: (history as AssistantRequest['history']).filter((h) => h.text.trim()),
    document: { kind: document.kind, value: document.value },
    selection: {
      itemIds: ids as string[],
      spaceId: sel.spaceId as string | null | undefined,
    },
    actions: kept,
  };
}
