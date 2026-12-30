---
paths:
  - 'src/ui/**'
  - 'src/store/**'
  - 'src/viewer/**'
  - 'src/styles.css'
---

# UI

Moved from `CLAUDE.md`, "Engineering conventions"; loaded when a matching file is read or edited.

- Zustand selectors return stable references (no `.filter()`/`.map()` inside a selector).
- Keyboard focus visible; no horizontal page scroll at 390 px.
