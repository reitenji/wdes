# Codex — WDES adoption / read-only discovery

Perform a read-only assessment of this repository to prepare adoption of WDES. Do not edit files, install dependencies, change configuration, run destructive commands or implement fixes in this pass.

Read applicable AGENTS.md instructions and the packaged WDES documentation in references/standard (relative to the skill directory) and any adopted project profile. Inspect the actual application architecture, shared primitives, tokens, theme, styles, layout conventions, comparable modules, navigation, test tooling and CI. Identify the primary UI entry points and representative user flows. Use actual source paths and distinguish direct evidence from inference. If browser/runtime inspection is available without making changes, inspect representative rendered routes and record the environment; otherwise report that limitation.

Return:

1. Current design and frontend architecture map, with source paths.
2. Proposed completed PROJECT_PROFILE.md values, clearly separating observed, proposed and unknown decisions. Do not invent a brand, token scale, component API or framework.
3. Existing compliance gaps mapped to WDES rule IDs; distinguish confirmed from suspected issues and record severity, impact and evidence. Do not infer full compliance from source review.
4. Existing verification commands and opportunities for automated/manual gates; prefer current tools. Identify prerequisites and a safe baseline strategy.
5. Minimal integration plan listing exact candidate file changes, conflicts with existing instructions and proposed owner decisions. Preserve existing folder structure, import/export conventions, component contracts and behavior.

End the task with a proposed plan and explicit limitations. Do not modify the repository until the owner separately authorizes an implementation task.
