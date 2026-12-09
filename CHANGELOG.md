# WDES plugin changelog

## 1.1.0

- Package the original WDES core 1.0.0 unchanged as a reusable skill with a Git-backed Codex marketplace.
- Add eight workflow modes: init, plan, build, critique, audit, fix, verify, rule.
- Add a standard-library rule catalog search, audit-report structure validation, regression tests and CI configuration.
- Add project profile and optional AGENTS.md integration guidance. No application dependencies, network calls, MCP server or automatic hooks.
- Real Codex installation/activation and target-repository/browser integration remain to be smoke-tested.

Core rule changes belong in `plugins/wdes/skills/wdes/references/standard/CHANGELOG.md`.
