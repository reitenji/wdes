# Initial viewport, site coverage and number inputs

Use a local HTTP test server or a project-relative HTML fixture. For a file, pair `"url":"pages/settings.html"` with `"route":"/pages/settings.html"`. The driver checks that the requested file opened before crediting the route. The browser driver uses Chromium with the Playwright version installed by the host. Use fresh browser contexts, project-approved test data and a route-specific readiness selector. A loading heading shared by every route gives misleading results. For changing data, choose a stable profile, clock or visible ready state before comparing runs.

## Start with a task

Choose a control or outcome a visitor needs, such as a quote total, next task or budget input. A page can pass a horizontal overflow check while that element sits several screens down. In a policy, list the site paths, CSS viewport sizes and workflows within scope:

```json
"coverage": {
  "routes": ["/settings", "/dashboard"],
  "viewports": [[390, 844], [1440, 900]],
  "flows": {"/settings": ["enter-budget"]}
}
```

Add the following check to the QG-03 interaction gate’s checks array. Provide the other gates or explicit exclusions as described in [the engine guide](ENGINE.md). For each extra size or input case, add another browser check with a unique ID. Each starts with fresh browser state.

```json
{
  "id": "budget-fr-mobile", "type": "browser", "target": "Budget settings",
  "url": "http://127.0.0.1:4178/settings", "route": "/settings",
  "viewport": [390, 844], "locale": "fr-FR", "ready": "#budget-form[data-ready]",
  "first_screen": [{"id": "save-budget", "selector": "#save"}],
  "flow": "enter-budget",
  "steps": [
    {"action": "fill_number", "selector": "#amount", "value": "12345.50", "variant": "grouped", "method": "paste"},
    {"action": "click", "selector": "#save"},
    {"action": "expect_text", "selector": "#saved-value", "value": "12345.50"}
  ]
}
```

## First screen

Use one stable selector per target. Avoid visibility filters when measuring hidden states. The report records the bounding box’s top and bottom in CSS pixels, intersection area ratio, and exposed sample count. States are full, partial, outside, covered, hidden and unmeasured. Missing or ambiguous matches make the check incomplete. Geometry is measured after the readiness marker and fonts load, before any flow step or automatic interaction scrolling. Nine hit-test points sample overlap within the clipped intersection. They approximate exposure and do not measure perceived legibility or transparent click-through overlays.

Partial or absent exposure produces an advisory by default. Set `"required": true` on a target only when the product requires the whole target in the initial viewport. Re-run with the same policy and `--baseline <old-bundle>`. A positive `delta_top_px` means the target moved down. An unavailable or incompatible baseline yields null. Keep viewport, test data and state stable.

## What coverage means

The matrix covers the declared URL pathnames and viewport pairs. It does not crawl the site. Use the product router or sitemap to define the denominator, including pages you have yet to test. Query-specific tasks can be named flows on the same path. An opened route requires successful navigation, its readiness marker and the expected initial pathname. For each named flow provide a user action and finish with an explicit expected result. If a flow is repeated in one cell, a failed case takes precedence over incomplete, followed by passed and untested. The check IDs link the matrix to individual records for each locale or case.

A cell can be unopened, opened only, verified for its declared workflows, partial or failed. Coverage describes scope. Undeclared flows and untested cells do not trigger a release block. Gate results describe the checks actually executed. Consult the matrix before interpreting a pass across the whole site.

## Numbers across locales

Read the product’s active language from its rendered HTML language or its i18n configuration. Run the following command for suggestions, then supply a project-specific observable outcome for each chosen case. The command prints five proposed input steps. Running the cases in Chromium resolves the actual localized strings.

```sh
wdes-native number-cases --locale tr-TR --selector '#budget' --kind integer
```

Declare a BCP 47 locale and a canonical decimal string, for example `"1000000"` or `"1.50"`. The browser’s Intl.NumberFormat supplies the digits, grouping pattern and separators. Decimal precision up to 20 places is retained. Use product-defined expectations for each case:

| Variant | Example test |
|---|---|
| plain | Ungrouped localized digits |
| grouped | Grouped integer or decimal, including Indian grouping |
| decimal | A value containing a fractional part, accepted for prices or rejected for integer budgets |
| padded | Grouped input with leading and trailing ASCII spaces |
| invalid | A localized number followed by a letter, with an expected error |

Use `method: "fill"` (default) for input content or `"paste"` to exercise a real paste through the local Chromium test context. Clipboard paste requires a secure local origin. For exact product-specific malformed strings, use an ordinary fill step. Use `expect_value` for an input, `expect_text` for a computed result and `expect_visible` for a visible outcome. Seed a contrasting initial value and assert the recalculated or persisted result so that silently retaining the old amount cannot pass. Each check record includes the formatted input and method. Only use synthetic values in evidence.
