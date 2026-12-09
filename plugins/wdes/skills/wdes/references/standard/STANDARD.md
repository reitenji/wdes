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

| ID | Level | Rule | Verification | Basis |
|---|---|---|---|---|
| GOV-001 | MUST | Determine applicable repo instructions, project profile and affected WDES rules before changing UI. | Read instructions and existing implementation; identify relevant files. | WDES policy |
| GOV-002 | MUST NOT | Override approved architecture, design language or business behavior merely to satisfy a generic design preference. | Compare proposed and existing contracts; disclose conflicts. | WDES policy |
| GOV-003 | MUST | Separate existing defects from regressions introduced by the current change. | Baseline evidence or explicit unknown baseline. | WDES policy |
| GOV-004 | MUST | State verification limits; never mark unexecuted checks as passed. | Review audit or PR report. | WDES policy |
| GOV-005 | SHOULD | Validate consequential UX decisions with representative users and tasks. | User research, usability study or recorded evidence gap. | NN/G; W3C EVAL |
| GOV-006 | MUST | Document approved deviations with rule ID, rationale, impact, owner and review date. | Review exception register. | WDES policy |
| GOV-007 | MUST | Treat content, branding, domain workflows and audience constraints as product decisions, not generic styling defaults. | Review project profile and acceptance criteria. | WDES policy |

## Adoption policy

For existing products, start with a read-only inventory and baseline. Do not force an immediate migration. New and changed UI should introduce no new violations of applicable MUST/MUST NOT rules. Record existing violations and assess whether they block the affected workflow or release. Do not hide critical issues under a general legacy exemption. An approved exception cannot make a WCAG failure compliant.

For greenfield products, define a minimal profile and approved component approach. Do not add tools or abstractions without a concrete benefit.

## Change control

Use a pull request and `CHANGELOG.md` for rule changes. Suggested semantic versioning: major for incompatible policy changes, minor for additive rules, patch for wording or source corrections. Projects should identify the adopted version. Review standards periodically and when applicable external standards or product constraints change.
