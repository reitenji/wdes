# Visual critique and anti-pattern review

Use alongside the rule catalog; these checks are review prompts, not additional normative rules. Preserve the project's approved aesthetic and density. A gradient, card, pill or animation is not automatically a defect.

| Lens | Inspect | Relevant rule IDs |
|---|---|---|
| Intent | Is the page's purpose and highest-priority action evident? Does the design serve actual tasks? | UI-001, UI-007, GOV-007 |
| Structure | Check consistent alignment, meaningful grouping, section rhythm, logical reading order and hierarchy. | UI-002, UI-003, UI-006 |
| Surface economy | Check excessive nested containers, unnecessary borders/shadows, repeated rounded cards, decorative badges/icons and ornamental gradients. Ask what each layer communicates. | UI-009, UI-010, UI-012 |
| System consistency | Compare token use, control sizes, semantics, component APIs and known patterns across comparable pages. | UI-004, UI-005, TOK-003, ENG-002, ENG-007 |
| Content | Use realistic data, long labels, localization and meaningful empty states; avoid filler that obscures priorities. | UI-014, ENG-008 |
| Interaction | Evaluate loading and failures, clear actions, reversible actions where appropriate, focus and state feedback. | ENG-008, A11Y-005, A11Y-013 |
| Adaptation | Inspect changes in composition and navigation at content-driven widths; verify text zoom, wrapping, scroll and target sizes. | A11Y-007, A11Y-009, RWD-003 |
| Runtime | Check whether animation, repeated content, hidden mounts or expensive effects harm responsiveness; profile before asserting a cause. | PERF-004, PERF-005, PERF-007 |

Critique output: scope and evidence source, strengths to preserve, prioritized findings (ID, observed symptom, impact, specific change), and unverified items. Never infer actual spacing, contrast or performance values from an unseen page. Don't use an arbitrary numeric design score as a release gate. Prefer a cohesive design direction over mechanically applying fashionable components.

## Turn an observation into a design decision

For an existing product, inspect one screen that already solves a similar task. Record the exact component, layout and token to reuse. Identify one difference in the user's task or content that warrants a change. On a UI-only assignment, list the keyboard action, submit handler, routing transition or data contract that must survive the edit; verify the most important one on the running screen.

For greenfield work, identify the primary user, their first meaningful action, the information needed before acting, and the cost of a mistake. Propose a hierarchy and one visual direction tied to those facts. Validate the densest state and the smallest supported viewport before expanding into additional components. For each qualitative criticism, cite a visible symptom, the task it affects and the smallest change that would improve it.

## Interaction review by task

Pick a frequent action and repeat it with a pointer, with the keyboard and with reduced motion enabled. Use the smallest supported layout and a representative desktop layout. Record the starting state, action and visible or announced result. Cite the catalog rule behind each finding. Treat the techniques below as choices a designer can try. Their absence alone cannot establish a defect.

### Feedback and motion

| Situation | Design option | What to verify |
|---|---|---|
| Confirming a change | Pair a brief pulse with a persistent change of state, such as a checked row. | Delay and fail a save. Confirm the UI distinguishes pending, saved and failed states with motion switched off. Check that assistive technology can identify the result. UX-004, A11Y-013, A11Y-017. |
| Opening an item | Expand the selected item in place or visually connect it to its detail view. | Open a filtered result and return. Check that the selected item, filter and list position remain identifiable. UX-010. |
| Changing an icon | Crossfade the two symbols when that clarifies a state change. Blur is optional. | Check the final accessible name or toggle state with the transition removed. Profile expensive effects on representative hardware. UX-015, PERF-007. |
| Reaching a scroll boundary | Use the platform's edge feedback where it helps communicate the limit. | At both ends, try touch, wheel and keyboard navigation as applicable. Verify the user can leave the region and reach adjacent content. A11Y-005, A11Y-015. |
| Revealing details | A mask can show where newly disclosed content came from. | Expand and collapse at text zoom and with reduced motion. Check that expanded labels are readable and that collapsed controls leave the tab order. UX-011, A11Y-005, A11Y-017. |
| Opening a modal | Dim the background to draw attention to the active task. | Check initial focus inside the dialog, Tab and Shift+Tab containment, Escape to dismiss and a logical focus destination on return. A11Y-014. |

[Original design examples](https://www.instagram.com/reel/DgOXXIOtR2O/) · [Material motion patterns](https://m2.material.io/design/motion/the-motion-system.html) · [WAI dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) · [WCAG status messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) · [Interaction-triggered animation, WCAG AAA](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

### Choosing, acting and waiting

| Principle | Task to try | Evidence to collect |
|---|---|---|
| Fitts’s law | Activate a frequent row action next to a second control. | Inspect the clickable area, its distance from the preceding action and the gap to its neighbor. A compact icon can have a larger hit area. Apply the 24 × 24 CSS px criterion and its exceptions through A11Y-007. |
| Hick–Hyman law | Find an item in a dense list, then compare two candidates. | Try meaningful groups or filters. Count extra steps introduced by hiding information needed for comparison. UX-011, UX-018. |
| Doherty threshold | Trigger a slow operation and then one that fails. | Measure time to useful acknowledgement and time to completion separately. Use the historical 400 ms figure as context. For field responsiveness use PERF-001 and for project budgets use PERF-008. |
| Recognition over recall | Compare two choices with different requirements. | Can the user see the values and units together, or must they remember a value from another screen? UX-010, UX-014. |
| Gestalt grouping | Change one value in a dense list of editable rows. | Check that spacing and alignment connect its label, value and action at both widths. Identify any control that appears to belong to a neighboring row. UI-002, UI-010. |
| Jakob’s law | Open a familiar-looking tab or disclosure with a keyboard. | Compare its label, navigation and keyboard behavior to the established component. UX-003, UX-015. |
| User control and undo | Reverse an accidental edit, then try a high-impact action. | Check the recovered value for routine edits and the preview or safeguard before a costly change. UX-007, UX-008, UX-017. |

[Fitts](https://lawsofux.com/fittss-law/) · [WCAG target size and exceptions](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) · [Hick–Hyman](https://lawsofux.com/hicks-law/) · [Doherty](https://lawsofux.com/doherty-threshold/) · [Web interaction latency](https://web.dev/articles/inp) · [Recognition and recall](https://www.nngroup.com/articles/recognition-and-recall/) · [Visual grouping](https://www.nngroup.com/articles/principles-visual-design/) · [Familiar conventions](https://lawsofux.com/jakobs-law/) · [User control](https://www.nngroup.com/articles/ten-usability-heuristics/)
