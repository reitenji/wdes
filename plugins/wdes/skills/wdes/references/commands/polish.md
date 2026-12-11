# A final visual and interaction review

Start from a nearly finished task and a comparable shipped screen. Capture matching views with the same content, viewport, zoom and theme. Preserve approved density and brand details. If the wrong action dominates the page, resolve that hierarchy with `layout` before tuning details. UI-001, GOV-002.

## Inspect in three passes

1. **Whole view.** Follow the first heading, current state, primary action and next section. Look for uneven gutters, a final orphaned action or an overlay that covers the last row. Identify the responsible container. UI-003.
2. **Repeated details.** Compare input and button baselines, icon optical weight, corner treatments, separators and number alignment. An arrow can look off-center because its SVG view box contains uneven whitespace. Inspect the asset and icon slot before adding a one-off offset. UI-004, UI-005.
3. **State changes.** Walk through default, hover, focus, pressed, selected, disabled, pending and error states where applicable. If “Save” collapses to a narrow spinner and shifts “Cancel” under the pointer, preserve the button's footprint and accessible name through the pending state. ENG-007, A11Y-002, PERF-006.

## Confirm the finish

Replay the main task by keyboard and pointer at narrow and wide widths. Inspect focus rings against clipped corners, hit areas, the longest translation and both ends of a scrolling list. Compare before and after at normal scale. Report concrete corrections and any shared-component risk outside the requested scope. A11Y-005, A11Y-007, UI-013, ENG-014.
