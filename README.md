# WDES

**Web Design Engineering Standard** · [Türkçe](README.tr.md) · [Installation](#installation) · [Portable skill](docs/STANDALONE.md) · [Changelog](CHANGELOG.md)

Design a web interface around a real task, compare alternatives and test the chosen design in a browser. WDES combines a Codex skill, an offline design studio and a Rust CLI for visual review and repeatable checks.

Try it in your project with the [Skills CLI](https://github.com/vercel-labs/skills).

```sh
npx skills add reitenji/wdes --skill wdes --agent codex
```

![WDES Studio showing the arrival date and boat times for a lake house, with three layouts and editable colors](docs/wdes-studio-en.png)

## Try a design

Ask Codex to `$wdes studio Design a booking page for a lakeside cabin`. The skill works from the visitor's task and the components already in your project. You can also [install the optional CLI](#installation) to generate an interactive example.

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

## Installation

The written skill works without a native binary. Choose the Skills CLI above, the [portable package](docs/STANDALONE.md) or the Codex marketplace plugin. For the plugin, run these commands and start a new Codex session.

```sh
codex plugin marketplace add reitenji/wdes --ref main
codex plugin add wdes@wdes-marketplace
codex plugin list --marketplace wdes-marketplace
```

Install the optional CLI with Git and stable Rust. The CLI bundles its guides, catalog, previews and browser scripts at build time. Update it when you update the plugin.

```sh
cargo install --locked --git https://github.com/reitenji/wdes --branch main wdes-native
wdes-native --version
```

Live inspection, browser measurements and screenshot comparisons need Node.js, Playwright and Chromium. Reuse an existing installation or run the following in a separate test directory.

```sh
npm install --no-save --package-lock=false playwright@1.56.0
npx playwright install chromium
wdes-native live --demo
```

Set `NODE_PATH` to a separate installation’s `node_modules` directory if needed. Set `WDES_CHROMIUM` to a local Chrome or Edge executable to reuse that browser. See the [audit guide](plugins/wdes/skills/wdes/references/workflows/ENGINE.md) for optional checks such as CSS token analysis.

## Review real work

Ask for a whole-page redesign with `$wdes generate http://localhost:5173 Redesign the whole page around the primary task`. **Whole page** expands the preview to the document. For visual requests on trusted test pages, the assistant can inspect a full-page screenshot with `live-poll --view` even when editing one component. The panel and input values are hidden, but other visible information may appear in the image. Use test data.

To redesign a selection on your own page, ask Codex `$wdes generate http://localhost:5173 Make the next action clear on the checkout form`. Select an element or use **Parent** to expand to its container. In the compact bar, enter a direction, choose one to three designs and press Enter. Choose **Critique** for feedback alone. Compare with the arrows, then type a follow-up to refine that version. **Working** locks edits while the assistant responds. **Tools** opens manual adjustments. **Original** or Esc restores the selection. Previewing leaves the source unchanged.

**Connect AI** links a running Live session to your existing assistant. Copy the prompt into a chat with WDES in the same local project. Once the panel shows your assistant's name, describe the change and press Enter. Use the same prompt to resume a pending request. The [local connection](plugins/wdes/skills/wdes/references/workflows/LIVE.md#connect-the-current-assistant) needs no extra API key.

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
node --test scripts/export-skill.test.mjs
wdes-native rules validate
```

Feature pull requests target `develop`. Promote to `main` through a separate pull request. [Contributing](CONTRIBUTING.md) describes the checks. The [visual workflow](.github/workflows/visual.yml) compares two fixtures at phone and desktop sizes and publishes the images in the workflow artifacts.

WDES 4.3.2, core standard 1.0.0 and evidence format 2 cover 96 catalog rules. Use `rules validate-report` to check report structure and `assess` to evaluate an evidence bundle.

[Architecture](docs/ADR-001.md) · [Adapters](docs/ADAPTERS.md) · [Studio guide](plugins/wdes/skills/wdes/references/workflows/STUDIO.md)
