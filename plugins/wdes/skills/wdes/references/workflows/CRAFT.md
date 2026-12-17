# Design judgment for shipping interfaces

**Give the most space to the evidence people need to make their next decision.** Start with their task, a representative piece of content and the cost of a mistake. Write a short design intention that predicts something visible. For example, “A dispatcher can spot the oldest unassigned job and see the nearest available driver together.”

## Let the product determine the composition

| Surface | Lead with | Protect |
|---|---|---|
| Marketing | A specific promised outcome, a real demonstration and a credible next step. Choose an image crop that explains the product. | The claim and its proof stay together on small screens. Avoid invented customer evidence. |
| Working tool | The selected object, comparable data, current state and controls needed for the next operation. Spend space on useful density. | Selection, keyboard efficiency, error recovery and context survive refreshes and responsive changes. |
| Reading | A legible title, purposeful opening and sustained reading rhythm. Let illustrations or tables expand when detail matters. | Reading position, heading order, link purpose and comfortable text resizing survive long content. |

## Resolve a design choice

For existing products, [check product fit](CRITIQUE.md#check-product-fit) before choosing a direction and after rendering. For a focused change compare the original with the smallest local variant. Reserve alternative compositions for an open layout decision.

Use the [visual critique lenses](CRITIQUE.md#read-the-relationships) on the starting point and your candidate. Find one strong existing product pattern. Decide where its conventions help and where this task needs a different emphasis. For an open layout decision compare two genuinely different arrangements with the same data, such as a map beside dispatch assignments versus a list with a map on selection. Prefer the arrangement that keeps the critical comparison visible under the hardest realistic condition. Keep approved product decisions intact. GOV-002, GOV-007, UI-001.

For identity and page-level polish use the [art direction workflow](DIRECTION.md). Protect deliberate line breaks, scale relationships, imagery and material cues appropriate to this surface. Improve access to the next action around them. If one version has the right character and another has the better reading order, compose and inspect a third version before deciding.

Use a focused guide for the unresolved detail. In [Live](LIVE.md), try small styling changes on the actual element. For a different reading order or composition, show a separate [concept](PREVIEW.md#concept-format). Preserve the user's working state. Translate the chosen treatment into product components only when implementation is authorized. Ask a targeted question only when missing information would change the outcome materially and available evidence cannot resolve it.

## Inspect before shipping

- [ ] Capture the same route, state and viewport before and after. Read the first screen at normal size. Identify the object, state and next action. UI-003, UI-007.
- [ ] [Compare adjacent widths](COMPARE.md) across each changed breakpoint. Measure the affected element and check the hierarchy on both sides. Explain intentional changes in column count and preserve the content and artwork throughout. RWD-002, RWD-006.
- [ ] Finish the task with actual controls by keyboard and pointer. Compare destinations, payloads, permissions and persisted results. ENG-005, UX-016.
- [ ] Exercise pending, empty, error, long translation and dense content where applicable. Check focus, contrast, narrow reflow and zoom. UX-009, A11Y-003, A11Y-005, A11Y-009.
- [ ] Inspect content settling and repeat interactions. Record the visible improvement, tradeoff and any untested states. Reserve conformance claims for appropriately scoped evaluation. PERF-006, A11Y-019, GOV-004.
