# WDES — Web Design Engineering Standard

A repository-aware design engineering skill for Codex. It applies the independent WDES rule catalog to real UI/UX tasks, prioritizes task clarity and intentional visual design, preserves project contracts, and reports verification evidence rather than inventing compliance.

**Plugin version:** 1.1.0 · **Core standard:** 1.0.0 · **96 rules / eight categories**.

## Install

This repository is a Git-backed Codex marketplace. After publishing it to your own GitHub account, add its source using your installed Codex CLI:

```sh
codex plugin marketplace add reitenji/wdes --ref main
codex plugin marketplace list
```

The `reitenji/wdes` remote is the proposed repository name; it must exist and you must have Git access first. For testing before publishing, run `codex plugin marketplace add /absolute/path/to/wdes-plugin` instead. Open the ChatGPT desktop app's Plugins Directory, select the WDES marketplace, install WDES, and start a new Codex chat. Restart/refresh the client if the source does not appear. Local/Git marketplace availability depends on the host/version; this is not a public-directory listing. See the official [plugin packaging documentation](https://developers.openai.com/plugins/build/plugins).

## Use

In Codex invoke the installed `wdes` skill using the skill picker or `$wdes` where the host exposes that name. The following are natural-language mode arguments, not separately registered slash commands:

```text
$wdes init — inspect this repo and propose a project profile without modifying files.
$wdes plan — plan the new settings screen using existing patterns.
$wdes build — implement the approved screen, preserving existing behavior.
$wdes critique — critique the current dashboard; prioritize actionable improvements.
$wdes audit — audit the selected routes against the rule catalog; do not edit.
$wdes fix — fix the confirmed issues F-001 and F-003 from the audit above.
$wdes verify — verify the current diff, including relevant states and regression checks.
$wdes rule — explain A11Y-003 and how to verify it.
```

For persistent project context, ask `wdes init` to propose a profile and approve/write it when appropriate. Reuse any existing documented profile or `.wdes/PROJECT_PROFILE.md`; an optional AGENTS.md snippet lives under the skill's assets. The catalog remains in the installed plugin, with one source of truth. A profile is product-local, not updated by marketplace upgrades.

## Update

The marketplace tracks the Git ref specified during installation. After changes are reviewed and merged into `main`:

```sh
codex plugin marketplace upgrade wdes-marketplace
```

Refresh/restart the desktop client if needed and start a new session. See the host's installed-plugin management if an installed copy needs refreshing. A team can pin a release tag or commit instead of `main`; update that configured ref deliberately for controlled upgrades. Marketplace upgrades are not an unattended automatic update or guaranteed instant hot-reload of an active conversation.

## Repository layout

```text
.agents/plugins/marketplace.json
plugins/wdes/
  plugin.json
  .codex-plugin/plugin.json
  skills/wdes/
    SKILL.md
    references/standard/      # unchanged 96-rule core
    references/workflows/     # modes, critique, discovery, audit
    assets/                   # optional AGENTS snippet, audit example
    scripts/rules.py          # deterministic rule lookup and report validation
.github/workflows/validate.yml
tests/test_wdes.py
CHANGELOG.md
```

## Local development and checks

Python 3 standard library is optional for skill execution, required for deterministic local validation. From the repository root:

```sh
python3 -m unittest discover -s tests -v
python3 plugins/wdes/skills/wdes/scripts/rules.py validate
python3 plugins/wdes/skills/wdes/scripts/rules.py show A11Y-003
python3 plugins/wdes/skills/wdes/scripts/rules.py search contrast --category A11Y --json
python3 plugins/wdes/skills/wdes/scripts/rules.py list --category ENG --level MUST
python3 plugins/wdes/skills/wdes/scripts/rules.py validate-report plugins/wdes/skills/wdes/assets/audit-example.json
```

The rule index is parsed from the canonical Markdown tables. Report validation checks fields, allowed status/level values and known rule IDs; it cannot validate screenshots, observations, accessibility or test results. Existing browser and test tooling should be reused by the agent. This release intentionally ships without MCP services, dependency installation, global hooks or a static CSS linter. The GitHub Actions workflow runs package tests after publication; no actual Codex installation or rendered target application has been tested in this environment.

## Release policy

Keep rule IDs stable; retire rather than reuse. Update both manifests, the plugin changelog, and the core version/changelog when normative rules change; update tests and the script's core version together. Review rule changes using the original sources. Use a pull request, test the packaged skill in a clean Codex session and on representative real UI tasks, then tag a reviewed version. Do not claim WDES covers all WCAG criteria. The project has no selected public redistribution license yet; choose one before public distribution.

WDES is an independent project, not affiliated with OpenAI, W3C, Impeccable or UI UX Pro Max.
