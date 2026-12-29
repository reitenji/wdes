# Design judgment for shipping interfaces

**Give the most space to the evidence people need to make their next decision.** Start with their task, a representative piece of content and the cost of a mistake. Write a short design intention that predicts something visible. For example, “A dispatcher can spot the oldest unassigned job and see the nearest available driver together.”

## Let the product determine the composition

| Surface | Lead with | Protect |
|---|---|---|
| Marketing | A specific promised outcome, a real demonstration and a credible next step. Choose an image crop that explains the product. | The claim and its proof stay together on small screens. Avoid invented customer evidence. |
| Working tool | The selected object, comparable data, current state and controls needed for the next operation. Spend space on useful density. | Selection, keyboard efficiency, error recovery and context survive refreshes and responsive changes. |
| Reading | A legible title, purposeful opening and sustained reading rhythm. Let illustrations or tables expand when detail matters. | Reading position, heading order, link purpose and comfortable text resizing survive long content. |

## Follow a choice through the page

Start with a consequential change someone can actually make. Look at the screen just before the choice, immediately after it and at review. A visitor should be able to tell what is possible, what changed and where to continue. Use the shortest path that answers those questions.

Compare the state that carries the decision at narrow and wide widths. For a disclosure or dialog, [follow the keyboard path](JOURNEY.md#check-the-keyboard-path) with a real selection. Inspect the open content, then close it and check focus and retained choices. For a form or list, use the relevant validation, loading, empty or failure state and try recovery. Exercise the actual control by keyboard and touch when available. A static preview shows only the depicted state. Report any behavior still untested.

- **Before.** Use the existing hierarchy to show what differs between the closest options, what that changes for this task and why. A timetable can put “Arrives 12 minutes earlier · no transfer” beside the arrival time.
- **After.** Keep the active choice or relevant limit and its consequence visible where people decide what to do next. Distinguish a standing limit from an automatic substitution. Explain a replacement only when it happened, keep unaffected choices and make correction easy. Keep space for short feedback when its arrival would move the next target.
- **Review.** Let the eye follow the same values into the summary. Align comparable numbers, keep units attached and separate the quantity, rate and total when people need to verify all three. Keep conditions above a commitment. A reversible preview can be available earlier.

If the current choice becomes unavailable, make the recovery specific. Label a proposed alternative and its cost together, then name the change on the action. For example, “Next available · Friday · $72 for two” and “Switch to Friday” leave the original date selected until confirmation. Verify the new summary after the switch and the previous state on return. Suggest a date or price only when the product can verify it.

On a phone, try the shortest useful summary in the existing layout. If the action belongs further down, give the reader a clear way to it. Try a persistent control only when the task benefits. Check the last option, feedback and keyboard focus as they pass its edge. A visible button that covers the reason for choosing it makes the decision harder.

**Build character through the work.** Pick one relationship that belongs to this product and let it carry meaning in another state. A recording's waveform can become a trim guide and then show the saved excerpt. A dense ledger may need only a distinctive type rhythm and a stable amount column. Cover the decorative layer and check that the structure still helps. If a mark competes with a state, reduce the mark first.

## Resolve a design choice

For existing products, [check product fit](CRITIQUE.md#check-product-fit) before choosing a direction and after rendering. [Choose the scope](DIRECTION.md#choose-the-scope) for the page or component.

Use the [visual critique lenses](CRITIQUE.md#read-the-relationships) on the starting point and your candidate. Find one strong existing product pattern. Decide where its conventions help and where this task needs a different emphasis. Prefer the arrangement that keeps the critical comparison visible under the hardest realistic condition. Keep approved product decisions intact. GOV-002, GOV-007, UI-001.

Protect deliberate line breaks, scale relationships, imagery and material cues appropriate to this surface. Improve access to the next action around them.

Use a focused guide for the unresolved detail. In [Live](LIVE.md), try small styling changes on the actual element. For a different reading order or composition, show a separate [concept](PREVIEW.md#concept-format). Preserve the user's working state. Translate the chosen treatment into product components only when implementation is authorized. Ask a targeted question only when missing information would change the outcome materially and available evidence cannot resolve it.

## Inspect before shipping

- [ ] Capture the same route, state and viewport before and after. Read the first screen at normal size. Identify the object, state and next action. UI-003, UI-007.
- [ ] [Compare adjacent widths](COMPARE.md) across each changed breakpoint. Measure the affected element and check the hierarchy on both sides. Explain intentional changes in column count and preserve the content and artwork throughout. RWD-002, RWD-006.
- [ ] Finish the task with actual controls by keyboard and pointer. Compare destinations, payloads, permissions and persisted results. ENG-005, UX-016.
- [ ] Pause after a choice before scrolling or clicking again. Locate the new value, any changed condition and the next action. For a required on-screen target, add [a viewport assertion](JOURNEY.md#check-what-stays-in-view) at that step. Check again after undoing the choice.
- [ ] Exercise pending, empty, error, long translation and dense content where applicable. Check focus, contrast, narrow reflow and zoom. UX-009, A11Y-003, A11Y-005, A11Y-009.
- [ ] Inspect content settling and repeat interactions. Record the visible improvement, tradeoff and any untested states. Reserve conformance claims for appropriately scoped evaluation. PERF-006, A11Y-019, GOV-004.
