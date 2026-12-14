# A final visual and interaction review

For page-level polish follow [Design, render, judge and revise](../workflows/REFINE.md). Inspect the actual candidate screens and test the primary action before deciding. A preset can be a starting point for custom work.

Start from the existing screen and a comparable shipped pattern when available. Capture matching views with the same content, viewport, zoom and theme. Preserve all copy, artwork, credits and behavior within a visual-only brief. If the wrong action dominates the page, resolve that hierarchy with `layout` before tuning details. UI-001, GOV-002.

Run the [reading test](../workflows/DIRECTION.md#run-the-reading-test) before deciding on a visual treatment. Keep related facts, controls and captions together. Check that the first and last elements in each group make sense when viewed on their own.

[Check product fit](../workflows/CRITIQUE.md#check-product-fit) before choosing the change and again on the full result. Try the closest shipped variant first. Move across a shared edge beside a selected item and return by keyboard. Reject a treatment that creates a false second selection or makes an incidental element dominate the page.

## Inspect in three passes

For full-page polish, run [Art direction](../workflows/DIRECTION.md) before the detail pass. Render and choose the composition without handing the choice back to the user. Verify the winning version in the actual page. Skip this exploration for narrowly scoped repairs.

1. **Whole view.** Follow the first heading, current state, primary action and next section. Look for uneven gutters, a final orphaned action or an overlay that covers the last row. Identify the responsible container. UI-003.
2. **Repeated details.** Compare text baselines, separators, optical weight and number alignment. In a magazine spread, check the byline against the illustration caption and the issue date against the masthead. At narrow widths, keep each credit close to its subject. Check the actual glyphs and SVG bounds before adjusting a container. UI-004, UI-005.
3. **State changes.** Walk through default, hover, focus, pressed, selected, disabled, pending and error states where applicable. If “Save” collapses to a narrow spinner and shifts “Cancel” under the pointer, preserve the button's footprint and accessible name through the pending state. ENG-007, A11Y-002, PERF-006.

## Confirm the finish

At the narrowest supported size, record the button rectangle before activation and after the longest selected label appears. If it moves, check the adjacent controls and the return action. Reserve enough room for the longer label while allowing text to wrap at increased font sizes. Recheck the reading sequence for confirmations and inspect diagram labels at the actual tablet breakpoint.

Compare at normal size and at a distance. In the working view look for a plausible wrong decision caused by an exception that visually resembles a normal state. In a poster or editorial view look for an arbitrary treatment in the headline. Try a relationship derived from the subject's geometry. Keep the change only if it strengthens recognition and reading.

Use [matched page comparisons](../workflows/COMPARE.md) around the old and new breakpoints. Measure the prose width and first visible lines even when the page has no horizontal overflow. Check that a shorter opening still gives the headline and art their intended emphasis. Verify the effect of each style warning in context before changing anything. RWD-002, UI-006.

Replay the main task by keyboard and pointer at narrow and wide widths. Inspect focus rings against clipped corners, hit areas, the longest translation and both ends of a scrolling list. Compare before and after at normal scale. Report concrete corrections and any shared-component risk outside the requested scope. A11Y-005, A11Y-007, UI-013, ENG-014.
