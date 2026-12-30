# WDES · Web Design Engineering Standard

[Turkish](README.tr.md) · [Standard](plugins/wdes/skills/wdes/references/standard/STANDARD.md) · [Quality gates](plugins/wdes/skills/wdes/references/standard/QUALITY_GATES.md) · [MIT](LICENSE)

WDES 1.0.1, standards edition. Core standard 1.0.0.

WDES helps teams define what a web interface must do, find violations and verify fixes. It uses the project's components, tokens and approved interaction patterns. The catalog contains **96 rules and seven quality gates** covering frontend engineering, usability, accessibility, responsive behavior, visual consistency and performance.

## Start with a task

Ask your coding assistant in your own language. The [skill](plugins/wdes/skills/wdes/SKILL.md) selects the relevant rules and checks.

- **Plan** — “Which acceptance criteria apply to the new address form?”
- **Audit** — “Review the checkout changes for keyboard and mobile regressions. Leave the code untouched.”
- **Fix** — “Keep the address after a failed save and prevent duplicate requests. Preserve our existing form components.”
- **Verify** — “Retry with a slow response and a server error. Show what passed and what you could not test.”

For example, a form that clears valid fields after a failed request violates [UX-005](plugins/wdes/skills/wdes/references/standard/UX_PATTERNS.md). A useful report identifies the reset in the error path, shows how to reproduce it and checks that a keyboard retry saves once. A source review alone leaves the browser check open.

## Installation

**Coming from 2.x–4.x?** Version numbering restarts at 1.0.0 for the standards edition. Tools that compare versions may skip this release. Back up your current skill, then install the new package in a clean directory. Keep any older sessions with the [archived tools](https://github.com/reitenji/wdes/tree/archive/design-live-studio). The native CLI is optional and updated separately.

Download the portable skill ZIP from [GitHub Releases](https://github.com/reitenji/wdes/releases/latest) and extract it. To build the same bundle from a source checkout, use Node.js 20+.

```sh
node scripts/export-skill.mjs --out ../wdes-bundle
```

Copy the exported `wdes/` into the target project's `.agents/skills/` directory, taking care to preserve any existing version. Start a new session and try `$wdes help`. See the [standalone guide](docs/STANDALONE.md) for other hosts and checksum verification.

The optional command-line tools require stable Rust and Cargo. Install in a clean environment to avoid replacing an existing CLI.

```sh
cargo install --locked --path plugins/wdes/skills/wdes/native
wdes-native rules validate
wdes-native guide accessibility
wdes-native rules show UX-005
```

Each rule includes a verification step and two examples. The [method](plugins/wdes/skills/wdes/references/standard/QUALITY_GATES.md#how-to-read-a-rule) identifies what a configured check can measure and where an agent or a human must review the evidence. A gate result covers only the checks you ran.

Browser checks also require Node.js, Playwright and Chromium. See the [local setup and first audit](docs/ENGLISH.md) for the tested versions. The rule catalog and source review work without a browser.

## Run a scoped audit

From the checkout, inspect the [example policy](examples/minimal-policy.json) and choose a fresh output directory outside the project.

```sh
wdes-native check-policy examples/minimal-policy.json
wdes-native audit --project . --policy examples/minimal-policy.json --out ../wdes-check
wdes-native assess ../wdes-check --policy examples/minimal-policy.json
wdes-native sarif ../wdes-check --policy examples/minimal-policy.json > ../wdes-check.sarif
```

The example checks only the source byte budget of a settings fixture. It excludes six gates. An eligible result covers that scope only. For a real project, define the task, applicable gates, approved commands and exclusions in your own [audit policy](plugins/wdes/skills/wdes/references/workflows/ENGINE.md).

| Purpose | CLI commands |
|---|---|
| Find rules and inspect project conventions | `rules`, `guide`, `inventory` |
| Validate a policy, collect evidence, reassess it and export findings | `check-policy`, `audit`, `assess`, `sarif` |
| Check flows and localized numeric input | [journey](plugins/wdes/skills/wdes/references/workflows/JOURNEY.md), [number-cases](plugins/wdes/skills/wdes/references/workflows/EXPERIENCE.md) |
| Check hierarchy, component drift and visual regressions | [critique](plugins/wdes/skills/wdes/references/workflows/CRITIQUE.md), [consistency](plugins/wdes/skills/wdes/references/workflows/CONSISTENCY.md), [visual](plugins/wdes/skills/wdes/references/workflows/VISUAL.md) |

The CLI reports evidence. The assistant makes authorized fixes. Release decisions remain with the project owner.

## Development

For a trusted contributor checkout, enable pre-push checks as you clone on macOS, Linux or Windows with Git Bash.

```sh
git clone --config core.hooksPath=.githooks https://github.com/reitenji/wdes.git
```

Already cloned? See [enable the hook](CONTRIBUTING.md#pre-push-checks). To run the same checks manually, use

```sh
bash scripts/check-local.sh
```

The script compares the working tree with `origin/develop` by default. Pass another base such as `origin/main` to review a promotion. See [local checks](CONTRIBUTING.md#local-checks) for prerequisites and output. Only branch routing and quick validation run automatically on pull requests.

[Contributing](CONTRIBUTING.md) · [Adapters](docs/ADAPTERS.md) · [Change history](CHANGELOG.md)
