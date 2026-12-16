---
name: wdes
description: >-
  Design, build, redesign and test web UI and UX. Use WDES for landing pages, dashboards, stores, forms, product flows, responsive typography, design systems, accessibility and browser-based feedback. Turn a product brief into design tokens, make a generic interface distinctive, adapt a visual reference to an existing product, critique a page or verify a change on real screens. Supports live previews, reversible HTML edits and blind comparisons. Respond in the user's language.
---

# WDES — Web Design Engineering Standard

Plugin 4.3.2 uses core standard 1.0.0. Paths below are relative to this skill directory. Use the packaged references even when the target repository has no WDES files. Do not copy the entire rule catalog into a product repo by default.

Respond in the user’s language and preserve the target product’s locale. Use English when the locale is unspecified. For Turkish Studio exports, the built-in Live demo and visual comparison reports, pass `--lang tr`. The demo language option does not translate a user’s own page.

## Choose a command

Start from the visitor's task. For a new product, a design system or a page that feels generic, use [Studio](references/workflows/STUDIO.md) to choose a product-specific direction and define a concrete interaction to check. For a narrow fix, use the matching focus below. Read only relevant references. Use the guidance directly if the native CLI is unavailable. Do not claim tool-based verification without running it.

For a new composition, decide what the visitor needs to compare, inspect or understand first. Give that material the strongest position. Apply the [sector checks](references/workflows/STUDIO.md#test-the-decision) to the actual output. If swapping the logo and headline would make the layout serve a different task equally well, revisit the content structure before polishing it.

For bare `$wdes` or `$wdes help`, group the menu by task in the user's language. Lead with one or two relevant next steps based on known context. Include `$wdes live demo` for an interactive introduction. Wait for a task before running tools or editing. For a clear request, start directly with its target, mode and focus.

For any visual change to an existing product, including “try it”, “the hover feels wrong” or “genel tasarıma uymuyor”, [check product fit](references/workflows/CRITIQUE.md#check-product-fit) **before proposing a treatment and again before presenting it**. Locate the user's actual baseline, inspect a same-role product example and try its existing variant first. Review the change with its neighbors in the full view. Revise or drop an unsupported exception yourself within scope.

When adapting a supplied example or seeking design inspiration, use [reference](references/commands/reference.md) alongside the requested mode. For existing work, locate the actual screen or agreed preview first. Choose a compatible reference for the unresolved detail and keep the rest of the design intact. A reference alone does not authorize edits.

For a visual review, including “looks cluttered”, “feels flat” or “görsel olarak değerlendir”, use [Visual critique](references/workflows/CRITIQUE.md). Read the rendered composition before inspecting metrics. Separate the observed relationship, your interpretation and a reversible design trial. Use this pass alongside an audit when visual judgment is in scope. Keep the original measurements, flow outcomes and gate decisions separate.

For a new UI, a redesign or a visual improvement, read [Design judgment](references/workflows/CRAFT.md) before editing. For page-level polish, typography, identity or composition, run [Art direction](references/workflows/DIRECTION.md) through its final visual check. Start with the reading test. Render competing compositions, compare their actual line endings and grouping, and implement the stronger solution autonomously when edits are authorized. Keep targeted fixes small. In review or preview mode describe the recommendation without editing the project.

Read only the linked guides that match the user's intent. A command can stand alone, qualify a mode, or be inferred from a plain-language request. For example, “make the article easier to read” routes to `typeset`, while “make the error message easier to understand” routes to `clarify`. Keep the user's requested scope and language.

| Focus | Use for |
|---|---|
| [`reference`](references/commands/reference.md) | Adapt a screenshot, video, design system or component to local roles |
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

Examples include `$wdes typeset ArticleHeader`, `$wdes critique layout checkout` and `$wdes live typeset http://localhost:5173`. A focused implementation request authorizes edits in that scope. A review, comparison or preview leaves source files unchanged unless the user also requests implementation. In live mode follow [the browser session workflow](references/workflows/LIVE.md) and use the focus guide when proposing alternatives. For a menu in the terminal run `wdes-native guide`. The CLI displays guidance, while the agent performs the design work.

## Start every task

1. Read applicable repository instructions, user scope, approved design references and existing project design profile (if present). If the profile location is unknown, look for `.wdes/PROJECT_PROFILE.md`, `docs/design/PROJECT_PROFILE.md` or the path documented by the project.
2. Inspect existing relevant UI, tokens, themes, primitives, imports/exports, layouts, routes, state/data contracts and comparable modules. Record what's observed vs inferred. For a new product, define its audience, task hierarchy, density, aesthetic direction and minimum design decisions. Don't invent approvals.
3. Read `references/standard/STANDARD.md` and `references/workflows/MODES.md`. Load only the rule categories relevant to the task (mapping below) plus `references/standard/QUALITY_GATES.md` when verifying or reporting findings. The rule tables are authoritative for IDs and normative levels. For targeted lookup, run `wdes-native rules show A11Y-007` with the ID you need, or inspect the Markdown tables directly.
4. Choose the requested mode. If no mode is specified, infer it from the task. Explicit build/fix requests authorize scoped implementation; critique/audit/verify are read-only by default. Do not reinterpret an audit as permission to redesign. Do not require extra confirmation for a clear scoped implementation.
5. Respect repository-local decisions and applicable external requirements. Escalate conflicts; do not silently replace existing design architecture or scope. Apply relevant mandatory rules; justify exceptions to recommendations. Never label an untested gate PASS.

## Mode routing

| Mode | Goal |
|---|---|
| `init` | Read the project and propose a profile; persist it only if asked. |
| `plan` | Define task hierarchy, design direction, reusable patterns and a scoped implementation plan. |
| `studio` | [Build a design system](references/workflows/STUDIO.md) from a brief. Compare directions, test the preview and export CSS, JSON or design notes. |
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
| `generate` | Redesign the actual page or selection in [Live](references/workflows/LIVE.md#generate-for-a-selection) with `--focus design`. Inspect the full page with `live-poll --view` for visual work. Use `--selector body` for whole-page redesigns. Preview a considered direction and refine it from feedback. |
| `compare` | [Compare local variants](references/workflows/COMPARE.md) at identical widths. For a blind review use two pages and `--blind`. |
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

Keep work focused. In implementation tasks make the changes, then verify; do not merely return advice. In read-only modes provide evidence, impact and actionable recommendations. Use IDs from the actual catalog, never invent new ones. Use `PASS`, `FAIL`, `NOT RUN` or `NOT APPLICABLE` for gates; distinguish confirmed from suspected findings and existing from new/unknown origin. Report the actual tools used, limitations, and scope. Browser/screenshot review is valuable but optional when unavailable. Never infer accessibility conformance, performance field data, or actual render quality from static code alone. Do not claim an audit is an automated certification. No unnecessary installs, changes to snapshots, global config, dependencies, data or behavior.

For legacy narrative reports, use `assets/audit-example.json` as a shape and validate with `wdes-native rules validate-report-shape <report.json>`. This validates report structure and known IDs, not the evidence itself. For optional persistent guidance, merge `assets/AGENTS.snippet.md` into the applicable repository instructions when requested; do not overwrite an existing AGENTS.md.
