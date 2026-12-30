# Running a WDES audit

Use Git and the `wdes-native` executable. Build the bundled CLI with `cargo install --locked --path <skill-dir>/native` using stable Rust. It writes a new evidence directory chosen by the caller. Keep that directory outside the application checkout. Compare the declared scope with the task before interpreting any result.

For initial-viewport checks, coverage matrices and localized numbers, see [Experience checks](EXPERIENCE.md).

## First run

1. Inspect `wdes-native inventory <project>` and the most relevant source files. The inventory lists candidate files, dependency names and package scripts. The reviewer decides which conventions apply.
2. Read the project-approved policy. A policy names a project and scope and declares QG-01 through QG-07. Each gate has a nonempty `checks` list or a written `not_applicable` reason. Use `wdes-native check-policy <policy.json>` to check structure, gate assignments, browser assertions and the exception register. An applicable gate with unavailable evidence must remain applicable so the run can report the gap.
3. Run `wdes-native audit --project <repo> --policy <policy> --out <new-dir>`. Review each target, dependency, local dev server and project command first. Supply `--run-commands` to authorize project command adapters. Use ASCII letters, digits and hyphens for each check ID. Include at least one letter or digit and keep IDs unique ignoring case. The evidence writer reserves `run`, `policy`, `assessment` and the names of requested artifacts such as `home-axe` for check `home`. Optional timeouts are whole seconds from 1 to 600 (default 45). Supply a type and a human-readable target.
4. Re-evaluate with `wdes-native assess <bundle> --policy <policy>`. Supply the same `--baseline <previous-bundle>` to both commands when comparing runs. Export SARIF via `wdes-native sarif <bundle> --policy <policy> > report.sarif`. All three commands use exit 0 for eligible for scoped review, exit 1 for blocked, and exit 2 for insufficient evidence or invalid input. Read both findings and incomplete checks whenever either is present.

## Build a policy for a real project

Use existing package scripts, token values, routes and project-approved budgets. The release reviewer owns applicability and scope. The repository includes a runnable complete policy under `examples/minimal-policy.json`.

Every check must independently support its assigned gate. A browser check can gather additional diagnostics. Readiness, a viewport, disabled or empty options and optional first-screen measurements alone cannot satisfy a gate.

| Gate | Accepted evidence |
|---|---|
| QG-01 | `command` |
| QG-02 | `tokens` or `architecture`. Optional `impeccable` scans are advisory. |
| QG-03 | `browser` with an action and a final outcome assertion |
| QG-04 | `browser` with nonempty `axe_rules` or `named_controls` |
| QG-05 | `browser` with `reflow: true`, a `snapshot` or at least one `first_screen` target with `required: true`. Capture alone leaves the result incomplete. |
| QG-06 | `budget` or `browser` with a positive `dom_ready_budget_ms` |
| QG-07 | `review` |

**Migrating policies.** Move misplaced checks to their matching gates. For example, keep a byte budget under QG-06 and supply an accessibility check for QG-04. Record an exclusion only when the gate is genuinely outside scope. Run `check-policy`, then create fresh evidence and a new baseline. Reassessment rejects incompatible assignments in older bundles.

The examples below are individual check objects for the named gate.

| Gate | Example check |
|---|---|
| QG-01 repository correctness | `{"id":"typecheck","type":"command","target":"portal TypeScript build","argv":["npm","run","typecheck"],"timeout":120}` |
| QG-02 design system | `{"id":"button-tokens","type":"tokens","target":"button text","files":["src/Button.css"],"properties":{"color":["var(--text-default)","var(--text-on-accent)"]}}` |
| QG-02 architecture during a visual-only change | `{"id":"contracts","type":"architecture","target":"protected business logic","base":"HEAD","protected":["src/api/*","src/state/*","package-lock.json"]}` |
| QG-03 interaction | `{"id":"save","type":"browser","target":"settings/save","url":"http://127.0.0.1:4173/settings","viewport":[1280,800],"ready":"form","steps":[{"action":"press","selector":"button[type=submit]","key":"Enter"},{"action":"expect_text","selector":"[role=status]","value":"Kaydedildi"}]}` |
| QG-04 accessibility | `{"id":"names","type":"browser","target":"settings","url":"http://127.0.0.1:4173/settings","viewport":[320,720],"axe_rules":["button-name","color-contrast"],"named_controls":["#save"]}` |
| QG-05 responsive layout | `{"id":"reflow","type":"browser","target":"settings","url":"http://127.0.0.1:4173/settings","viewport":[320,720],"locale":"tr-TR","theme":"dark","reflow":true}` |
| QG-06 performance | `{"id":"entry-size","type":"budget","target":"production JS entry","files":["dist/app.js"],"max_bytes":180000}` |
| QG-07 review | `{"id":"review","type":"review","target":"settings","file":".wdes/reviews/settings.json","files":["src/Settings.tsx","src/Settings.css"],"reviewer":"Design team"}` |

**Commands.** Use trusted executable argument arrays. Successful exit is evidence for the named command. A nonzero exit, unavailable executable or timeout makes the check incomplete and prevents a green release decision. Inspect stdout and stderr to diagnose the cause. Form or other behavioral assertions in the browser adapter can identify a confirmed regression directly.

**CSS and architecture.** The token adapter resolves PostCSS from the target project and parses explicit CSS files. Each configured property has an exact allow-list of values. Only custom property names such as `--Brand` are case-sensitive. The `checked` count covers matching declarations across the selected files. Zero matches leave the check incomplete. Regenerate older token bundles that lack the count. Limit this policy to styles governed by that decision. CSS-in-JS, inline JSX and utility classes require an appropriate project check. The architecture adapter includes tracked changes from the selected base to the worktree, staged changes, deletions, and non-ignored untracked files. Patterns are relative to the selected project. Use the merge base for a branch review. A change to a protected path is a policy finding. Use interaction tests to verify behavior.

**Impeccable.** When QG-02 contains only Impeccable scans, the report retains their findings and marks the gate `NOT RUN` with an explanation. Set `WDES_IMPECCABLE_BIN` to an already provisioned official native engine 0.1.35 on Linux or macOS x64/arm64 or Windows x64. The adapter verifies its SHA-256 against the release asset digests before executing it. Pin the native engine independently of the Impeccable skill version. Example check:

```json
{"id":"style-scan","type":"impeccable","target":"settings component","files":["src/Settings.tsx","src/Settings.css"]}
```

The adapter accepts explicit CSS, HTML, TSX, JSX, Vue and Svelte sources. It runs the native detector with SARIF and a fixed configuration, preserves native rule, level and location in the raw SARIF and emits suspected visual findings for review. An aesthetic detector finding alone does not block. Recorded native exit 2 means findings, exit 1 indicates an operational failure. A malformed or partial result remains incomplete.

**Browser.** Provide Node.js with `playwright` resolvable from the project or `NODE_PATH`, plus a matching Chromium installation. Set `WDES_CHROMIUM` for an explicit browser binary. The reference CI uses Playwright 1.56.0 with the runner's Google Chrome and records the actual browser version in every check. Use a repository fixture file or an authorized loopback development server. For axe checks, provide the official axe-core 4.11.4 minified file through the project's `node_modules/axe-core/axe.min.js` or `WDES_AXE_JS`. The adapter checks the file digest and version. Axe results that require manual evaluation remain incomplete. Chromium accessibility tree checks and axe can report the same unnamed control when their selectors match. A control hidden from the accessibility tree is a coverage gap. Open its menu or dialog before checking its name.

An axe scan with no applicable targets and no checked controls leaves the check incomplete. A named selector must identify one exposed control with a recognized Chromium control role. A heading with a name cannot stand in for a button. Verify the exact intended role and behavior separately. Regenerate older named-control, snapshot and token records that lack role, approved pixel digest or match evidence before reassessment.

Browser steps support `click`, `press`, `fill`, `fill_number`, `expect_text`, `expect_value`, and `expect_visible`. End every nonempty sequence with an assertion. For example, after clicking Save, check that the confirmation appears. Use separate checks for each relevant locale, theme, viewport and loading/empty/error state. Browser actions can modify the fixture or local server under test. Audit a disposable environment where appropriate.

**Visual baselines.** `"snapshot":{"capture":true}` captures a PNG and matching JSON metadata and reports the missing approved baseline. Review both and place an accepted pair in the project. On later runs use `"snapshot":{"baseline":"baselines/settings.png"}`. Matching dimensions, browser build, locale, theme and scope are required. The browser must produce two consecutive identical captures within four attempts. Unstable captures leave the check incomplete. Rust decodes the PNG files and compares their RGB pixels exactly. Review animation, fonts, data, OS and device variability before adopting a snapshot or treating a change as a defect. The runner never updates the approved snapshot.

**Performance.** A byte budget compares a named group of artifacts with the project's absolute byte limit. A browser check with `"dom_ready_budget_ms":500` measures the median DOMContentLoaded duration of five warm-cache page loads with no simulated throttling. Use the project's approved threshold. The timing artifact records the five measurements. Field Web Vitals require field data.

**Human review.** The reviewer supplies a JSON file with `reviewer`, `target`, a nonempty revision label, `decision` of `accept` or `reject`, an `observation`, and `files` mapping each reviewed project-relative path to its SHA-256. The runner compares current file bytes, attributes the result to the named reviewer and retains a copy. Verify identity and approval through the team's existing review process.

## Baselines and exceptions

The evaluator checks the evidence manifest and artifact hashes before comparing runs. Use the same project, scope, configuration and applicable tool version. A changed configuration requires a fresh baseline. An incomplete comparison or changed tool version leaves origin unknown. Existing noncritical confirmed findings remain visible. A project can explicitly set `"allow_existing_noncritical":true`. Critical findings always require attention.

To approve a project-specific deviation, add an `exceptions` entry with the exact finding `fingerprint`, `reason`, `owner`, approval `reference` and ISO `expires` date. Expired exceptions, critical issues and product/accessibility findings still block. Raw native records are retained when findings are grouped by rule, location and anchor. Ambiguous cross-tool matches remain separate.

A run folder contains the declared policy, per-check records, captured command output, optional screenshots and native scanner data, a run manifest and the derived assessment. Missing, mismatched or damaged evidence makes re-assessment fail closed. A self-contained hash manifest detects inconsistencies; repository review and trusted CI establish who produced it.

## Reading the result

The decision covers the declared checks and deliberate exclusions. For a full release review, select checks for all relevant gates, compare the target workflows with the product acceptance criteria and evaluate manual criteria. An approved fixture budget or a single automated accessibility pass covers only that measurement. Attach the CI run or evidence directory and list remaining gaps.
