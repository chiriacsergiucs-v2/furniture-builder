// ADR-326: what the outputs (print, CSV, shopping list, sheet layouts) are made from, for the open piece or a saved
// project: the same projection the web app's `useView` makes, from the core's model. No screen code, so the root tests
// can cover it.
import { buildModel, hasErrors } from '@furniture-builder/core/build';
import { printPieceNames } from '@furniture-builder/core/catalog/printName';
import { cutlist, hardwareSummary, type CutRow } from '@furniture-builder/core/cutlist';
import { DEFAULT_KERF, kerfOf } from '@furniture-builder/core/design';
import {
  backFixingPositions,
  fastenerCounts,
  fixingNote,
  fixingPositions,
  projectFastenerCounts,
  type FastenerChoice,
  type FastenerCount,
  type FixingPart,
} from '@furniture-builder/core/fasteners';
import type { NestJob } from '@furniture-builder/core/nesting';
import { nestingJobs } from '@furniture-builder/core/nesting/fromDesign';
import { applyOwned } from '@furniture-builder/core/owned';
import type { Project } from '@furniture-builder/core/projectDoc';
import { buildProjectModel } from '@furniture-builder/core/projectModel';
import {
  projectCutlist,
  projectHardware,
  projectNestingJobs,
} from '@furniture-builder/core/projectProfiles';
import { sinkList } from '@furniture-builder/core/projectRuns';
import { projectSellerChoices } from '@furniture-builder/core/sellers/choices';
import { withoutRunParts, worktopJointList } from '@furniture-builder/core/shopping';
import type {
  Design,
  FurnitureModel,
  HardwareItem,
  HardwareProduct,
  Material,
  SellerItem,
} from '@furniture-builder/core/types';

export type Subject = { kind: 'piece'; design: Design } | { kind: 'project'; project: Project };

export interface OutputData {
  /** Set for a saved project. */
  project?: Project;
  /** Set for a single piece. */
  design?: Design;
  title: string;
  model: FurnitureModel;
  /** A design with errors is not exported (ADR-008). */
  blocked: boolean;
  materials: Material[];
  /** Every part; the shopping list uses these. */
  rows: CutRow[];
  /** Without the parts already owned (ADR-271): the cut sheet, the parts CSV and the sheet layouts use these. */
  cutRows: CutRow[];
  hardware: HardwareItem[];
  kerf: number;
  /** `without`: run parts bought as their product, which take no sheet (audit P1-10). */
  jobs: (without?: ReadonlySet<string>) => NestJob[];
  fasteners: { counts: FastenerCount[]; choices: FastenerChoice[] };
  hardwareProducts?: Record<string, HardwareProduct>;
  sellerItems?: SellerItem[];
  runParts?: Project['runParts'];
  runProducts?: Project['runProducts'];
  sinks: ReturnType<typeof sinkList>;
  worktopJoints: ReturnType<typeof worktopJointList>;
  skipped: Skipped;
}

/** Joints and backs the person's distances leave without drilling positions. */
type Skipped = { tooShort: number; backsNotDrawn: number };

/** The drilling positions of one model's parts, from the user's fasteners (ADR-209, G-439). */
function fixingsOf(
  model: FurnitureModel,
  choices: FastenerChoice[],
  prefix: string,
  into: Map<string, FixingPart>,
  skipped: Skipped,
): void {
  const joints = fixingPositions(
    model,
    choices.find((c) => c.joint === 'carcass-joint'),
    prefix,
  );
  const backs = backFixingPositions(
    model,
    choices.find((c) => c.joint === 'back-fixing'),
    prefix,
  );
  skipped.tooShort += joints.tooShort;
  skipped.backsNotDrawn += backs.notDrawn;
  for (const [k, v] of joints.parts) into.set(k, v);
  for (const [k, v] of backs.parts) {
    const had = into.get(k);
    into.set(k, had ? { ...had, at: [...had.at, ...v.at] } : v);
  }
}

/** The rows with each part's drilling positions in its notes, as the web app. */
function withNotes(rows: CutRow[], parts: Map<string, FixingPart>): CutRow[] {
  if (!parts.size) return rows;
  return rows.map((r) => {
    const notes = [
      ...new Set(r.panelIds.flatMap((id) => (parts.has(id) ? [fixingNote(parts.get(id)!)] : []))),
    ];
    return notes.length ? { ...r, drilling: [r.drilling, ...notes].filter(Boolean).join('; ') } : r;
  });
}

export function outputData(subject: Subject, choices: FastenerChoice[] = []): OutputData {
  const fixings = new Map<string, FixingPart>();
  const skipped: Skipped = { tooShort: 0, backsNotDrawn: 0 };
  if (subject.kind === 'project') {
    const { project } = subject;
    const built = buildProjectModel(project);
    for (const item of project.items)
      fixingsOf(buildModel(item.design), choices, `${item.id}:`, fixings, skipped);
    // Owned parts are taken off before the notes are added: a note must not change a part's key.
    const base = projectCutlist(project, built);
    const cutRows = withNotes(applyOwned(base, project.ownedParts, built.materials).cut, fixings);
    const model = { ...built.model, diagnostics: built.diagnostics };
    return {
      project,
      title: project.name,
      model,
      blocked: hasErrors(model),
      materials: built.materials,
      rows: withNotes(base, fixings),
      cutRows,
      hardware: projectHardware(project, built),
      kerf: project.cutting?.kerf ?? DEFAULT_KERF,
      jobs: (without) =>
        projectNestingJobs(
          project,
          without?.size ? withoutRunParts(cutRows, without) : cutRows,
          built.materials,
        ),
      fasteners: { counts: projectFastenerCounts(project), choices },
      ...projectSellerChoices(project),
      runParts: project.runParts,
      runProducts: project.runProducts,
      sinks: sinkList(project),
      worktopJoints: worktopJointList(project),
      skipped,
    };
  }
  const { design } = subject;
  const model = buildModel(design);
  fixingsOf(model, choices, '', fixings, skipped);
  const base = cutlist(model, design.materials);
  const owned = applyOwned(base, design.ownedParts, design.materials).cut;
  const cutRows = withNotes(owned, fixings);
  return {
    design,
    title: design.name,
    model,
    blocked: hasErrors(model),
    materials: design.materials,
    rows: withNotes(base, fixings),
    cutRows,
    hardware: hardwareSummary(model),
    kerf: kerfOf(design),
    jobs: () => nestingJobs(design, model, cutRows).jobs,
    fasteners: { counts: fastenerCounts(model), choices },
    hardwareProducts: design.hardwareProducts,
    sellerItems: design.sellerItems,
    sinks: [],
    worktopJoints: [],
    skipped,
  };
}

/** The names a project's parts and warnings are printed with (ADR-212, ADR-260). */
export const pieceNamesOf = (data: OutputData) =>
  printPieceNames(
    data.project ? data.project.items.map((i) => i.design) : data.design ? [data.design] : [],
  );

/** A file name from a piece's or project's name, as the web app's. */
export const fileName = (s: string) =>
  s
    .normalize('NFC')
    .trim()
    .replace(/[^\p{L}\p{M}\p{N}_\- ]+/gu, '')
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 80) || 'design';
