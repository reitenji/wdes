# WDES

WDES is a UI/UX skill for designing and testing web interfaces. Start from a product task, compare visual directions with real content, then verify how the chosen design works in a browser. [Full guide](../README.md) · [Türkçe](../README.tr.md)

[Try the interactive demo](https://reitenji.github.io/wdes/) or open [the same file locally](../plugins/wdes/skills/wdes/assets/preview.html). Compare three ways to show the same train departures, museum schedule or cash flow.

## Try it

In your project, use the [Skills CLI](https://github.com/vercel-labs/skills) to install WDES.

```sh
npx skills add reitenji/wdes --skill wdes --agent codex
```

Alternatively, install the Codex plugin and start a new session.

```sh
codex plugin marketplace add reitenji/wdes --ref main
codex plugin add wdes@wdes-marketplace
```

For Claude Code, Cursor, Google Antigravity and other clients, see [installation](../README.md#installation) or the [portable skill guide](STANDALONE.md). Standalone design reviews need Node.js 20+ only. Live additionally needs Playwright and Chromium. Studio and audit commands use the native CLI.

| Ask WDES | What to expect |
| --- | --- |
| `$wdes preview Show two layouts for the workshop queue` | An offline HTML review of two approaches to the same visitor task |
| `$wdes studio Design a booking page for a lakeside cabin` | A product brief, three visual directions and a task to verify |
| `$wdes typeset Fix the cramped mobile title in ProductHeader` | A scoped adjustment to type and wrapping |
| `$wdes live demo` | An interactive preview of a sample page |
| `$wdes critique checkout` | A read-only review with specific design and usability issues |
| `$wdes compare --blind before.html after.html` | A local comparison with the names hidden until the first votes are locked |

## Generate an offline studio

```sh
cargo install --locked --git https://github.com/reitenji/wdes --branch main wdes-native
wdes-native studio "Lake house booking" --out cabin
```

Open `cabin/index.html`. Select a full date, move to the next opening and check that the old time clears. Adjust the accent, spacing, theme and composition. Export the current settings as `tokens.css`, `system.json` and `DESIGN.md`. The bundled product examples are fictional. The product lookup uses local English and Turkish keywords. Use `--profile` to override a match or `--list` for all 16 product IDs.

## Test a real page

For a trusted static page, install Node.js, Playwright and Chromium using the [setup instructions](../README.md#installation). Run a preview with the exported settings and review its measurements.

```sh
wdes-native refine --page index.html --system cabin/system.json --out trial
```

The first run leaves the source unchanged. For an edit, repeat with a fresh output directory and `--apply`. Review the result at phone and desktop widths. The agent can translate the selected design into a framework's existing components. Static refinement is limited to HTML files.

[Studio](../plugins/wdes/skills/wdes/references/workflows/STUDIO.md) · [Live previews](../plugins/wdes/skills/wdes/references/workflows/LIVE.md) · [Blind feedback](../plugins/wdes/skills/wdes/references/workflows/FEEDBACK.md) · [Changelog](../CHANGELOG.md)
