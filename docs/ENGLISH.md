# First browser check

[WDES overview](../README.md) · [Portable package](STANDALONE.md)

Use the optional CLI from the [installation guide](../README.md#installation). Run this example from the repository root in a POSIX shell. Use a fresh tools directory outside the project. The dependency and browser installation steps download software. Skip them if you already have an approved setup.

```sh
tools="$(mktemp -d)"
npm install --prefix "$tools" --ignore-scripts --no-audit --no-fund playwright@1.56.0 postcss@8.5.6 axe-core@4.11.4
export NODE_PATH="$tools/node_modules"
export WDES_AXE_JS="$NODE_PATH/axe-core/axe.min.js"
"$NODE_PATH/.bin/playwright" install chromium
```

For an approved local Chromium executable, set `WDES_CHROMIUM` to its absolute path and skip the browser download. Review the page before opening it. Use a fresh output path for each run.

```sh
wdes-native visual --reference examples/departures.html --page examples/departures.html --viewport 390x844 --tolerance 1 --out ../wdes-capture
```

This compares a static fixture with itself to verify capture. A match says nothing about the quality of the page. For a regression check, use an approved reference at the same size, locale, state and data. Inspect the changed area and verify its impact on the task before reporting an issue.

See [visual checks](../plugins/wdes/skills/wdes/references/workflows/VISUAL.md) for baseline options and [journeys](../plugins/wdes/skills/wdes/references/workflows/JOURNEY.md) for interaction assertions.
