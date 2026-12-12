# Responsive layouts, touch and zoom

Trace one complete task on the widest and narrowest supported surfaces. Resize continuously with a long translation and populated data. Record the first broken element, its available container width, viewport height and input mode. RWD-001, RWD-002.

## Choose what changes at the constraint

1. **A component breaks inside a narrow panel.** Let the component respond to available space. Check intrinsic widths, minimum tracks and unbroken strings. Wrap actions or stack label and value before introducing another page breakpoint. RWD-004, RWD-007.
2. **The task changes shape.** A desktop filter rail can become a labeled disclosure with active filter count and clear action. Preserve selections and show the effect on results. A comparison table may need local horizontal scrolling with reachable headers. Check that unrelated content still reflows. UX-010, RWD-003.
3. **The input changes.** Expose hover-only actions through a visible trigger. Offer a single-pointer alternative for necessary drag operations. Measure the actionable hit area, including the dismiss button. Apply the 24 × 24 CSS px minimum or document the applicable exception. RWD-005, A11Y-007, A11Y-015.
4. **Height runs out.** Open the virtual keyboard with the last field focused. Let the dialog body scroll and keep submit and dismissal reachable in landscape. RWD-009, A11Y-006.

## Finish the same task

Run [text resizing and spacing trials](../workflows/COMPARE.md#test-text-resizing-and-spacing) on the narrowest supported layout and a wider one. Compare the effective type size and the next action in both trials. Repeat the task with the longest value selected.

Cross the changed breakpoint in both directions mid-entry. Verify retained data, reading order, visible focus, 200% text resizing and applicable reflow at 320 CSS px equivalent. Record widths and actual devices tested separately from emulation. A11Y-009, RWD-006.
