# Rendering and interaction performance

Define a start event and the first useful visible result. For a filter change, measure until the expected rows paint and can be used. Record build, device, viewport, network, CPU settings, cache state, dataset, run count and any project budget. PERF-002, PERF-009.

## Follow a representative trace

- **Waiting for content.** Inspect the request waterfall and the actual largest painted element. For an oversized lead image, compare intrinsic and displayed dimensions, select an appropriate source and reserve its aspect ratio. Deferring the lead image can delay the first useful view. PERF-003, PERF-006.
- **Waiting after input.** Correlate long tasks with event handlers, repeated filtering and rendering. If each keystroke rebuilds every row, isolate the measured work. Check whether a shorter render path suffices before virtualizing a keyboard-navigable list. PERF-004.
- **Invisible work.** Count requests and mounts in inactive panels. Defer an expensive chart only after checking prefetch needs, first-open cost and retained state on return. PERF-005.
- **Unstable controls.** Record layout shifts while fonts, images and messages load. Reserve the specific space responsible for movement. Check the pointer can still land on the intended action. PERF-006.

## Re-run the original task

Use the same environment and separate cold from warm runs. Compare median, spread and budget with units. Verify output, keyboard path, scroll position and retained edits. Report lab observations separately from field data. Without a comparable baseline, leave speedup unquantified. Keep unrelated architecture changes outside scope. ENG-003, PERF-009.
