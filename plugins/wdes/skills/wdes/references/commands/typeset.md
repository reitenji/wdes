# Typography, reading order and line wrapping

Start with the target text, its role, the surrounding content and a representative long translation. Inspect the loaded font, fallback, available weights and the project's type variants.

1. Trace the intended reading order. Mark where a label looks like a heading, a heading competes with the primary action or a number loses its unit.
2. Compare computed size, weight, line height and line length with a similar component. Reuse the nearest role and adjust one variable at a time. Preserve heading semantics and the approved font family. UI-006, UI-004, A11Y-001.
3. For a live comparison, use `$wdes live typeset` on one element. Compare two line heights with the same text and width. Restore the original CSS after preview. Apply a source change only when requested.

Verify at the narrowest supported width, with 200% text resizing and user spacing overrides. Check descenders, wrapped buttons and long values for clipping. Record the chosen variant and the worst wrap you tested. A11Y-009, A11Y-010, UI-014.
