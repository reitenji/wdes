# Motion, feedback and reduced motion

Describe the trigger, initial and final states, and the change a user needs to follow. Inspect the existing motion tokens and reduced-motion behavior.

1. Tie the transition to an observable state change, such as a panel expanding. Preserve the component's event handling and show pending or failed operations accurately. UI-012, UX-004.
2. Reuse established durations and easing. Prefer opacity or transforms when geometry can stay fixed. Keep focus and task completion independent of animation callbacks. A11Y-005, PERF-007.
3. Provide an immediate or low-motion path that communicates the same outcome. Check flashing limits and applicable pause controls for automatic movement. A11Y-016, A11Y-017.

Test rapid reversal, repeated activation, keyboard dismissal and navigation during the transition. Compare normal and reduced-motion settings. Record the final state and focus location, and inspect a frame trace for any visible stutter.
