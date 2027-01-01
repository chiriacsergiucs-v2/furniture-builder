---
paths:
  - 'src/persist/**'
  - 'packages/core/src/**'
  - 'src/online/**'
---

# Designs and storage

Moved from `CLAUDE.md`, "Engineering conventions"; loaded when a matching file is read or edited.

- Validate designs before load or import; imported designs get new ids; never persist generated geometry. A
  change to `packages/core/src/types.ts`, the design document or the model shape cites or creates an ADR, and a new
  document shape bumps `schemaVersion` and keeps old readers (ADR-011).
- Storage: never edit a shipped Dexie version; never delete rows the app cannot read (ADR-012). Use the
  `add-storage-version` skill. Nothing may delete or rewrite saved designs without the user's explicit decision.
