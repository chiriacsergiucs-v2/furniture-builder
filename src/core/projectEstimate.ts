/**
 * The cost estimate of a whole project (ADR-172 `estimate`), pure (ADR-210): its shopping lines from the project's cut
 * list, hardware, run parts, sinks and seller items, with the boards' sheet counts from a quick layout, priced by the
 * user's prices and the seller prices. Fill the room shows it on each mix and checks the budget ceiling with it.
 */
import { nest, sheetsToBuy } from './nesting';
import {
  estimate,
  runPricedKeys,
  type Estimate,
  type PriceEntry,
  type SellerLookup,
} from './prices';
import { projectCutlist, projectHardware, projectNestingJobs } from './projectProfiles';
import { sinkList } from './projectRuns';
import { type Project } from './projectDoc';
import { type ProjectModel } from './projectModel';
import { projectSellerChoices } from './sellers/choices';
import {
  pricedRunPanels,
  shoppingList,
  withoutRunParts,
  worktopJointList,
  type ShopLine,
} from './shopping';

interface ProjectEstimate {
  lines: ShopLine[];
  est: Estimate;
}

/**
 * The project's shopping lines and estimate. `sheets` (board id → sheets used) comes from the editor's layout when it
 * has one; absent, each board is laid out once here (one attempt, a fixed seed: deterministic).
 */
export function projectEstimate(
  project: Project,
  pm: ProjectModel,
  prices: readonly PriceEntry[],
  seller?: SellerLookup,
  sheets?: Map<string, number> | null,
): ProjectEstimate {
  const rows = projectCutlist(project);
  const runPriced = runPricedKeys(project.runProducts, seller);
  let counts = sheets;
  if (counts === undefined) {
    counts = sheetsToBuy(
      // Run parts bought as their product take no sheet (ADR-206, audit P1-10).
      projectNestingJobs(
        project,
        withoutRunParts(rows, pricedRunPanels(project.runParts, project.runProducts, runPriced)),
        pm.materials,
      ).map((job) => nest(job, { seed: 1, maxAttempts: 1 })),
    );
  }
  const lines = shoppingList({
    rows,
    materials: pm.materials,
    hardware: projectHardware(project, pm),
    sheets: counts,
    runParts: project.runParts,
    sinks: sinkList(project),
    worktopJoints: worktopJointList(project),
    diagnostics: pm.diagnostics,
    runProducts: project.runProducts,
    runPriced,
    ...projectSellerChoices(project),
  });
  return { lines, est: estimate(lines, [...prices], seller) };
}
