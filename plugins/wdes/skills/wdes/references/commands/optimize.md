# Rendering and interaction performance

Define a user action, its observable completion point, the representative dataset and any approved budget. Record the starting build, device, viewport, cache state and throttling.

1. Repeat the task and capture a trace. Find where the elapsed time goes across request, script, layout and paint. Identify the largest cost the requested change can affect. PERF-004, PERF-009.
2. Match the intervention to the trace. Right-size oversized images, reserve missing dimensions or defer expensive inactive content when state retention allows. Avoid unrelated framework changes. PERF-003, PERF-005, PERF-006, ENG-003.
3. Repeat the same runs on the changed build. Compare the median and spread against the baseline and approved budget. Keep lab and field observations distinct. PERF-002, PERF-009.

Verify the same output, keyboard path and retained state after navigation. Report timings with units and run count. If a comparable baseline is unavailable, identify the missing measurement and leave the speedup unquantified.
