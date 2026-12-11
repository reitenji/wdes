# Spacing, alignment and visual hierarchy

Mark the first place the eye should land, the information needed next and the action it supports. Capture the rendered surface with actual content. Trace container edges, text baselines and action columns from parent to child. UI-001, UI-003.

## Find the source of the mismatch

1. **Grouping.** Compare the distance from each label to its field and to the previous field. If they are equal, bring the label closer to its own input. Keep helper text and errors inside that group. UI-002.
2. **Alignment.** If only one section drifts, inspect inherited gutters, nested padding and track definitions. Change the first conflicting parent. Keep intentional optical offsets for icons local to the icon slot. RWD-007.
3. **Composition.** For a dense comparison, give shared values a common column. For a sequential task, let the next step follow the current one. A checkout summary can share a wide row with the form and sit before the final payment action on narrow screens. Preserve logical DOM and focus order. RWD-006.
4. **Depth.** Temporarily remove an inner border. If ownership becomes ambiguous, restore a divider or grouped surface. Otherwise use existing spacing tokens to separate sections. UI-004, UI-010.

Try `$wdes live layout` on one container to compare two gaps. Restore **Original** before leaving preview. Source changes require implementation scope.

## Verify the edges

Resize through the first wrap point with long labels and inline errors. Tab through each control. Record which edges align, where wrapping starts and whether sticky regions obscure focus. Use `adapt` for a change of composition across widths. RWD-003, A11Y-006.
