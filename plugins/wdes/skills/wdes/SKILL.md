---
name: wdes
description: >-
  Web Design Engineering Standard for frontend and web UI/UX tasks. Use when asked to design, build, redesign, polish, critique, audit, fix or verify a website, dashboard, component, design system, accessibility, responsive layout or UI-only change. Also handles WDES init, plan, build, critique, audit, fix, verify and rule lookup. Preserve project architecture and existing behavior; report evidence rather than invented compliance.
---

# WDES — Web Design Engineering Standard

Plugin 2.2.0; core standard 1.0.0. Paths below are relative to this skill directory, not the target repository. Use the packaged references even when the target repository has no WDES files. Do not copy the entire rule catalog into a product repo by default.

## Start every task

1. Read applicable repository instructions, user scope, approved design references and existing project design profile (if present). If the profile location is unknown, look for `.wdes/PROJECT_PROFILE.md`, `docs/design/PROJECT_PROFILE.md` or the path documented by the project.
2. Inspect existing relevant UI, tokens, themes, primitives, imports/exports, layouts, routes, state/data contracts and comparable modules. Record what's observed vs inferred. For a new product, define its audience, task hierarchy, density, aesthetic direction and minimum design decisions. Don't invent approvals.
3. Read `references/standard/STANDARD.md` and `references/workflows/MODES.md`. Load only the rule categories relevant to the task (mapping below) plus `references/standard/QUALITY_GATES.md` when verifying or reporting findings. The rule tables are authoritative for IDs and normative levels. For targeted lookup, prefer `wdes-native rules show A11Y-007` when installed locally (substitute the ID you need). Use `python3 <skill-dir>/scripts/rules.py show A11Y-007` as a fallback, or inspect the Markdown tables directly.
4. Choose the requested mode. If no mode is specified, infer it from the task. Explicit build/fix requests authorize scoped implementation; critique/audit/verify are read-only by default. Do not reinterpret an audit as permission to redesign. Do not require extra confirmation for a clear scoped implementation.
5. Respect repository-local decisions and applicable external requirements. Escalate conflicts; do not silently replace existing design architecture or scope. Apply relevant mandatory rules; justify exceptions to recommendations. Never label an untested gate PASS.

## Mode routing

| Mode | Goal |
|---|---|
| `init` | Read the project and propose a profile; persist it only if asked. |
| `plan` | Define task hierarchy, design direction, reusable patterns and a scoped implementation plan. |
| `build` | Implement authorized UI with existing conventions and quality gates. |
| `critique` | Evaluate rendered visual/interaction design, including generic or repetitive AI-generated patterns; no edits by default. |
| `audit` | Evidence-backed WDES rule findings and gate statuses; no edits by default. |
| `fix` | Correct authorized findings in priority order with minimal changes. |
| `verify` | Review diff, test affected states and report gate outcomes and limitations. |
| `rule` | Retrieve actual rules, levels, verification and sources; no repo mutation. |

## Run an audit or verify a UI-only change

1. Identify the actual interaction to preserve (for example, submitting the existing settings form with Enter). Inspect a comparable production screen and confirm its component API and data contract. Use `wdes-native inventory <project>` when installed locally, or `python3 <skill-dir>/scripts/wdes.py inventory <project>` as a fallback. Read the relevant files.
2. Look for a project-approved `.wdes/policy.json`. Read the scope, files, routes, commands, and exclusions before running it. When no project policy exists, describe the smallest useful checks and use an ephemeral policy outside the product tree if the scope is clear. Keep product-owned policy decisions explicit.
3. Run `python3 <skill-dir>/scripts/wdes.py audit --project <project> --policy <policy.json> --out <new-evidence-dir>`. Use an output directory outside the checkout. Add `--run-commands` only for reviewed project commands within the requested task. Use local test fixtures or an authorized test server for interactive checks.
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
- Specific visual review techniques: `references/workflows/CRITIQUE.md`.
- To investigate hard-to-hit controls, confusing choices, compatibility risks or a suspected performance bottleneck, choose a relevant example from [Review principles and verification examples](references/workflows/REVIEW_PRINCIPLES.md).

## Output discipline

Keep work focused. In implementation tasks make the changes, then verify; do not merely return advice. In read-only modes provide evidence, impact and actionable recommendations. Use IDs from the actual catalog, never invent new ones. Use `PASS`, `FAIL`, `NOT RUN` or `NOT APPLICABLE` for gates; distinguish confirmed from suspected findings and existing from new/unknown origin. Report the actual tools used, limitations, and scope. Browser/screenshot review is valuable but optional when unavailable. Never infer accessibility conformance, performance field data, or actual render quality from static code alone. Do not claim an audit is an automated certification. No unnecessary installs, changes to snapshots, global config, dependencies, data or behavior.

For legacy narrative reports, use `assets/audit-example.json` as a shape and validate with `python3 <skill-dir>/scripts/rules.py validate-report-shape <report.json>`. This validates report structure and known IDs, not the evidence itself. For optional persistent guidance, merge `assets/AGENTS.snippet.md` into the applicable repository instructions when requested; do not overwrite an existing AGENTS.md.
