---
paths:
  - 'src/viewer/**'
  - 'src/ui/**'
---

# 3D viewer

Moved from `CLAUDE.md`, "Engineering conventions"; loaded when a matching file is read or edited.

- The 3D viewer only selects, never edits, stays lazy and mounts only when visible (ADR-014). Exceptions: the
  quick-count card over the 3D view (ADR-085), moving and turning project pieces in Move mode (ADR-093), resizing an
  imported 3D model (ADR-102), the height drag (ADR-122), fitting a wall picture (ADR-146), the turn handle
  (ADR-169), Move walls, which edits the room (ADR-308; audit 2026-12-24, A24-006), and dropping a piece from the piece
  list onto the 3D view, which adds it (ADR-303; audit 2026-12-24, P3-06). The mesh editor for an imported model (ADR-309) is not one of them: it is its own lazy dialog and scene, never the
  project's 3D view, and writes only a downloaded file.
