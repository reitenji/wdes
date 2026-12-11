# Applying Hacker Laws in a WDES review

Choose a principle when it helps explain a problem someone encounters in the product. Use the linked WDES rules to decide what to verify. Each example below suggests evidence for a particular task. Gate decisions still come from the project policy and the [WDES rule catalog](../standard/STANDARD.md).

## Reviewing a user task

| Principle | Situation | What to verify |
|---|---|---|
| [Fitts' Law](https://github.com/dwmkerr/hacker-laws#fitts-law) | In a dense table, a user trying to open a row menu can hit the neighboring delete action. | On the smallest supported touch layout, measure the clickable boxes and spacing, including padding around the visible icons. Check any applicable target-size exception and try opening the intended menu. See [A11Y-007 and A11Y-008](../standard/ACCESSIBILITY.md). |
| [Hick's Law](https://github.com/dwmkerr/hacker-laws#hicks-law-hick-hyman-law) | An export dialog presents file format, destination and advanced encoding choices before a user can download a default CSV. | Walk through a default export and an export with a specific encoding. If you group advanced options, check that the common path is easier to complete and the encoding remains discoverable. See [UX-006 and UX-011](../standard/UX_PATTERNS.md). |
| [Principle of Least Astonishment](https://github.com/dwmkerr/hacker-laws#the-principle-of-least-astonishment) | “View invoice” initiates a download on one screen and opens a detail page on another. | Compare both controls' labels, roles, and actual destinations. Activate each with a keyboard and check the result against the label and the product convention. See [UX-002 and UX-003](../standard/UX_PATTERNS.md). |

## Reviewing an implementation change

| Principle | Situation | What to verify |
|---|---|---|
| [Hyrum's Law](https://github.com/dwmkerr/hacker-laws#hyrums-law-the-law-of-implicit-interfaces) | Changing the default type of a shared button can silently break a form that relied on implicit submit. | Locate affected forms. Before and after the edit, submit the same fixture by clicking Save and by pressing Enter in a text field. Check that each action makes one request with the expected payload and displays the saved state. See [ENG-004, ENG-005 and ENG-014](../standard/ENGINEERING.md). |
| [Amdahl's Law](https://github.com/dwmkerr/hacker-laws#amdahls-law) | A team proposes parallelizing CSV formatting to speed up a report export that also waits for a server response. | Trace the export from click to file ready. Separate the time available to parallelize from the rest. Compare the full export before and after on the same dataset, device, and network profile. See [PERF-004 and PERF-009](../standard/PERFORMANCE.md). |
| [Premature Optimization Effect](https://github.com/dwmkerr/hacker-laws#premature-optimization-effect) | Search results feel slow and the proposed fix is to virtualize the list. | Record a trace from keystroke to visible results at a representative list size. Check whether the delay occurs in the request, filtering, or rendering. If you change the list, repeat the measurement and exercise keyboard navigation across the previously visible boundary. See [PERF-004](../standard/PERFORMANCE.md) and [A11Y-005](../standard/ACCESSIBILITY.md). |
| [Goodhart's Law](https://github.com/dwmkerr/hacker-laws#goodharts-law) | A form test reports success whenever a toast appears, even when the saved amount is wrong. | Start with a known amount, submit a different one, reopen the form and check the persisted value. Record the result of the user's task alongside the original test metric. See [UX-016](../standard/UX_PATTERNS.md) and [ENG-013](../standard/ENGINEERING.md). |

For a finding, cite the applicable WDES rule, the observed behavior and its impact. For example, if activating Save with Enter reloads settings and discards the edit, report the reproduced regression under ENG-005. Hyrum's Law helps explain why the existing keyboard path was worth testing.

The principle names link to Dave Kerr and contributors’ [Hacker Laws](https://github.com/dwmkerr/hacker-laws), © Dave Kerr 2021, published under [CC BY-SA 4.0](https://github.com/dwmkerr/hacker-laws/blob/main/LICENSE). The WDES scenarios, rule mappings and verification steps were written for this guide.
