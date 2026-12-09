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
