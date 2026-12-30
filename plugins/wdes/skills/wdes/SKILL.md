---
name: wdes
license: MIT
description: >-
  Apply the Web Design Engineering Standard when reviewing or fixing web UI, UX, accessibility, responsive behavior, component consistency, performance or frontend regressions. Use for standards guidance, acceptance criteria, code review and evidence-based verification. Leave visual direction and new designs to the user or their chosen design tool.
---

# WDES — Web Design Engineering Standard

WDES 1.0.1 bundles core standard 1.0.0. Answer in the user's language. Keep project terminology and conventions. All paths below start here.

Read each selected rule’s verification step and paired examples in context. Follow its [method](references/standard/QUALITY_GATES.md#how-to-read-a-rule). Report the exact automatic assertion or observed behavior. Keep missing human decisions open and never extrapolate from a passing example to the entire rule.

## Choose the task

Start from what someone needs to do and what would count as success. Infer the [mode](references/workflows/MODES.md) from ordinary language. For an unspecified request, explain the standard briefly and ask which task or change to check. A missing browser, CLI or policy need not prevent a useful scoped review.

- **Set up or plan.** [Discover the project](references/workflows/BOOTSTRAP.md). Identify comparable components and the smallest relevant acceptance checks. Propose a [project profile](references/standard/PROJECT_PROFILE.md) if useful. Save only when requested.
- **Explain a rule.** Find the exact ID, level, basis, scope and verification in the catalog. Give a project-specific example. Never invent IDs.
- **Audit.** [Inspect the existing UI or diff](references/workflows/AUDIT.md) without editing it. Prioritize evidence of task failures and regressions. Separate pre-existing issues and unknown origin.
- **Fix.** For an authorized correction, reproduce the defect, use the owning component or shared primitive and verify the result. Preserve approved visuals, APIs, state, data, routes and permissions. Keep unrelated code intact.
- **Verify.** Recheck the affected behavior, compare with a matching baseline and report the [quality gates](references/standard/QUALITY_GATES.md) in scope. A missing check cannot pass.

For a feature being built with another tool, supply constraints and verify its output without choosing a theme or generating layouts. A specific project decision takes priority over a generic preference. Follow [precedence and rule levels](references/standard/STANDARD.md). Explain conflicts and justified exceptions. WDES requirements are project standards. Check the original [sources](references/standard/SOURCES.md) before claiming external compliance.

## Read only the relevant chapters

| Topic | Use when checking |
|---|---|
| [standard](references/standard/STANDARD.md) | Scope, rule strength, approved decisions and evidence |
| [ux_patterns](references/standard/UX_PATTERNS.md) | Navigation, form submission, recovery, destructive actions and empty states |
| [accessibility](references/standard/ACCESSIBILITY.md) | Semantics, keyboard, focus, contrast, zoom and assistive technology |
| [responsive](references/standard/RESPONSIVE.md) | Reflow, overflow, target sizes and input modes |
| [visual_design](references/standard/VISUAL_DESIGN.md) | Hierarchy, readability, spacing and existing design tokens |
| [engineering](references/standard/ENGINEERING.md) | Reuse, component contracts, dependencies and behavior |
| [performance](references/standard/PERFORMANCE.md) | Interaction cost, layout stability and performance budgets |
| [quality_gates](references/standard/QUALITY_GATES.md) | Severity, evidence and review status |

Use the Markdown directly or run `wdes-native guide <topic>` and `wdes-native rules show UX-005`. The assistant performs fixes. The CLI inspects and reports.

## Verify the user's actual task

Read applicable instructions, the affected code and any adopted profile such as `.wdes/PROJECT_PROFILE.md`. Identify the UI owner, supported environments and observable outcome. Use representative, non-sensitive data and approved local fixtures. Check only relevant states. For example, on a failed form save, check pending and repeated submission (UX-004), preservation of valid input and field associations (UX-005), then keyboard recovery (A11Y-005). Verify the retry produces one successful outcome.

Choose the smallest useful evidence:

- [Journey](references/workflows/JOURNEY.md) checks a task with actions and assertions. For natural tab order, use page-level keys without targeting or forcing focus first.
- [Consistency](references/workflows/CONSISTENCY.md) checks equivalent roles across pages. Check a deliberate variant before reporting drift.
- [Visual](references/workflows/VISUAL.md) measures screenshot differences against an approved baseline. A changed pixel alone cannot establish a defect. Use local images unless external access is authorized.
- [Critique](references/workflows/CRITIQUE.md) checks hierarchy against an actual task. [Usability examples](references/workflows/REVIEW_PRINCIPLES.md) help interpret observations. Treat hypotheses separately from violations.
- [Experience](references/workflows/EXPERIENCE.md) covers viewport exposure, declared route coverage and localized number entry.
- For repeatable audits, follow the [audit engine](references/workflows/ENGINE.md). Inspect the policy, commands and exclusions first. Run reviewed project commands only within authorization. Write evidence outside the project. Do not install dependencies, change policy or accept snapshots to get a passing result.

## Report

Lead with the impact and evidence. For each confirmed issue include the relevant file or screen, triggering steps, observed and expected behavior, applicable rule and severity, smallest remedy and a retest. Separate advice from blocking findings. If no defects were established, say what was actually checked.

Use PASS, FAIL, NOT RUN or NOT APPLICABLE with reasons for relevant gates. Keep CLI decisions separate from human approval. Report untested devices and states. Never infer complete accessibility or field performance from automated checks.
