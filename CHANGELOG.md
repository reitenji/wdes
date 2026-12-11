# WDES plugin changelog

## 2.2.0

- Add seven usability and engineering review prompts with concrete UI examples and verification steps tied to existing WDES rules.
- Add the Rust `wdes-native` CLI for catalog lookup and Git project inventory. CI compares its output and exit codes with the Python entry points.
- Route topic pull requests through `develop` and release pull requests from `develop` into `main`.

## 2.1.0

- Measure initial viewport targets before interaction, including clipping, sampled occlusion and comparable baseline movement in CSS pixels. Targets are advisory unless explicitly required.
- Report route-by-viewport coverage with page readiness and independently asserted named flows.
- Exercise locale-aware numeric forms with real browser formatting, paste and explicit input or result assertions.

## 2.0.0 · 2026-12-09

- Add executable project policies, seven declared gate outcomes, integrity-checked evidence, conservative triage, baseline comparison and expiring scoped exceptions.
- Add project inventory, CSS checks, protected-path diff checks, public CLI argument-array checks, size and navigation budgets, browser assertions, screenshots, axe-core and an opt-in pinned Impeccable adapter.
- Add SARIF export, CI fixtures, isolated Codex installation smoke test, policy examples and a staged-policy hook.
- Preserve the core standard at 1.0.0, all 96 rule IDs, the legacy report validator, and existing skill modes.

## 1.1.0

- Package the original WDES core 1.0.0 unchanged as a reusable skill with a Git-backed Codex marketplace.
- Add eight workflow modes: init, plan, build, critique, audit, fix, verify, rule.
- Add a standard-library rule catalog search, audit-report structure validation, regression tests and CI configuration.
- Add project profile and optional AGENTS.md integration guidance. No application dependencies, network calls, MCP server or automatic hooks.
- Real Codex installation/activation and target-repository/browser integration remain to be smoke-tested.

Core rule changes belong in `plugins/wdes/skills/wdes/references/standard/CHANGELOG.md`.
