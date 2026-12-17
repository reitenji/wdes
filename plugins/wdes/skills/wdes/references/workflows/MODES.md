# WDES workflow modes

Combine a mode with a focus from the [command table](../../SKILL.md#choose-a-command). The mode controls whether changes are allowed. For example, a typography critique uses the typesetting guide in read-only mode.

## preview — see a proposed design

Produce a [standalone design review](PREVIEW.md) outside the product repository. Use the brief and the actual screen as evidence. A selection records a preference. Wait for a request to implement it before changing the project.

## live — inspect and compare

Use the [live session instructions](LIVE.md) for local pages. Isolate previews to the selected element. Agent-generated options, interactive choices and quick observations are independent of the evidence bundle. Only a requested implementation should change project files.

## compare — review alternatives

Follow the [comparison guide](COMPARE.md) to capture 2–4 trusted local pages at matching viewport sizes. Keep source files unchanged. Use a new report path and review what the screenshots reveal before sharing. Explain which differences matter for the task.

## init — project discovery

Default read-only. Locate the project's scoped instructions, design decisions, frontend stack, entry points, routes, styling and token sources, component APIs, comparable modules, supported environments and existing tests. Inspect representative rendered flows if available without changing state. Return a source-backed inventory and a proposed `PROJECT_PROFILE.md` using the packaged template. Label values observed, proposed or unknown. If persistence is requested, prefer an existing profile location; otherwise propose/use `.wdes/PROJECT_PROFILE.md`. Merge, never overwrite decisions. This is not permission to migrate the codebase or copy the full rulebook. See `BOOTSTRAP.md` for a longer discovery checklist.

## plan — design and implementation plan

Describe product purpose, audience, primary tasks, information architecture and content priority. Identify existing patterns; for greenfield work choose a coherent visual direction based on the brief, not a fashionable template. Define page structure, primary/secondary actions, responsive behavior, relevant states, typography and token roles, existing reusable components, files/contracts in scope and acceptance checks. If there are materially different viable directions, explain trade-offs briefly; do not invent a redesign requirement. Read the relevant rule categories. No file edits unless requested.

## build — implement

Start from the repo's source of truth, not from a generic UI kit. Establish baseline of relevant behavior; create or change only authorized files. Reuse suitable primitives; don't duplicate components or change global styles or add a library without demonstrated need and authorization. For visual-only work preserve data, permissions, validation, routing and business logic. Use intentional composition, realistic content, appropriate semantic HTML, and cover relevant loading/empty/error/disabled/permission states. Test on supported viewport/theme/input combinations when available. Continue to verify within the task; report actual changes and results.

## critique — visual and experience review

Inspect rendered UI if possible. Follow [Visual critique](CRITIQUE.md) and distinguish observed findings from static-code hypotheses. Describe the user journey, strengths to preserve, visual rhythm and task clarity, then prioritize specific improvements. Ground critique in actual rules and project intent rather than subjective style preference. No edits unless asked.

## audit — evidence-based review

Read relevant rules and `../standard/QUALITY_GATES.md`. Define scope, baseline and environment. Inspect code, actual rendered states and existing safe checks where possible. Each finding includes rule ID, severity, origin, status, exact evidence, affected task/user, recommended smallest appropriate fix and a verification method. Separate confirmed issues from suspected issues. Use actual commands/results, report not-run checks, and distinguish new violations from legacy defects. When aesthetics are in scope, add a separate [visual critique](CRITIQUE.md) after the findings. Keep design trials out of gate status and severity. For large surfaces, group repeated instances but preserve representative evidence. See `AUDIT.md` for the extended prompt. No edits by default.

## fix — focused remediation

Select explicitly authorized findings or scope. Correct confirmed issues by impact, escalating conflicts with existing requirements. Do not modify unrelated legacy defects. Preserve component contracts and established style; check affected consumers for any shared change. Verify the affected interaction and responsive/accessibility states. Mark a finding fixed only with evidence; otherwise describe the remaining uncertainty.

## verify — quality gates

Inspect final diff against baseline and expected behaviors. Run relevant existing build, lint, types, tests, browser, accessibility and performance checks if available. Avoid blanket claims; capture exact commands, environment and output, including failures. Compare representative rendered states and viewport sizes when practical. Use quality-gate format. Do not fix or change snapshots in verify-only mode unless authorized.

## rule — catalog search

Query a known rule ID or meaningful terms. Show rule level, exact rule, verification method and basis. Explain applicability and exceptions using the packaged source material. Don't promote illustrative scales or WCAG shortcuts to universal mandates. Do not modify the target project.
