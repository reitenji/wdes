# Spacing, alignment and visual hierarchy

Identify the container, the user's primary task and the content that must remain visible together. Capture the starting viewport with realistic data.

1. Trace the edges of headings, fields and actions. Compare the gaps within each group against the gaps between groups. Locate the first parent that breaks the shared alignment. UI-002, UI-003.
2. Reuse the existing grid and spacing tokens. Adjust the responsible track, gap or padding locally. Keep DOM order meaningful and avoid compensating offsets on individual children. RWD-006, RWD-007.
3. When the grouping is unclear, use `$wdes live layout` to compare two gap values on one container. Restore its original CSS after preview. Edit the product only for an implementation request.

Resize through the first width where a label wraps. Tab through the group and check for overlap, unintended horizontal scrolling and obscured actions. Cite the viewport and affected edge in your result. RWD-003, A11Y-006.
