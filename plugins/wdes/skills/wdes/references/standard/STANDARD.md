# WDES — governance

Version: 1.0.0

## Normative language

- MUST / MUST NOT: internal mandatory requirement or prohibition for applicable work.
- SHOULD / SHOULD NOT: default expectation; a reasoned deviation is possible.
- MAY: optional technique.

A MUST in WDES is not necessarily a legal obligation or a WCAG criterion. The `Basis` column distinguishes external references from local policy. WCAG references are informative shortcuts; use the full normative standard to determine applicable criteria and exceptions.

Rule IDs are stable across versions. A removed rule ID is retired, not reused. Verification methods are minimum review guidance, not proof of exhaustive compliance.

## Precedence and scope

Applicable law, contracts, privacy/security requirements and agreed accessibility obligations are not waived by WDES. An explicit project requirement or repository-scoped instruction governs implementation choices where compatible with these obligations. Report conflicts instead of silently overriding one. Approved project decisions supply tokens, layouts, APIs and platform constraints; generic WDES defaults fill no gap automatically. When a rule does not apply, record the reason. Do not use WDES as permission to expand task scope.

| ID | Level | Rule | Verification | Basis | Method | Meets | Misses |
|---|---|---|---|---|---|---|---|
| GOV-001 | MUST | Determine applicable repo instructions, project profile and affected WDES rules before changing UI. | Before the first edit, match the affected files to scoped instructions, profile decisions and relevant rule IDs. Flag missing guidance. | WDES policy | Agent-assisted | Before editing checkout, identify its package instructions, approved validation pattern and UX-005. | Apply a generic form pattern and check checkout instructions only after review. |
| GOV-002 | MUST NOT | Override approved architecture, design language or business behavior merely to satisfy a generic design preference. | Compare the diff with approved contracts. Trace any departure to an authorized change and flag unresolved conflicts. | WDES policy | Agent-assisted | Restyle the refund summary while retaining manager approval. | Drop manager approval to simplify the refund screen. |
| GOV-003 | MUST | Separate existing defects from regressions introduced by the current change. | Compare base and changed builds under matching conditions. Distinguish existing from new findings and mark origin unknown if evidence is insufficient. | WDES policy | Agent-assisted | Report a clipped label on both builds separately from a newly hidden Save button. | Attribute both defects to the patch despite the same clipping on base. |
| GOV-004 | MUST | State verification limits; never mark unexecuted checks as passed. | Match each reported pass to a completed run in the stated environment. Identify skipped, blocked and untested scope. | WDES policy | Agent-assisted | Report a Chromium keyboard pass and a blocked Safari run. | Report both browsers passed after only Chromium finished. |
| GOV-005 | SHOULD | Validate consequential UX decisions with representative users and tasks. | Check who attempted which task, the observed outcome and its bearing on the decision. If deferred, explain why and what remains uncertain. | NN/G; W3C EVAL | Human | Dispatchers reroute a delayed delivery during a simulated shift change. | Designers pick a dispatch layout from stills and infer rerouting success. |
| GOV-006 | MUST | Document approved deviations with rule ID, rationale, impact, owner and review date. | Check each approved exception against its register entry for the exact rule, reason, affected users or behavior, accountable owner and next review date. | WDES policy | Agent-assisted | UI-004, vendor theme locked, export colors differ for analysts, owner Reporting, review 2027-04-01. | The export theme waiver lists only a vendor ticket and approval date. |
| GOV-007 | MUST | Treat content, branding, domain workflows and audience constraints as product decisions, not generic styling defaults. | Trace consequential copy, identity and task choices to the product brief or owner decisions. Surface unresolved assumptions for review. | WDES policy | Human | A night dispatch board uses the crew’s radio call signs and shift order. | A directory template substitutes full names and alphabetical order for radio call signs and shift order. |

## Adoption policy

For existing products, start with a read-only inventory and baseline. Do not force an immediate migration. New and changed UI should introduce no new violations of applicable MUST/MUST NOT rules. Record existing violations and assess whether they block the affected workflow or release. Do not hide critical issues under a general legacy exemption. An approved exception cannot make a WCAG failure compliant.

For greenfield products, define a minimal profile and approved component approach. Do not add tools or abstractions without a concrete benefit.

## Change control

Use a pull request and `CHANGELOG.md` for rule changes. Suggested semantic versioning: major for incompatible policy changes, minor for additive rules, patch for wording or source corrections. Projects should identify the adopted version. Review standards periodically and when applicable external standards or product constraints change.
