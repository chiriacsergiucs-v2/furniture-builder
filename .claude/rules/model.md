---
paths:
  - 'packages/core/src/**'
  - 'src/store/**'
  - 'src/ui/**'
  - 'src/viewer/**'
  - 'packages/nesting/**'
---

# Model and geometry

Moved from `CLAUDE.md`, "Engineering conventions"; loaded when a matching file is read or edited.

- Integer millimetres; x width, y height from floor, z depth from back; exact integer splits (ADR-003).
- Every view and list is a projection of `buildModel()`; never compute geometry in UI code (ADR-004).
- New product families reuse `buildCabinet` where a carcass exists (ADR-007).
- User input never throws and is never clamped silently; problems are diagnostics, checked independently of the
  generators; errors block export. Never hide or soften an error diagnostic (ADR-008).
