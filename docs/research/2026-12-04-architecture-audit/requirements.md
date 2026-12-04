# Furniture Builder — Exhaustive Architecture Audit and Decomposition Strategy

Source: the user's request of 2026-12-04, kept verbatim. This file is the original requirement text that every
reviewer pass receives (section 18). Do not edit it; a changed requirement is recorded in
`review/specification-diff.md`. The goal that drives it is `goals/architecture-audit.md`.

## 1. Mission

Act as a principal software architect, senior TypeScript engineer, UI architecture specialist, performance engineer and software maintainability auditor.

Repository:
https://github.com/chiriacsergiucs-v2/furniture-builder

Perform an exhaustive, source-grounded architectural investigation of the entire repository, with particular emphasis on the furniture editor screen and its underlying systems.

The investigation must identify opportunities to reduce complexity, improve modularity, simplify dependency flows, remove unnecessary code and increase maintainability without sacrificing functionality.

Do not implement production refactoring during this investigation.

## 2. Repository initialization

Before drawing architectural conclusions:

- Resolve the current default branch and commit SHA.
- Read AGENTS.md, CLAUDE.md and applicable repository-level instructions.
- Discover architecture decisions, documentation, skills, workflows, specialist agents and conventions.
- Inventory the complete tracked repository.
- Identify generated files, dependencies, assets, test fixtures and production source files.
- Document all exclusions and their justification.
- Establish a reproducible baseline tied to the audited commit.

Do not rely exclusively on existing documentation. Verify documentation against actual implementation.

## 3. Complete repository code map

Produce a navigable map of the entire codebase.

For every relevant file, document:

- Path and responsibility.
- Architectural layer.
- Feature or domain ownership.
- Lines of code.
- Exported symbols.
- Major internal symbols.
- Direct imports and consumers.
- External dependencies.
- State ownership.
- Side effects.
- Associated tests.
- Complexity indicators.
- Refactoring candidates.

Include every tracked file in the inventory, even when excluded from deeper analysis.

Generate both human-readable and machine-readable code maps.

## 4. Architecture reconstruction

Reverse-engineer the actual architecture rather than assuming the intended architecture.

Document:

- Application entry points.
- Routing and navigation.
- Feature boundaries.
- Domain models.
- Application services.
- State management.
- UI component architecture.
- Persistence and serialization.
- API and network boundaries.
- Geometry and rendering systems.
- Validation and calculation engines.
- Configuration and infrastructure.
- Testing architecture.

Identify architectural violations, inconsistent patterns and undocumented dependencies.

Compare intended architecture against actual architecture.

## 5. Dependency and interdependency analysis

Construct directed dependency graphs at repository, package, module, file and symbol levels.

Analyze:

- Incoming and outgoing dependencies.
- Transitive dependencies.
- Circular dependencies.
- Cross-feature dependencies.
- Domain-to-UI coupling.
- UI-to-infrastructure coupling.
- Shared-state dependencies.
- Runtime subscriptions.
- Callback propagation.
- Event-driven communication.
- Dependency inversion violations.
- Temporal coupling.
- Initialization order.
- Implicit behavioral contracts.

Identify strongly connected components and calculate fan-in and fan-out.

For every major architectural hotspot, explain which files depend on it, which files it depends on, why those dependencies exist, and what would break if it were extracted.

Distinguish static imports from runtime behavioral dependencies.

## 6. Exhaustive editor screen investigation

Treat the furniture editor as a dedicated architectural subsystem.

Reconstruct its complete component hierarchy and identify every discovered:

- Screen.
- Toolbar.
- Panel.
- Sidebar.
- Inspector.
- Dialog.
- Modal.
- Menu.
- Wizard.
- Canvas.
- Viewport.
- Overlay.
- Selection mechanism.
- Editing control.
- Configuration form.
- Feedback and validation mechanism.

Do not assume these elements exist. Discover and verify them from source.

For every editor component, document:

- Responsibility and rendering conditions.
- Props and callback contracts.
- Local and shared state.
- Context providers.
- Store selectors.
- Hooks.
- Derived values.
- Effects and subscriptions.
- Parent and child relationships.
- Domain dependencies.
- Persistence dependencies.
- Rendering costs.
- Existing test coverage.
- Extraction feasibility.

Identify components responsible for multiple unrelated concerns.

Produce a complete editor UI tree, state-ownership map, event-routing map and interaction dependency graph.

## 7. End-to-end flow decomposition

Discover and catalogue every implemented user workflow.

Investigate applicable flows such as:

- Project creation and loading.
- Furniture creation.
- Guided furniture configuration.
- Dimension changes.
- Material selection.
- Panel editing.
- Hardware configuration.
- Drilling configuration.
- Geometry recalculation.
- Selection and manipulation.
- Undo and redo.
- Validation.
- Persistence.
- Import and export.
- Visualization and rendering.

These are discovery targets, not claims about existing functionality.

For each confirmed flow, trace:

User action → UI handler → state transition → domain operation → calculation → side effects → persistence → rendering → user feedback.

Document exact files and symbols at every stage.

Identify redundant transformations, duplicated validation, circular update mechanisms, unnecessary rendering and excessive coordination.

Analyze both successful and failure paths.

## 8. State architecture audit

Identify every state owner and determine whether its scope is appropriate.

Classify state as:

- Domain state.
- Editor session state.
- Persistent state.
- Transient UI state.
- Derived state.
- Server state.
- Rendering state.

Investigate duplicated state, synchronization problems, stale derived values, unnecessary global state, over-broad subscriptions and conflicting sources of truth.

Propose a state ownership model with explicit boundaries and contracts.

Do not recommend additional stores, contexts or reducers merely to increase the number of modules.

## 9. Splitability analysis

Evaluate the feasibility of extracting each complex component, hook, module or subsystem.

For every extraction candidate, provide:

- Current responsibility breakdown.
- Proposed responsibility breakdown.
- Exact source files and symbols.
- Dependencies that must move.
- Dependencies that must remain.
- Proposed public interfaces.
- State ownership changes.
- Side-effect migration.
- Required compatibility adapters.
- Required tests.
- Risks and limitations.
- Estimated implementation complexity.
- Independent deployability.
- Rollback strategy.

Evaluate whether extraction genuinely reduces coupling and complexity or merely redistributes it.

Avoid arbitrary file-size targets, excessive fragmentation, unnecessary abstractions and generic utility dumping grounds.

## 10. Code bloat and cleanup audit

Investigate:

- Dead files and symbols.
- Unreachable branches.
- Unused exports.
- Obsolete compatibility code.
- Duplicate components.
- Duplicate calculations.
- Duplicate validation.
- Redundant state.
- Unnecessary wrappers.
- Excessive abstraction.
- Over-engineered factories.
- Repeated transformations.
- Oversized hooks.
- Oversized components.
- Dependency bloat.
- Obsolete feature flags.
- Barrel-file complexity.
- Excessive documentation duplication.

Classify every finding as confirmed, probable or unverified.

Never recommend deletion solely because a static analysis tool reports a symbol as unused. Check dynamic imports, runtime registration, configuration, public interfaces and test usage.

Quantify potential reduction where evidence permits.

## 11. Complexity and performance measurements

Measure or calculate where tooling permits:

- LOC and logical LOC.
- Cyclomatic complexity.
- Cognitive complexity.
- Nesting depth.
- Function and component size.
- Import fan-in and fan-out.
- Circular dependencies.
- Coupling and cohesion indicators.
- Code duplication.
- Dependency depth.
- Bundle contribution.
- Render frequency.
- Recalculation frequency.
- Test coverage.
- Change hotspots from Git history.

Document the exact measurement method, tool version and limitations.

Do not fabricate measurements unavailable in the execution environment.

Distinguish observed performance problems from theoretical risks.

## 12. Testing architecture and modularity

Map every existing test to the production code and behavior it protects.

Evaluate:

- Unit tests.
- Integration tests.
- Component tests.
- End-to-end tests.
- Domain calculation tests.
- Geometry tests.
- Persistence and serialization tests.
- Regression tests.
- Performance tests.
- Test fixtures and factories.

Identify modules that are difficult to test independently and explain the architectural reasons.

Define characterization tests required before extraction.

Propose contract tests, invariant tests, property-based tests and golden fixtures where appropriate.

Every refactoring proposal must include a behavior-preservation strategy and explicit regression acceptance criteria.

## 13. Proposed target architecture

Produce a target architecture grounded in the discovered codebase.

Define:

- Feature boundaries.
- Domain boundaries.
- Application orchestration.
- UI composition.
- Editor coordination.
- State ownership.
- Service interfaces.
- Dependency direction.
- Public module contracts.
- Infrastructure adapters.
- Testing boundaries.

For each proposed architectural change, compare at least three alternatives where meaningful:

1. Preserve and improve the existing architecture.
2. Incrementally extract or reorganize responsibilities.
3. Introduce a stronger architectural boundary.

Include the option of doing nothing when its cost-benefit ratio is superior.

Evaluate alternatives against maintainability, complexity, testing, performance, migration risk and implementation effort.

## 14. Architecture diagrams

Generate current-state and proposed-state diagrams using Mermaid or an equivalent machine-readable format.

Mandatory diagrams:

- System architecture.
- Repository module hierarchy.
- Feature dependency graph.
- Circular dependency clusters.
- Editor component hierarchy.
- Editor state ownership.
- Editor data flow.
- Editor event flow.
- Domain model relationships.
- Persistence boundaries.
- Critical workflow sequence diagrams.
- Rendering and recalculation pipeline.
- Testing boundaries.
- Proposed module extraction.
- Migration dependency graph.

Use multiple focused diagrams instead of one unreadable repository-wide graph.

Validate diagram syntax and ensure every named component corresponds to actual code or is explicitly labeled as proposed.

## 15. Findings and prioritization

Assign each finding a stable identifier.

For every finding, include:

- Severity.
- Confidence.
- Evidence.
- Exact file and symbol references.
- Root cause.
- Affected functionality.
- Architectural consequences.
- Recommended correction.
- Alternative solutions.
- Estimated effort.
- Migration risk.
- Expected benefit.
- Testing requirements.
- Dependencies on other findings.

Rank recommendations using a transparent weighted model:

- Maintainability benefit: 25%.
- Complexity reduction: 20%.
- Testability improvement: 20%.
- Coupling reduction: 15%.
- Bloat reduction: 10%.
- Performance benefit: 10%.

Score implementation effort and migration risk separately.

Do not present subjective scores as measured facts.

## 16. Incremental migration roadmap

Create a dependency-aware refactoring roadmap.

Separate:

- Baseline protection and characterization tests.
- Safe cleanup.
- Dependency untangling.
- State ownership improvements.
- Domain extraction.
- Editor decomposition.
- Performance optimization.
- Legacy removal.
- Architecture enforcement.

Break work into independently reviewable pull-request-sized units.

For each unit, specify:

- Scope.
- Affected files.
- Preconditions.
- Dependencies.
- Proposed changes.
- Explicit non-goals.
- Acceptance criteria.
- Required tests.
- Expected architectural improvement.
- Rollback procedure.

Avoid a big-bang rewrite.

## 17. Deliverables

Create a dedicated architecture audit documentation package, respecting existing repository conventions.

Suggested structure:

architecture-audit/

- README.md
- executive-summary.md
- methodology.md
- repository-inventory.md
- architecture-current.md
- architecture-target.md
- dependency-analysis.md
- editor-architecture.md
- editor-component-map.md
- editor-state-map.md
- editor-splitability.md
- workflow-catalog.md
- complexity-metrics.md
- code-bloat-audit.md
- testing-audit.md
- findings-register.md
- migration-roadmap.md
- architectural-decisions.md
- limitations.md
- diagrams/
- flows/
- modules/
- data/

Machine-readable outputs:

- file-inventory.json
- symbol-inventory.json
- dependency-graph.json
- component-tree.json
- state-ownership.json
- workflow-catalog.json
- metrics.json
- findings.json
- refactoring-candidates.json
- migration-plan.json
- coverage-manifest.json

Include a navigable index and cross-links between findings, diagrams, source files and roadmap tasks.

Use commit-pinned source references wherever possible.

## 18. Five-pass adversarial review

Execute five sequential investigation and refinement passes.

After each pass, initiate a separate reviewer context where supported.

Randomly select its professional perspective from relevant architecture, reliability, testing, performance, maintainability, usability or software engineering disciplines.

Each reviewer must receive the original requirements and the current investigation output.

The reviewer must:

- Challenge every requirement.
- Identify missing evidence.
- Challenge assumptions.
- Search for omitted workflows and files.
- Identify unjustified abstractions.
- Test proposed architectural boundaries.
- Challenge metrics and scoring.
- Identify migration and regression risks.
- Check consistency between diagrams and code.
- Question the practicality of recommendations.
- Verify that earlier findings have not been lost.

Return a structured verdict:

- PASS, CONDITIONAL PASS or FAIL.
- Critical defects.
- Major defects.
- Minor defects.
- Unsupported claims.
- Missing requirements.
- Required corrections.
- Evidence supporting the verdict.

The next pass must incorporate corrections while preserving every unaffected requirement.

Maintain a complete iteration log, verdict history, specification diff and finding disposition register.

Do not describe reviewers as independent agents if they were simulated within one execution context.

Do not fabricate reviewer execution.

## 19. Completion gates

Do not mark the audit complete unless:

- Every tracked file is inventoried.
- Every in-scope production source file has been analyzed.
- Every discovered editor component is mapped.
- Every discovered major workflow is documented.
- Dependency graphs reconcile with the analyzed source.
- All confirmed cycles and major coupling hotspots are documented.
- Findings have traceable source evidence.
- Refactoring candidates include testing and migration strategies.
- Current and target diagrams are validated.
- Machine-readable deliverables parse successfully.
- Documentation links resolve.
- All critical reviewer findings are resolved or explicitly reported as blockers.
- All exclusions are recorded.
- The final coverage manifest reconciles discovered and analyzed files.

An incomplete investigation must remain explicitly incomplete.

## 20. Final execution rules

Preserve existing behavior.

Prefer simplification over new abstraction.

Do not conflate file count reduction with complexity reduction.

Do not recommend splitting without analyzing dependencies.

Do not assume missing tests imply broken functionality.

Do not assume existing documentation is accurate.

Do not hide unsupported conclusions, unavailable metrics or incomplete work.

Do not modify production application code.

Deliver the documentation through the repository's established workflow, using a draft pull request where supported and authorized.

The final report must state exactly what was inspected, measured, verified, excluded, blocked and left unresolved.
