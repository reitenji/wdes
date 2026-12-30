# WDES plugin changelog

## 1.0.1

- Reject checks assigned to unrelated quality gates. An empty accessibility scan, a token check with no matching declarations or an advisory-only design scan can no longer earn a PASS on its own.
- Recheck saved findings against the underlying evidence, including protected files, browser outcomes, visual baselines, review decisions and budgets.
- Add verification steps, methods and paired examples for all 96 rules. The core standard stays at 1.0.0 with the same rule IDs, levels and requirements.
- Exercise 96 paired scenarios in local verification, including native audit checks for nine scoped examples. Keep human approval separate from automated results.

**Upgrading from 1.0.0.** Run `wdes-native check-policy` against your policy and move misplaced checks to the [appropriate gates](plugins/wdes/skills/wdes/references/workflows/ENGINE.md). Preserve old evidence for reference. Regenerate affected baselines and audit bundles when they lack the new measurements. The evidence format remains at schema 2.

## 1.0.0

The standards edition restarts plugin and CLI versioning at 1.0.0 after 4.3.2. Install this version explicitly if your updater skips lower versions. Core standard 1.0.0 and evidence schema 2 are unchanged.

- Center the assistant on standards, task audits, authorized fixes and verification. The guide command reads the seven catalog chapters and quality gates.
- Retain read-only hierarchy checks, journeys, consistency and visual regression reports. Keep the same rule IDs, policy checks, evidence decisions and SARIF.
- Remove the creative tools, Live sessions, Studio, preferences, motion generation, design comparison and voting from the runtime and package. Existing project data is untouched. Keep your previous checkout for existing sessions and undo operations. The [archive branch](https://github.com/reitenji/wdes/tree/archive/design-live-studio) preserves the retired tools and experimental work.
- Retire the sample site deployment workflow. Visual checks use the departures and settings fixtures.

## 4.3.2

- Check protected files relative to the selected project, exclude the current audit's staging directory and match standard CSS property names regardless of case.
- Reject conflicting evidence names and invalid timeouts before starting checks. Support project-relative HTML in coverage matrices and distinguish hidden controls from unnamed controls.
- Keep visual captures and refinement assets within their local scope. Verify decision details across independent page loads and limit contrast repairs to eligible surfaces.
- Bound hover sampling, handle root selectors and preserve Live review and undo after same-file navigation.
- Stop audit subprocesses on cancellation, release preference locks when writers exit and report unsupported paths as JSON errors.
- Validate staged policy renames, check the installed plugin version and test the exact pushed revision in CI.

## 4.3.1

- Reject a refinement that moves a previously visible decision detail off screen, even when another detail takes its place.
- Keep light-theme contrast repairs inside supported theme boundaries when the application switches palettes.
- Show identical complete and combined treatments once in blind comparisons. Keep the previous candidate ID as a `--choose` alias.
- Measure opacity, translate, scale and rotate on controls and generated layers. Wait for hover to take effect before sampling.

## 4.3.0

- Combine the Studio work prepared for 4.2.0 with visual critique in one release.
- Add `wdes-native critique` with task-specific layout and typography measurements, repeated-element sampling and design trials separate from audit results.
- Compare a proposed element with a product example on the same page or a local baseline. Report style and hover differences, including potential conflicts with shared borders and generated separators.
- Add a reference guide and a product-fit review before proposing and after rendering visual changes.

- Add a bilingual Studio with 16 product profiles, three composition options, original illustrations, light and dark themes, and local CSS, JSON and Markdown exports.
- Accept Studio settings in `refine --system`. Rebuild style values from the recipe and measure candidates before applying a change.
- Try a scoped text contrast correction on verified solid surfaces in the measured light color scheme. Keep the original content and undo path.
- Export a portable skill with SHA-256 checksums and publish the bundle and an offline Studio example as CI artifacts.

## 4.1.0

- Add offline two-page blind comparisons with randomized order, independent criteria, ties, skips and separate post-reveal revisions.
- Aggregate exported receipts locally with `feedback`. Verify report identity, reject conflicting revisions, ignore duplicate copies and show presentation order in JSON and HTML.
- Check for clipped or covered actions and lost decision details. Try measured spacing adjustments near the fold and preserve the relationship between an illustration, its explanation and the task.

## 4.0.1

- Use the existing display token, transaction cues, structured data and decision copy when ranking an automatic direction.
- Test a compact spacing alternative when the primary control falls just outside the first screen. Compare its distance from the fold and reject the loss of substantial inline media.

## 4.0.0

- Render three directions, a combined refinement and a conditional retry. Compare blind screenshots and cross-width measurements, apply eligible styles to static HTML and verify or undo the change.
- Rank visual identities from a brief and project choices. Generate feedback, loading and entry styles that respect reduced motion.
- Review Live edits in a separate browser context, explicitly save or undo them and optionally record project preferences.
- Exercise local tasks and compare visual roles across pages, including keyboard and pointer states.
- Compare against Figma frame exports, PNGs or HTML and upload visual evidence for pull requests.

## 3.5.0

- Add `compare --text-stress` to measure document overflow after changing root font size and text spacing in two separate trials.
- Report the actual size, line count, visible percentage and possible clipping of selected text and the next control. Keep the original screenshots unchanged.
- Use these checks in the responsive layout and art direction workflows before accepting a composition.

## 3.4.0

- Test phrase boundaries, related facts, figure alignment and small labels in the typography and page polish workflows. Keep the visual identity connected to the subject and the task.
- Compare Natural, Pretty and Balance in the new Live Wrap tab. The wrap demo opens on a paragraph. Short screens reserve space for the selected text.
- Add `--wraps` to compare. The report and JSON describe the three temporary line wrapping trials alongside the original capture and optional next element.
- Flag isolated words in short, two-line paragraphs for review when the first line is full and the last is sparse. This is advisory.
- Handle a missed Chromium screenshot within the existing four attempts. Visual evidence still requires two consecutive matching captures.

## 3.3.0

- Give the design agent an art direction workflow for page-level polish. Render competing compositions, reconcile visual identity with the next task and verify the selected design in the source.
- Add line widths, visible grapheme counts and occupied percentages to Live and JSON measurements for supported text selections.
- Compare a lead element and a second target together with `--selector` and `--anchor`. Track line count and vertical position changes against the first page at each viewport.

## 3.2.0

- Compare two to four local designs with `$wdes compare` or `wdes-native compare`. Inspect matched screenshots side by side or with a slider in a standalone HTML report. Review measured positions, approximate line counts and abrupt width changes in the report and JSON.
- Show small text and short one-word paragraph endings as review suggestions in Live. These suggestions leave the audit policy unchanged.
- Refine the magazine demo and the typography and polish guides. Check reading order, first-screen content and neighboring viewport widths when judging a design.

## 3.1.0

- Route fifteen focused design commands through the WDES skill, including `typeset`, `layout`, `colorize` and `clarify`. Read the packaged guides offline with `wdes-native guide`.
- Try the embedded magazine with `wdes-native live --demo`. Compare local type, layout and color suggestions, or use `$wdes generate` to request custom options in Codex.
- Add `wdes-native live` for local Chromium inspection, reversible element-level CSS comparisons, selection events and headless observations. Keep quick checks separate from audit evidence.
- Run the protected validation suite on native macOS 26 Intel and Apple Silicon in addition to Linux x64. Exercise the live browser interaction on all three platforms.

## 3.0.0

- Move the complete audit, evidence assessment, SARIF export, policy checks, numeric cases and narrative report validation to the Rust `wdes-native` executable. Replace the legacy scripts and their interpreter setup with a locked Cargo build.
- Preserve schema 2 evidence, the original 96 rules, legacy report aliases and exit codes. Reserve `run`, `policy` and `assessment` for evidence files and reject case-insensitive check ID collisions.
- Use Node.js Playwright for Chromium observations and the Rust PNG decoder for image comparisons. Browser and PostCSS dependencies are only needed for their respective checks.
- Run the test suite, installed-marketplace smoke test and adapter benchmarks through Cargo.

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
