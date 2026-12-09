# Codex — WDES design audit

Review the requested pages, routes, components or user flows against the adopted WDES and project profile. Default to read-only audit; do not fix or redesign without explicit authorization. Follow applicable repository instructions.

Inspect the existing code, relevant component patterns and rendered UI where available. Use representative content, applicable interaction states, themes, viewport widths and input modes. Run existing safe verification commands when appropriate. Do not install new dependencies or update test snapshots simply to make tests pass. Record what was not accessible or tested.

Report findings using the packaged references/standard/QUALITY_GATES.md. Map confirmed findings to relevant WDES IDs where a mapping is established. Preserve each upstream rule ID when the mapping is unknown. Include scope, evidence, severity, impact, origin and a targeted recommendation. Keep suspected issues separate and identify the test needed to confirm them. Mark gates PASS, FAIL, NOT RUN or NOT APPLICABLE with supporting evidence. Use the installed audit runner and the project policy as documented in ENGINE.md. Distinguish existing defects from new regressions where a baseline is available; otherwise mark origin unknown.

Prioritize by user impact, then scope and effort. Recommend a minimal change sequence that preserves existing architecture, design system, routes, data contracts and business behavior. Do not force generic stylistic preferences over approved project decisions. Do not claim WCAG conformance from partial testing or field performance from lab scores.
