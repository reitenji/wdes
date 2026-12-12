# Project design preferences

Remember a named choice only when the user asks to keep it for future runs. A preview, an applied patch and a good measurement each count as zero votes. Read the current project's counts with the first command. The second command records two explicit choices.

```sh
wdes-native preferences --project .
wdes-native preferences --project . --vote typeset:editorial --vote identity:utility
```

[Live](LIVE.md) also offers **Remember only** during a source review. It adds one vote for the selected built-in variant. Higher counts move matching variants earlier in subsequent comparisons. Ties keep the original order. The identity and refinement commands can use these counts when selecting a direction. Give an explicit instruction from the user priority over historical choices.

| Prefix | Choices |
| --- | --- |
| `typeset:` | compact, editorial, display, crisp, strong, open, reading, spacious |
| `wrap:` | natural, pretty, balance |
| `layout:` | compact, balanced, airy |
| `colorize:` | accent, tint, solid, soft, tinted, contrast |
| `identity:` | editorial, utility, craft, expressive, neutral, technical |

The first vote creates `.wdes/preferences.json` under the specified project. Its only fields are a schema version and counts by key. Reading an empty project creates no files. WDES excludes page text, custom names, selectors, URLs, screenshots and CSS from preference storage. The file is local and can be included in version control if the project chooses to share it.

When the user asks to forget the project's preferences, run the following command. Reset removes only the recognized preferences file. It leaves HTML edits and other WDES data intact.

```sh
wdes-native preferences --project . --reset
```
