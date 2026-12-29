---
name: wdes
license: MIT
description: >-
  Design, build, redesign, critique and test web interfaces. Use for requests about web UI, UX, responsive layout, typography, interaction design, accessibility, design systems, or trying visual alternatives on a real page. Supports offline previews and live collaboration with the current assistant. Skip unrelated backend work.
---

# WDES — Web Design Engineering Standard

Use the user’s language. Keep the product’s language, units and conventions. Default to English when unspecified. Plugin 4.3.2 uses core standard 1.0.0. Paths below start at this skill’s directory, including when installed outside the project.

## Choose a command

For a clear request, act on the requested page or component. Infer a mode from ordinary language. Never make someone learn the command list before receiving a design.

| What the user wants | First useful result |
|---|---|
| “Help”, “what can you do?” or bare `$wdes` | Suggest one task based on the project and one way to try WDES. Offer `$wdes preview demo`. Wait before editing or launching tools. |
| “Show me a real example”, “gerçek bir örnek göster” | Start with [a real task and source material](references/workflows/PREVIEW.md#work-from-real-material). For an open-ended request, try the [ferry timetable](assets/studies/vapur.html) or [print collection](assets/studies/hokusai.html). These load public images from their sources. |
| “Show me options”, “önce bir örnek göster” | Use [Preview](references/workflows/PREVIEW.md) to make a local HTML comparison from their brief. Reserve [the fictional offline examples](assets/preview.html) for `preview demo`. |
| “Work with me on this page” | Use [Live](references/workflows/LIVE.md). Connect this assistant, inspect the whole page, then work on the requested selection. |
| “Design this page”, “redo the details”, “sadece bu bölümü tasarla” | Infer the target from the request or selection. Design for the real task and inspect the result in context. |
| “Why does this feel off?” | [Critique the actual view](references/workflows/CRITIQUE.md). Show what competes for attention, its effect and one concrete trial. Leave source unchanged. |
| “Test this”, “check accessibility” | Exercise the relevant task and report evidence, impact and untested states. See [audit and verification](#run-an-audit-or-verify-a-ui-only-change). |

For any design request, [match the exploration to the decision](references/workflows/DIRECTION.md#choose-the-scope). Use the brief, existing choices and real product material. Ask only when missing information would materially change the result. The assistant owns the design. Studio supplies references.

Give the decisive content the strongest position. For an open direction, test the choice against the [sector examples](references/workflows/STUDIO.md#test-the-decision). If replacing the name and headline would fit a different product just as well, revisit the structure.

For interactive work, [trace a real choice](references/workflows/CRAFT.md#follow-a-choice-through-the-page). Inspect the state where someone makes the decision, including any opened content. When a person prefers another design, [test what helped](references/workflows/FEEDBACK.md#turn-a-preference-into-a-trial) before adopting a style.

In an existing product, [check fit](references/workflows/CRITIQUE.md#check-product-fit) before proposing a treatment and after rendering. Locate the actual baseline, a same-role product example and its existing variants. Inspect the result with its neighbors. Preserve what works. A reference or a request for options alone leaves source files untouched.

Use the smallest relevant guide. A focus can stand alone or qualify any mode. For example, “make the article easier to read” routes to `typeset`, while “make the error message easier to understand” routes to `clarify`.

| Focus | Use for |
|---|---|
| [`reference`](references/commands/reference.md) | Research a style, screen or flow and adapt the useful detail to the project |
| [`typeset`](references/commands/typeset.md) | Typography, reading order and line wrapping |
| [`layout`](references/commands/layout.md) | Spacing, alignment and visual hierarchy |
| [`colorize`](references/commands/colorize.md) | Palette roles, contrast and states |
| [`clarify`](references/commands/clarify.md) | Interface copy, labels and recovery messages |
| [`adapt`](references/commands/adapt.md) | Responsive layouts, touch and zoom |
| [`animate`](references/commands/animate.md) | Motion, feedback and reduced motion |
| [`harden`](references/commands/harden.md) | Empty, error, loading and localized states |
| [`optimize`](references/commands/optimize.md) | Rendering and interaction performance |
| [`polish`](references/commands/polish.md) | A final visual and interaction review |
| [`simplify`](references/commands/simplify.md) | Remove friction and unnecessary complexity |
| [`bolder`](references/commands/bolder.md) | Give a generic design a distinct identity |
| [`quieter`](references/commands/quieter.md) | Reduce competing accents and restore focus |
| [`onboard`](references/commands/onboard.md) | Guide a first-time user to a meaningful outcome |
| [`extract`](references/commands/extract.md) | Turn recurring patterns into components and tokens |
| [`delight`](references/commands/delight.md) | Add character to a meaningful interaction |

The optional CLI prints guides with `wdes-native guide`. The assistant performs the design work. Use the packaged references directly when tools are unavailable.

## Start every task

1. Check scope, repository instructions and any project profile at `.wdes/PROJECT_PROFILE.md`, `docs/design/PROJECT_PROFILE.md` or the documented path. Inspect existing tokens, components, states and data contracts. Separate observations from assumptions.
2. Read [the standard](references/standard/STANDARD.md) and [mode boundaries](references/workflows/MODES.md). Load only applicable rule categories below and the [quality gates](references/standard/QUALITY_GATES.md) when verifying. Look up actual IDs with `wdes-native rules show A11Y-007` or the Markdown tables.
3. Implement clear build or fix requests within scope. Keep critique, preview, audit and verification read-only in the project unless implementation is requested. Respect local decisions and external requirements. Surface conflicts and justify exceptions.

## Mode routing

| Mode | Goal |
|---|---|
| `init` | Read the project and propose a profile; persist it only if asked. |
| `plan` | Define task hierarchy, design direction, reusable patterns and a scoped implementation plan. |
| `preview` | [Compare proposed layouts offline](references/workflows/PREVIEW.md) before changing the project. |
| `studio` | [Explore the reference library](references/workflows/STUDIO.md). Compare example systems and export CSS, JSON or design notes. |
| `build` | Implement authorized UI with existing conventions and quality gates. |
| `critique` | [Review hierarchy, type, density, color, repetition and composition](references/workflows/CRITIQUE.md) against the actual task. Read-only by default. |
| `live` | [Open Live and connect this assistant](references/workflows/LIVE.md#connect-the-current-assistant). For `live connect <code>`, join that existing session with `live-poll` and keep responding to selections. Never launch a second page to reconnect. |
| `refine` | [Try and combine designs](references/workflows/REFINE.md), compare screenshots blind, verify and optionally apply or undo. |
| `identity` | [Rank directions](references/workflows/REFINE.md) using the audience, sector and project preferences. |
| `preferences` | [Read or explicitly save project choices](references/workflows/MEMORY.md). |
| `motion` | [Generate motion CSS](references/workflows/REFINE.md#motion) for feedback, loading and reduced motion. |
| `journey` | [Simulate a user task](references/workflows/JOURNEY.md) on a disposable local fixture and verify the result. |
| `consistency` | [Compare components across pages](references/workflows/CONSISTENCY.md), including focus and hover states. |
| `visual` | [Compare a Figma frame, PNG or local page](references/workflows/VISUAL.md) with a rendered screen. |
| `generate` | [Redesign a selection](references/workflows/LIVE.md#generate-for-a-selection) with `--focus design`. For a new structure use an isolated concept. Use `--selector body` for whole-page work. |
| `compare` | [Compare local variants](references/workflows/COMPARE.md) at identical widths. For a blind review use two to four pages and `--blind`. |
| `feedback` | [Review blind preferences](references/workflows/FEEDBACK.md), keep later judgments separate and test a design hypothesis. |
| `audit` | Evidence-backed WDES rule findings and gate statuses; no edits by default. |
| `fix` | Correct authorized findings in priority order with minimal changes. |
| `verify` | Review diff, test affected states and report gate outcomes and limitations. |
| `rule` | Retrieve actual rules, levels, verification and sources; no repo mutation. |

## Run an audit or verify a UI-only change

1. Identify the actual interaction to preserve (for example, submitting the existing settings form with Enter). Inspect a comparable production screen and confirm its component API and data contract. Use `wdes-native inventory <project>`. Check `wdes-native --version` for the matching 4.x CLI. If it is unavailable, the packaged source can be built with `cargo install --locked --path <skill-dir>/native` when installation is authorized. Read the relevant files.
2. Look for a project-approved `.wdes/policy.json`. Read the scope, files, routes, commands, and exclusions before running it. When no project policy exists, describe the smallest useful checks and use an ephemeral policy outside the product tree if the scope is clear. Keep product-owned policy decisions explicit.
3. Run `wdes-native audit --project <project> --policy <policy.json> --out <new-evidence-dir>`. Use an output directory outside the checkout. Add `--run-commands` only for reviewed project commands within the requested task. Use local test fixtures or an authorized test server for interactive checks.
4. Report the decision, one row per applicable gate, the impact of each confirmed defect, and missing evidence. Include the evidence location. Use `--baseline <previous-bundle>` for like-for-like comparisons. Read `references/workflows/ENGINE.md` for policy examples, command status, adapters and evidence. Handle rule lookup and design critique directly; a full engine run is optional for these modes.

For initial-viewport measurements, site-level workflow coverage and locale-specific numeric inputs, read [Experience checks](references/workflows/EXPERIENCE.md). Choose important elements and expected outcomes for the product. Include untested route/viewport pairs in your report.

## Reference routing

- Visual hierarchy, typography, composition, spacing, design tokens: `references/standard/VISUAL_DESIGN.md`.
- Flows, forms, navigation, interaction states: `references/standard/UX_PATTERNS.md`.
- Semantics, contrast, focus, keyboard, assistive technology: `references/standard/ACCESSIBILITY.md`.
- Viewports, reflow, grids, overflow: `references/standard/RESPONSIVE.md`.
- Reuse, contracts, imports, architectural discipline: `references/standard/ENGINEERING.md`.
- Runtime and Core Web Vitals: `references/standard/PERFORMANCE.md`.
- Profile template: `references/standard/PROJECT_PROFILE.md`.
- Evidence and severity: `references/standard/QUALITY_GATES.md`.
- Source interpretation: `references/standard/SOURCES.md`.
- To investigate hard-to-hit controls, confusing choices, compatibility risks or a suspected performance bottleneck, choose a relevant example from [Review principles and verification examples](references/workflows/REVIEW_PRINCIPLES.md).

## Output discipline

For implementation, verify the actual change. For review, give evidence, impact and a concrete remedy. Use catalog IDs only. Report `PASS`, `FAIL`, `NOT RUN` or `NOT APPLICABLE` for applicable gates. Separate confirmed defects from suspicions and new issues from existing ones. State tool and coverage limits. Static checks cannot establish render quality, field performance or accessibility conformance. Preserve snapshots, dependencies, global settings and data outside scope.

For legacy narrative reports, use `assets/audit-example.json` as a shape and validate with `wdes-native rules validate-report-shape <report.json>`. This validates report structure and known IDs, not the evidence itself. For optional persistent guidance, merge `assets/AGENTS.snippet.md` into the applicable repository instructions when requested; do not overwrite an existing AGENTS.md.
