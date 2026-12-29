# Visual critique

Keep the review read-only unless implementation is requested. Start with the person, their immediate decision and the cost of a misreading. Name the two things they need to connect. Different areas on the same page can call for different priorities.

- **Scan and compare.** Keep comparable values in stable positions. A dense view can be the clearest one. Find the exception, then return to the same item after a state change.
- **Read and recognize.** Trace the transition from title or artwork into sustained reading. A deliberate pause or repeated signature may help recognition. Read the first sentence and a section boundary.
- **Choose and commit.** Follow one option through its conditions, consequence and action. Recheck after switching options. A prominent action can be premature if its consequence comes later.

## Check product fit

**Before proposing.** Resolve the current route, revision and state from the brief, open preview or repository. Keep the approved product, the user's latest draft and any outside inspiration distinct. A follow-up inherits the same scope. If the actual target is unavailable, state the gap and avoid inventing a substitute. Where a precedent is missing, check the task against the [standard](../standard/STANDARD.md) and distinguish advice from a requirement.

1. Find the closest shipped example by **job and state**. A persistent choice and a command can have the same shape yet need different feedback. Trace the example to a component, variant or token when possible. Inspect the immediate surroundings too. When conventions conflict, prefer the approved system and the example closest in role and density. Say what remains uncertain.
2. Name the constraints that matter here. Check text scale and weight against the surrounding hierarchy, spacing within and between groups, surfaces and boundaries, semantic color and the distinction between transient and persistent feedback. Look at the actual labels and values as well as their container. Keep a short working note such as “Use the gallery's existing view switch. Keep selected mode visible while previewing a neighbor. Protect the image caption's position.”
3. Start with that component or the unchanged original. Identify one task the current treatment fails and the smallest change likely to help. Only introduce another visual convention for a specific unmet need, accessibility issue or explicit new direction. An attractive isolated crop alone cannot justify it.

**Before presenting.** Challenge the candidate without waiting for user feedback. Compare matching full views at normal scale, then the changed detail. Keep data, theme, zoom, viewport and selection constant. Check whether a new focal point displaced the primary action, the first useful record or a brand cue. Inspect both sides of the relevant breakpoint.

For interactive groups, move the pointer across adjacent items in both directions, including a selected neighbor. Pause at the boundary and leave the group. Check divider ends, gaps, fills, focus rings, clipping and layout shifts during the transition. Compare keyboard focus, persistent selection and touch use without hover. If a moving surface makes a divider look doubled or a second option look selected, try the product's own feedback first. Keep a meaningful separator when it still aids grouping. Check reduced motion separately. A still image cannot establish how a transition behaves.

Keep the change only if it helps the task and the surrounding hierarchy and state distinctions survive. If it loses, revise and recheck within scope or retain the baseline. In a critique, describe the rejected treatment and the better local alternative. Report the strongest evidence, the judgment and any unverified state briefly. A deliberate difference can win, for example larger touch padding that preserves the product's typography and selection cues.

## Read the relationships

Look at the rendered view **before** reading tool output. At thumbnail size describe what you notice first and next. At actual size trace the intended task. Where do the paths diverge? Check the smallest relevant width and a contrasting state with the same data. Identify a strength to protect. If only source is available, name the hypothesis and the missing view. A screenshot supports visible relationships but cannot establish computed CSS, interaction success or attention across users.

Use the relevant lenses together. Report the few relationships that change a decision. A focused critique can stop after one. These are prompts for judgment under the [existing visual rules](../standard/VISUAL_DESIGN.md).

| Lens | Look for evidence and a counterexample | Try and verify |
|---|---|---|
| Hierarchy · UI-001, UI-007 | Compare the intended lead with its strongest rival by placement, occupied area, contrast and isolation. Can a rare warning legitimately interrupt the normal order? | Quiet the competing routine action using an existing variant before enlarging the lead. Recheck the urgent state and the path back to normal. |
| Typography · UI-006, UI-014 | Read the actual words, figures and units. Compare size, weight, line height and wrap points by role. Equal sizes can work when alignment or voice separates roles. | Try changing one role or the available measure. Check the longest translation and a narrow wrap with the [readability rules](../standard/VISUAL_DESIGN.md). Preserve deliberate changes of voice. |
| Spacing and density · UI-002, UI-010 | Compare space inside a group with space to its nearest neighbor. Count complete useful comparisons, including any labels and units they need. A large gap may mark a real change of subject. | Move the specific internal or external gap one step on the existing scale. Test a wrapped label and focus outline. Reject a denser view that separates a value from its owner. |
| Color · UI-008, UI-013 | Map the most conspicuous fills and text to brand, action, selection and status. Check what survives without hue. A repeated accent may connect related information. | Try a neutral variant on routine decoration. Keep meaningful text, selection and focus cues. Check actual rendered pairs in affected states with the [accessibility rules](../standard/ACCESSIBILITY.md). |
| Repetition · UI-009, UI-012 | Compare the first, middle, exceptional and final instance. Which marks change with the data? Which unchanged marks provide alignment, recognition or an affordance? | Hide one repeated layer in a temporary view. If ownership or a useful scan path disappears, restore it. Otherwise simplify the shared component locally and verify its other variants when edits are authorized. |
| Composition · UI-003, UI-014 | Trace shared edges, mass and negative space across the whole view. Where do the subject, explanation and action separate or invite backtracking? Check incomplete groups and changes of column count. | Try a different allocation of space around the protected relationship. Compare optical edges as well as boxes. Check reading order, keyboard order and the next section on both sides of reflow. |

Look for one cause behind multiple symptoms. For example, a narrow parent track can force a heading to wrap, displace a caption and break a comparison. Test the track before proposing three typography fixes. Check a comparable shipped pattern and name the component or token only when verified.

Keep the wider review in scope. Compare token and component reuse across similar screens (UI-004, UI-005, TOK-003, ENG-002, ENG-007). Review loading, empty, failure, recovery and focus states where relevant (A11Y-005, A11Y-013). Check adaptation under zoom and reflow (A11Y-007, A11Y-009, RWD-003). Profile suspected runtime costs before attributing them to repeated content or effects (PERF-004, PERF-005, PERF-007).

## Optional local measurements

With a CLI that lists `critique` in its help, use a trusted project-relative HTML file or loopback test route, Node.js, Playwright and Chromium. Run from the repository root for this example.

```sh
wdes-native critique --page examples/departures.html --intent scan \
  --lead '#change' --support '#time' --repeat '.platform' \
  --viewports 390x844,1280x800 --out ../departures-review.html
```

Choose `scan`, `read` or `choose` from the task. Pick two unique, separate elements in the same decision. Optionally select a comparable set with `--repeat`. Use synthetic data and a settled local fixture. The shared [review browser](CONSISTENCY.md) limits requests, waits for fonts and samples the initial state. Check blocked requests and dynamic content before interpreting results. For older CLIs, remote pages or screenshots, use the same lenses with available evidence. Never require a CLI to critique a design.

- **Measurements** in JSON stdout and a new offline HTML file describe viewport-relative border boxes in CSS pixels, computed text and background styles, DOM order, axis gaps and edge shifts (support minus lead). A zero gap includes touching or overlapping projections. Boxes do not measure glyph edges, clipping, occlusion or contrast. Use [first-screen checks](EXPERIENCE.md) for exposure and [Journey](JOURNEY.md) for actual actions.
- **Repeated elements** report total matches and measured boxes among the first 120 matches in DOM order. The viewport count uses box containment. A shared edge means all sampled boxes have the same left or right coordinate at the reported precision. Verify actual glyph alignment visually. Vertical gaps cover consecutive measured boxes stacked top to bottom with overlapping horizontal spans. Color matches compare computed background color to the lead's text color. Transparent layers, imagery and inherited styling can change the appearance.
- **Design trials** are conditional suggestions. Missing, hidden, ambiguous or nested anchors leave the pair unresolved. Exit 0 means a report was produced, including partial observations. Configuration or browser failure returns 2. No score, audit finding or gate result follows from a trial.

### Compare a product example

For a local same-role example add `--peer '<unique CSS selector>'`. For a second local fixture add `--baseline original.html` and optionally `--peer` if the example uses a different selector there. The lead is the proposed element. The support still describes the task on the proposed page. Choose roles yourself using the full view. With neither option the CLI only samples the initial composition.

The optional comparison opens isolated pages at each width and moves a mouse without clicking. It reports computed base differences and hover changes on the chosen nodes, including opacity, transforms and independent translate, scale and rotate values on the control and its generated layers. Inspect descendants separately when they set their own type or colors. Hidden, overlapping DOM scopes on one page, ambiguous targets and mismatched detected selection or disabled states do not produce a product comparison trial. Verify custom states yourself. A missing hover sample means unavailable.

A shared edge checks borders on the immediately adjacent DOM siblings at touching box edges. Thin bordered pseudo-elements are possible lines. Verify their purpose visually, including rules drawn by other means. Sampling uses reduced motion and suppresses CSS transitions and animations. It cannot see the path between states, infer intent or establish a touch result from viewport width. Use [Consistency](CONSISTENCY.md) for broader cross-page focus and state checks. Always check the interaction in context before accepting a trial.

## Report a decision

Lead with the highest-impact design recommendation and what should survive it. Separate the following in the user's language. Group recurring examples under their shared cause.

1. **Evidence.** Identify the view, state, viewport and exact elements. Separate what was measured from what you saw. Give sample limits. Keep existing audit findings, flow results and untested cases intact.
2. **Interpretation.** Explain the likely misreading or lost character, who would care and when the current treatment helps. Label uncertainty. Avoid claims about observed user behavior without a user test.
3. **Trial and decision.** Specify the element, existing role or layout constraint to change, direction of change and tradeoff. Give a concrete comparison that could reject the proposal. Distinguish proposed from actually tested changes. If the original wins, say why.

### The same signal can lead to opposite decisions

**Departures.** In the example, compare the changed platform with routine platform markers. If the repeated fills pull attention away from the change, try the neutral surface on routine markers. Keep the platform column, the explicit change label and the time. Check whether a traveler can still compare ordinary platforms and find the changed one after a long destination wraps. A matching color count alone cannot establish distraction.

**Exhibition catalogue.** A recurring colored square beside a work and its caption can connect the pair across a wide spread. If removing it makes a caption seem to belong to the next work, keep the motif. At the width where the works stack, bring each caption closer to its own image before changing the palette. Compare the final unpaired work and a two-line credit.
