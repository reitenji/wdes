# Simulate a task

Start with a task and an observable outcome. For a search flow, enter a query, choose a filter, run the search and verify the results. Give each target one stable selector. Use synthetic values and a disposable local fixture with no connection to production. Never simulate purchases or changes to real accounts.

## Describe the task

Save a file such as `search.json` under the project root.

```json
{
  "steps": [
    {"action":"fill", "selector":"#query", "value":"jazz"},
    {"action":"press", "selector":"#query", "key":"Tab"},
    {"action":"expect_focus", "selector":"#city"},
    {"action":"select", "selector":"#city", "value":"istanbul"},
    {"action":"click", "selector":"#search"},
    {"action":"expect_visible", "selector":"#results"},
    {"action":"expect_text", "selector":"#result-count", "value":"3 events"}
  ]
}
```

Use 2 to 50 steps with at least one interaction and a final assertion. Keep the file within 256 KiB. Every step takes `action` and `selector` plus the following fields where required.

| Action | Extra field | Effect |
| --- | --- | --- |
| `fill`, `select` | `value` string | Fill a control or select an option by value |
| `press` | `key` string | Focus the target and press a key such as Tab or Enter |
| `click`, `check`, `uncheck` | None | Interact using Playwright's actionability checks |
| `expect_visible`, `expect_focus` | None | Wait for visibility or focus |
| `expect_in_view` | None | Wait for the whole target to be in the viewport and exposed, without scrolling |
| `expect_text`, `expect_value` | `value` string | Match normalized text or a control's current value |

## Check the keyboard path

Each `press` focuses its target first. To verify natural focus order, use a separate browser test with page-level keystrokes from a fresh load without setting focus in the test. For a modal, Tab to the opener, press Enter and check `document.activeElement` inside the dialog. Trace Tab and Shift+Tab across both boundaries, then press Escape and verify that focus returns to the opener.

## Check what stays in view

A rendered element can be below the fold or behind a fixed bar. Use `expect_visible` for a rendered state. Use `expect_in_view` only when the person needs to see that target at this step. Place the checks immediately after the change, before another interaction can scroll the page.

```json
{
  "steps": [
    {"action":"click", "selector":"#change-plan"},
    {"action":"expect_in_view", "selector":"#new-rate"},
    {"action":"expect_in_view", "selector":"#review"}
  ]
}
```

Each assertion samples one target independently. The `exposure` field records the intersection and nine hit tests. The strict check requires a `full` result within three seconds. It does not move focus or scroll to reveal a target. An opaque layer that ignores pointer events, a small overlap between samples or a transparent hit target can mislead hit testing. Inspect the actual view. Ordinary scrolling can be appropriate for a long form.

## Run and inspect

```sh
wdes-native journey --project . --page search.html --flow search.json --viewports 390x844,1280x800 --out ../search-task.html
```

Use Node.js with Playwright and a local Chromium executable. Set NODE_PATH and WDES_CHROMIUM when they are outside the project. Use a project-relative file or a canonical loopback URL like `http://127.0.0.1:3000/search`. The browser review filters network requests to same-origin GET and HEAD, blocks HTTP redirects and WebSockets and runs each viewport in a fresh context. Use mocked local responses. A dev server can still proxy a GET request or perform writes. Check `blockedRequests` for missing assets or data. Treat the page and its dependencies as trusted code.

Open the new offline report and use JSON from stdout for automation. Output paths resolve from the working directory. Reports include your selectors, so keep user data out of selectors. They omit values, expected text, keys and screenshots. The flow file itself still contains the values you supplied.

- Exit 0 means the declared assertions passed at every size. Check friction even when the task completes.
- Exit 1 identifies an incomplete task. Inspect the first failed step in each run, its selector, reason and last measured position. Subsequent steps are skipped for that size.
- Exit 2 indicates invalid configuration, a launch problem or a page that could not be reviewed.

The geometry describes each target before interaction or after assertion. `visible` estimates the percentage inside the viewport and clipping ancestors. It cannot detect every overlay. `below-fold` can be appropriate after a long form. Recheck a clipped target on the narrowest supported screen and test whether its label increases the effective hit area. When the task passes, verify the actual outcome with a person before treating it as evidence of usability.
