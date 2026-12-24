# WDES

**Design and refine web interfaces with your coding assistant.** Compare two ways to solve the same problem, adjust the one you like on a live page, then verify the result on a phone and desktop.

[Try the interactive demo](https://reitenji.github.io/wdes/) · [Install](#installation) · [Türkçe](README.tr.md) · [Support](https://github.com/reitenji/wdes/issues) · [MIT](LICENSE) · [Changelog](CHANGELOG.md)

[![WDES comparing a station timetable with a trip view. The Bern train has moved from platform 5 to 9.](docs/wdes-review-en.png)](https://reitenji.github.io/wdes/)

Which train changed platforms? Compare **Original** and **Station board**. Then find the last entry time at an [exhibition](https://reitenji.github.io/wdes/?example=exhibition) or the money left after [scheduled payments](https://reitenji.github.io/wdes/?example=cash-flow). Try [phone width](docs/wdes-review-phone.png) and copy the design brief. The demo uses fictional data. [The same HTML file](plugins/wdes/skills/wdes/assets/preview.html) also works offline.

## Installation

Install the skill in a project with the [Skills CLI](https://github.com/vercel-labs/skills). Choose your assistant. For Claude Code, Cursor or Google Antigravity, replace `codex` with `claude-code`, `cursor` or `antigravity`.

```sh
npx skills add reitenji/wdes --skill wdes --agent codex
```

Start a new chat. Ask in your own language. For example, try one of these requests.

| Goal | Ask your assistant |
|---|---|
| Explore an idea | Use WDES to show two layouts for my booking page. Keep the total price visible on mobile. Give me a preview before changing files. |
| Get an honest critique | Use WDES to review checkout. Where could someone miss a delivery charge? Show me the evidence. |
| Work together | Use WDES Live on http://localhost:5173. Let me pick a section, then show me two ways to rearrange it. |
| Implement a change | Use WDES to fix the selected layout in our existing components and test the keyboard flow. |

The skill works from your project’s existing components and content. [Preview](plugins/wdes/skills/wdes/references/workflows/PREVIEW.md) produces one portable HTML review with Node.js 20+ and no package dependencies. The agent prepares the designs. You can switch between them and return a brief without sending anything automatically.

<details>
<summary>Install as a Codex, Claude Code or Antigravity plugin instead</summary>

Choose one installation path for each client to avoid duplicate skills.

**Codex**

```sh
codex plugin marketplace add reitenji/wdes --ref main
codex plugin add wdes@wdes-marketplace
codex plugin list --marketplace wdes-marketplace
```

**Claude Code**

```sh
claude plugin marketplace add reitenji/wdes
claude plugin install wdes@wdes-marketplace
```

**Google Antigravity**

```sh
agy plugin install https://github.com/reitenji/wdes
agy plugin list
```

Antigravity also reads `.agents/skills/`. Skip the plugin if the project already has `.agents/skills/wdes/`, for example from a Codex, Cursor or Antigravity install.

Restart the client after installation. Try `$wdes preview demo` in Codex or `/wdes:wdes preview demo` with the Claude Code or Antigravity plugin. The Antigravity app shows the command as `/wdes`. For other clients, use the [portable skill](docs/STANDALONE.md).

</details>

## Live with your assistant

Live needs Node.js 20+, Playwright and a local Chromium browser. The read-only launcher detects installed Chrome in common locations. A project with Playwright and Chrome can try Live without building Rust. With the project skill installed for Codex, Cursor or Antigravity via the Skills CLI, run these from the project root.

```sh
node .agents/skills/wdes/scripts/wdes.cjs doctor
node .agents/skills/wdes/scripts/wdes.cjs live --demo
```

To use your own trusted page, replace `--demo` with `--url index.html` or `--url http://localhost:5173`. The launcher uses a fresh browser profile. Use test data. Your app can still contact its backends.

**Connect AI** lets your existing assistant join the session. Paste the prompt into a chat in the same local project. Once the panel shows the assistant’s name, select a section or **Whole page** and describe the goal. **Working** locks edits until the reply or disconnect. No separate model key is needed.

- **Critique** asks what should change and why.
- **Concept** tries a new layout, hierarchy or CSS motion in an isolated frame. Compare **Phone** with **Fit**. **Original** or Esc restores the page. A concept cannot write to source or run scripts.
- **Tools** previews style adjustments on the existing elements. If the controls cover the selection, they fold away when you try a style. Use the arrows to compare options.

**Choose** sends your preference. To have the assistant implement its proposal, select **Copy request** and send the request in the same chat. The request identifies the design and asks for phone and desktop checks. Copying it leaves your files unchanged.

A visual session with `live-poll --view` shares a local screenshot with your assistant. Fields, editable regions and embedded frames are masked. Other visible information may still be sensitive. See [Live and privacy](plugins/wdes/skills/wdes/references/workflows/LIVE.md).

<details>
<summary>Browser setup and the optional native CLI</summary>

If `doctor` reports `"playwright":false`, run this once in a shell or PowerShell. Both Live launchers can use this installation across projects. It leaves the project's dependencies and lockfile alone.

```sh
npm install --prefix "$HOME/.wdes/tools" --no-save --package-lock=false --ignore-scripts playwright@1.56.0
```

Run `doctor` again. If the browser is missing, set `WDES_CHROMIUM` to the full path of Chrome or Edge. To download Chromium for the shared installation, run `node "$HOME/.wdes/tools/node_modules/playwright/cli.js" install chromium`. A project installation or a custom `NODE_PATH` takes precedence over the shared installation. Other browser audits use the [audit guide](plugins/wdes/skills/wdes/references/workflows/ENGINE.md).

For Studio, repeatable audits, screenshot comparison and reviewed file edits, install the native CLI with Git and stable Rust. It embeds the guides, catalog, previews and browser scripts at build time. Rebuild it when you update the plugin.

```sh
cargo install --locked --git https://github.com/reitenji/wdes --branch main wdes-native
wdes-native --version
```

</details>

## Try a design

![WDES Studio showing a cabin booking flow with editable colors and three layouts](docs/wdes-studio-en.png)

Ask your assistant to design a booking page for a lakeside cabin with WDES Studio. The skill works from the visitor's task and the components already in your project. You can also [install the optional CLI](#live-with-your-assistant) to generate an interactive example.

```sh
wdes-native studio "Lake house booking" --out cabin
```

Open `cabin/index.html`. Pick 9 June, when no boats are available. Move to the next opening. The old time should clear and confirmation should stay disabled until you select a new departure.

Studio covers 16 product types. Compare **Signature**, **Focus** and **Story** with the same content. Try a meal with different allergens, sort meter readings after changing periods, or switch delivery dates and check the total. The examples use fictional data and run offline.

- Run `wdes-native studio --list` to see the product IDs. Use `--profile dashboard` to override keyword matching.
- Adjust the accent, spacing, theme and preview width. Export the current selection as `tokens.css`, `system.json` and `DESIGN.md`. Use a fresh directory for each CLI export.
- For a trusted local HTML file, run `wdes-native refine --page index.html --system cabin/system.json --out trial`. Inspect the result at phone and desktop widths. Applying a change requires `--apply` with a new output directory. See [refinement and undo](plugins/wdes/skills/wdes/references/workflows/REFINE.md).

### Language

WDES replies in your language and keeps the product's own locale. Studio, the built-in magazine demo and the visual comparison report default to English. Choose Turkish with `--lang tr`. The flag changes the generated content, leaving the page under review alone.

```sh
wdes-native studio "Göl evi rezervasyonu" --lang tr --out ornek
wdes-native live --demo --lang tr
wdes-native visual --reference frame.png --page index.html --lang tr --out fark
```

## Review real work

For a first impression, add `--first-screen` to `compare --blind`. Reviewers see the initial viewport without tool branding. Omit it for the full page. Record each person's overall preference separately from your model's critique.

In a [journey](plugins/wdes/skills/wdes/references/workflows/JOURNEY.md#check-what-stays-in-view), `expect_visible` checks that an element is rendered. Use `expect_in_view` right after a change when the result must be on screen and unobstructed before the next click.

The `wdes-native` examples below use the optional CLI. `$wdes` examples are requests to your coding assistant.

| Goal | Example |
| --- | --- |
| [Generate alternatives for a selection](plugins/wdes/skills/wdes/references/workflows/LIVE.md#generate-for-a-selection) | `wdes-native live --url http://localhost:5173 --focus design` |
| [Inspect and preview a change](plugins/wdes/skills/wdes/references/workflows/LIVE.md) | `wdes-native live --url http://localhost:5173 --selector h1 --focus typeset` |
| [Check product fit](plugins/wdes/skills/wdes/references/workflows/CRITIQUE.md) | `$wdes critique checkout` |
| [Compare without version labels](plugins/wdes/skills/wdes/references/workflows/FEEDBACK.md) | `wdes-native compare --page before.html --page after.html --blind --out vote.html` |
| [Measure visual differences](plugins/wdes/skills/wdes/references/workflows/VISUAL.md) | `wdes-native visual --reference frame.png --page index.html --viewport 390x844 --out review` |
| [Test a journey](plugins/wdes/skills/wdes/references/workflows/JOURNEY.md) | `wdes-native journey --page index.html --flow task.json --out task.html` |
| [Check consistency](plugins/wdes/skills/wdes/references/workflows/CONSISTENCY.md) | `wdes-native consistency --page index.html --page detail.html --out drift.html` |
| [Review preferences](plugins/wdes/skills/wdes/references/workflows/MEMORY.md) | `wdes-native preferences` |
| [Try motion](plugins/wdes/skills/wdes/references/workflows/REFINE.md#motion) | `wdes-native motion --motion calm --out feedback.css` |

For an example you can reproduce in this repository, inspect a departure board. Compare the change notice, departure time and repeated platform labels. Open the report to judge whether the important change is visible at both sizes.

```sh
wdes-native critique --page examples/departures.html --intent scan \
  --lead '#change' --support '#time' --repeat '.platform' \
  --viewports 390x844,1280x800 --out ../departures.html
```

## Design commands

Enter `$wdes` to see the menu. Use `wdes-native guide` for the offline guide. Name a command or describe the outcome in your own words.

| Goal | Commands |
| --- | --- |
| Adapt a reference and organize a page | `reference`, `layout`, `typeset`, `colorize` |
| Help people understand the next step | `clarify`, `simplify`, `onboard` |
| Adjust character and motion | `bolder`, `quieter`, `animate`, `delight` |
| Prepare the implementation for use | `adapt`, `harden`, `optimize`, `extract`, `polish` |

For example, `$wdes typeset Fix the cramped mobile title in ProductHeader` targets typography and wrapping. `$wdes clarify Explain how to recover from a declined payment` targets the message. [Browse all command guides](plugins/wdes/skills/wdes/references/commands).

## Audit

From a Git checkout of this repository, run the [minimal policy](examples/minimal-policy.json) and inspect the evidence.

```sh
wdes-native check-policy examples/minimal-policy.json
wdes-native audit --project . --policy examples/minimal-policy.json --out ../wdes-first-run
wdes-native assess ../wdes-first-run --policy examples/minimal-policy.json
wdes-native sarif ../wdes-first-run --policy examples/minimal-policy.json
```

For your product, choose the relevant routes, actions, viewports and expected results. Keep untested cases visible. A pixel count measures how much changed. It cannot tell you which design communicates better. Automated checks also leave room for manual accessibility testing and real-user performance data.

## Development

```sh
cargo install --locked --path plugins/wdes/skills/wdes/native
cargo test --locked --manifest-path plugins/wdes/skills/wdes/native/Cargo.toml
node --test scripts/*.test.mjs
wdes-native rules validate
```

Feature pull requests target `develop`. Promote to `main` through a separate pull request. [Contributing](CONTRIBUTING.md) describes the checks. The [visual workflow](.github/workflows/visual.yml) compares two fixtures at phone and desktop sizes and publishes the images in the workflow artifacts.

WDES 4.3.2, core standard 1.0.0 and evidence format 2 cover 96 catalog rules. Use `rules validate-report` to check report structure and `assess` to evaluate an evidence bundle.

[Architecture](docs/ADR-001.md) · [Adapters](docs/ADAPTERS.md) · [Studio guide](plugins/wdes/skills/wdes/references/workflows/STUDIO.md)

WDES stands for Web Design Engineering Standard. The [MIT license](LICENSE) applies to WDES. [External tools](docs/ADAPTERS.md) have their own licenses.
