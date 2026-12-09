# Performance and runtime quality

## Field targets

Web Vitals good thresholds are LCP ≤ 2.5 s, INP ≤ 200 ms, and CLS ≤ 0.1, assessed at the 75th percentile of relevant real-user page visits. Track mobile/desktop populations separately where feasible. Lab measurements are diagnostic and not equivalent to field conformance; Lighthouse's Total Blocking Time is not INP.

| ID | Level | Rule | Verification | Basis |
|---|---|---|---|---|
| PERF-001 | SHOULD | Meet good Core Web Vitals field targets for representative pages or route groups; record coverage gaps. | CrUX where available or privacy-conscious RUM, p75 by population. | WEBVITALS |
| PERF-002 | MUST | Avoid introducing regressions beyond approved, reproducible performance budgets for affected flows; identify unavailable baselines. | Compare controlled lab tests and relevant field data where available. | WDES policy |
| PERF-003 | SHOULD | Deliver appropriately sized/compressed images and reserve layout space. Prioritize LCP resources when measured; defer offscreen resources where beneficial. | Network trace, rendered dimensions and CLS inspection. | WDES policy |
| PERF-004 | SHOULD | Reduce unnecessary JavaScript, render work and network requests; profile before adding memoization, virtualization or splitting. | Browser performance traces and framework profiler where available. | WDES policy |
| PERF-005 | SHOULD | Avoid mounting expensive inactive content unless preloading/retention is justified. Use the existing routing and loading conventions. | Inspect mounts, memory, navigation and state retention. | WDES policy |
| PERF-006 | MUST | Prevent avoidable layout shifts from asynchronously loaded UI; reserve space or use intentional layouts when appropriate. | Inspect layout-shift traces and interaction states. | WEBVITALS; WDES policy |
| PERF-007 | SHOULD | Avoid unnecessarily costly effects and animation; assess responsiveness on representative low-power devices. | Frame and long-task profiling; reduced-motion checks. | WDES policy |
| PERF-008 | SHOULD | Define project-specific performance budgets for relevant bundle, image, network and interaction costs. Set budgets from baseline and product requirements, not arbitrary universal limits. | Record and approve budgets in project profile. | WDES policy |
| PERF-009 | MUST | State environment, viewport, throttling, dataset, run count and field/lab distinction for quantitative comparisons. | Review test evidence. | WDES policy |

Never claim that a site meets field targets solely from a Lighthouse score, a single run or a visual inspection. When field data is unavailable, report it as unverified and use repeatable lab diagnostics to find regressions.
