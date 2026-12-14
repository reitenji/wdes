# Motion, feedback and reduced motion

For reusable CSS with loading, entry and feedback states see [Motion](../workflows/REFINE.md#motion).

For an existing interface, [check product fit](../workflows/CRITIQUE.md#check-product-fit). Observe how an equivalent control separates hover, focus and selection. Cross a boundary beside a selected neighbor in both directions. Inspect the midpoint for moving fills cutting through rules or hiding focus. Keep immediate feedback when it is clearer.

Name the event and what users might lose track of, such as the destination of a moved row or the source of an opening panel. Capture the start and end states. If the change is already clear, keep it immediate and inspect the feedback with `clarify`. UI-012.

## Choreograph one transition

- **Expansion.** Keep the trigger anchored, reflect the expanded state and reveal the related region. For a details panel, rotate its disclosure mark as the panel opens. Avoid animating every child separately. A11Y-002.
- **Interruption.** Reversing the trigger halfway should move from the current position toward the new destination. Cancel stale callbacks. Keep hidden controls out of the tab order and restore focus logically when closing a dialog. A11Y-014.
- **Waiting.** Show pending state on activation. Confirm success only on the corresponding result. A decorative sequence must never determine when a form submits or when a user can continue. UX-004.
- **Rendering.** Reuse existing motion tokens. Prefer transforms or opacity for visual movement when surrounding layout can stay fixed. Trace layout and paint during the heaviest transition. PERF-007.

## Exercise the alternative path

Compare normal playback with reduced motion enabled. Remove spatial travel where possible and keep a persistent end-state cue. Check automatic movement for appropriate pause controls and flashing limits. Reverse twice, dismiss with the keyboard and navigate away mid-transition. Check final state, active element and unexpected page movement. A11Y-005, A11Y-016, A11Y-017.
