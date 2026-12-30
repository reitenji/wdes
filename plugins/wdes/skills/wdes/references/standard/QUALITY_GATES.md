# Design verification and quality gates

## Review lifecycle

1. Discovery: read instructions, task acceptance criteria, project profile and affected rules; inspect comparable UI. Capture existing behavior and baseline defects where practical.
2. Implementation: keep changes scoped, preserve contracts, reuse approved patterns, and cover relevant states.
3. Verification: run existing checks, inspect rendered UI and user flows, test keyboard/zoom and review the diff. Record evidence and limitations.
4. Release: evaluate blocking issues and approved exceptions. Never claim a check passed without evidence.

## How to read a rule

Use **Verification** to decide what to inspect. **Meets** and **Misses** illustrate one decision under the stated conditions. A counterexample to optional guidance is not a mandatory failure.

| Method | Evidence to collect |
|---|---|
| Automatic | A configured WDES check can distinguish the illustrated case. Report the exact assertion, scope and measurement. Check the rest of the rule separately. |
| Agent-assisted | Inspect the code, task trace or rendered states against the criterion. Cite what changed and flag assumptions for review. |
| Human | Ask the accountable reviewer or use representative user evidence. An agent may collect evidence and identify gaps. Human acceptance remains open until recorded. |

For example, a named button can pass a name check while still performing the wrong action. A byte budget belongs to QG-06 and cannot cover accessibility. A gate PASS applies only to its declared checks. Use the [engine matrix](../workflows/ENGINE.md) before running a policy.

## Gate catalog

| Gate | Evidence | Suggested enforcement |
|---|---|---|
| QG-01 Repository correctness | Existing build, lint, type-check, unit/integration checks | Block new attributable failures in established checks. |
| QG-02 Design system | Token usage, component reuse, scope, existing contracts | Code review; optionally repo-specific static rules for objectively detectable violations. |
| QG-03 Interaction behavior | Task tests, state coverage, no behavior regression | Block confirmed critical workflow or contract regressions. |
| QG-04 Accessibility | Automated accessibility scan, keyboard, zoom, assistive technology as appropriate | Block new confirmed applicable mandatory failures; require scoped human evaluation for conformance. |
| QG-05 Responsive and visual | Approved screenshots, actual browser walkthrough, supported widths/themes, edge cases | Compare reviewed baselines; no auto-approval of screenshot updates. |
| QG-06 Performance | Repeatable lab baseline, budget and field data when available | Enforce approved, stable regression budgets; track field targets separately. |
| QG-07 Review completeness | Rule IDs, affected scope, results, exceptions, known limitations | Require evidence or explicit not-run/unknown status. |

## Tooling choices (not installed)

Reuse existing tools first. Where appropriate: Playwright for flow and screenshot tests; axe-core or equivalent for automated accessibility findings; browser DevTools, Lighthouse and existing RUM for performance; existing Storybook or component preview for state coverage; ESLint/Stylelint or repository-specific token validation for objectively testable conventions. Confirm compatible versions and CI constraints before adopting anything. Do not implement brittle regex rules that reject justified calculated values, dynamic data colors, third-party styles or legitimate CSS fallbacks.

For an existing repo, run new checks in reporting mode first; establish a reviewed baseline and fix/triage findings before adding targeted blocking checks. Do not blindly require a perfect aggregate Lighthouse score. Manual review is necessary for hierarchy, visual coherence, meaningful alternatives, task usability and many accessibility criteria.

## Finding severity (separate from requirement level)

| Severity | Definition |
|---|---|
| Critical | Prevents an essential task, risks data loss or materially excludes users from a critical workflow; assess relevant policy and release impact. |
| High | Significant functional, accessibility, or usability failure; major design-system/architecture regression. |
| Medium | Meaningful but limited degradation or inconsistency with a practical workaround. |
| Low | Minor clarity, visual polish or maintainability issue. |

A mandatory rule can have a low-impact violation; a recommendation can reveal a severe usability problem. Judge severity by demonstrated impact, not the wording alone. New confirmed mandatory violations are presumptively blocking until corrected or an authorized internal exception is approved; external requirements cannot be waived by this register. Existing critical issues require escalation, not silent grandfathering.

## Audit result format

```text
Scope: [routes/components/flows; commit; adopted standard version]
Environment: [browser, viewport, theme, dataset, test environment]
Baseline: [existing known issues / comparison / unavailable]
Summary: [counts by severity and status; no invented measurements]
Finding:
  ID: [finding ID]
  Rule: [WDES rule ID; external criterion if applicable]
  Severity: [critical/high/medium/low]
  Origin: [existing/new/unknown]
  Status: [confirmed/suspected/fixed/deferred]
  Evidence: [file:line, reproduction, screenshot or test output]
  Impact: [affected users/tasks]
  Recommendation: [smallest appropriate fix]
  Verification: [reproduction or acceptance criteria]
Gate results: [PASS / FAIL / NOT RUN / NOT APPLICABLE; evidence and reason]
Exceptions: [approved reference or pending decision]
Release assessment: [blocked / eligible for scoped review / insufficient evidence]
```

Do not report suspected findings as confirmed. For NOT APPLICABLE, include a reason; for NOT RUN, specify what was not verified. Avoid a single numerical compliance score unless a project defines and validates its weighting. A count or score is not a WCAG conformance claim. If evidence is insufficient, say so.
