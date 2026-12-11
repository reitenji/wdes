# Responsive layouts, touch and zoom

Start with a complete task, the supported viewport and input matrix, and a difficult content case such as a long localized address.

1. Resize continuously until the first control wraps, clips or becomes unreachable. Record the container width, height and input mode. Use that constraint to select an existing responsive pattern. RWD-001, RWD-002.
2. Let content wrap or stack while preserving reading order. Give genuinely two-dimensional data a usable local scroll region. Keep required actions discoverable by touch and keyboard. RWD-003, RWD-005, RWD-006.
3. Exercise dialogs and sticky actions at a short height with the on-screen keyboard open. Check that focus stays visible and dismissal remains reachable. RWD-009, A11Y-006.

Repeat the original task on both sides of each changed breakpoint and at 320 CSS px equivalent where applicable. Measure pointer targets, record exceptions and list untested combinations. A11Y-007, A11Y-009.
