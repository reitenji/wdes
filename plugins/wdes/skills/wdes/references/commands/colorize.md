# Palette roles, contrast and states

Collect the target's semantic role, surrounding surface, supported themes and interactive states. Trace its computed foreground and background back to the theme map.

1. Choose the existing role for the intended meaning. Check related controls before reusing a status color for emphasis. Keep changes local unless the task covers the shared palette and its consumers. TOK-002, TOK-003.
2. For a live comparison, use `$wdes live colorize` to try two approved foregrounds on one element over the same surface. Restore its original CSS afterward. Previewing a choice leaves product files untouched.
3. Pair errors, selection and status with a visible cue such as a label, checkmark or outline. Inspect the cue with color removed. UI-008, A11Y-004.

Measure rendered contrast over actual backgrounds, including opacity and overlays. Check text, control boundaries and focus indicators against applicable thresholds in each theme. Report the weakest measured pair, its state and its ratio. A11Y-003, UI-013.
