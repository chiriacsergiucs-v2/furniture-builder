import { t } from '@furniture-builder/i18n';

/** What the stage shows (ADR-081): the 2D drawing, the 3D view, or both side by side. */
export type StageView = 'front' | '3d' | 'both';

export const NO_3D_REASON = t('3D preview is not available in this browser');

interface ViewOption {
  id: StageView;
  label: string;
  disabled: boolean;
  /** What the option shows, as its title (ADR-312). */
  about: string;
  /** Why the option is disabled, shown as its title in place of `about`. */
  reason?: string;
}

/**
 * The View switch, the same in Compose and Build & Preview (ADR-144): the drawing · 3D · Both. 3D and Both need WebGL.
 * The drawing is named for what it shows (ADR-312, was "2D"): Front for a piece, Plan for a project.
 */
export function viewOptions(has3d: boolean, inProject = false): ViewOption[] {
  const no3d = has3d ? {} : { reason: NO_3D_REASON };
  return [
    inProject
      ? {
          id: 'front',
          label: t('Plan@@view'),
          disabled: false,
          about: t('Plan: the room seen from above, to place and select pieces'),
        }
      : {
          id: 'front',
          label: t('Front@@view'),
          disabled: false,
          about: t('Front: the piece drawn face on, to select and size its spaces'),
        },
    {
      id: '3d',
      label: '3D',
      disabled: !has3d,
      about: t('3D: the whole model in 3D, to turn and look at it'),
      ...no3d,
    },
    {
      id: 'both',
      label: t('Both@@view'),
      disabled: !has3d,
      about: t('Both: the drawing and the 3D view side by side'),
      ...no3d,
    },
  ];
}

/** The view the editor opens with, in either mode (ADR-144, G-268): 2D below 1500 px, Both from 1500 px. */
export function defaultView(wide: boolean, has3d: boolean): StageView {
  return has3d && wide ? 'both' : 'front';
}

export const shows3d = (v: StageView): boolean => v !== 'front';
export const showsDrawing = (v: StageView): boolean => v !== '3d';

/** Placing, drawing the room or a tapped check needs the drawing: 3D gives way to it, Both already shows it. */
export function bringDrawingForward(view: StageView): StageView {
  return view === '3d' ? 'front' : view;
}

/** The view tools of the stage and the plan (ADR-144). */
type ViewTool =
  | 'fronts'
  | 'select'
  | 'move'
  | 'turn'
  | 'snap'
  | 'clearances'
  | 'exploded'
  | 'reset'
  | 'look'
  | 'render';

/** On a phone these stay in the row in both modes; every other view tool sits behind Options (G-269). */
export const PHONE_INLINE: readonly ViewTool[] = ['fronts', 'select', 'move', 'turn'];

/** Whether a tool goes behind the Options button: only on a phone, and never the inline ones. */
export const inOptions = (tool: ViewTool, phone: boolean): boolean =>
  phone && !PHONE_INLINE.includes(tool);
