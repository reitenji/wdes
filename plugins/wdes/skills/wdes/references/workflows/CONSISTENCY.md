# Check consistency across pages

Choose pages that share a design system. Include a reference page and one or more places the same components appear. Match locale, theme, test data and account state. Use a trusted local project with Node.js, Playwright and Chromium available.

```sh
wdes-native consistency --project . --page search.html --page listing.html --page saved.html --viewports 390x844,1280x800 --out ../consistency.html
```

Supply 2 to 16 distinct project files or loopback routes. Use canonical routes with local assets. The review filters network activity to same-origin GET and HEAD requests and blocks redirects and WebSockets. Check the blocked request count before trusting the render. Run against test fixtures because pages can execute scripts and dev servers can proxy requests.

## Match equivalent components

Default groups cover buttons, links, headings from h1 to h3, paragraphs, labels, common text inputs, selects and textareas. Add `data-wdes-group="primary"` or `data-wdes-group="secondary"` to matching buttons to keep their styles separate. A group name can contain up to 48 ASCII letters, digits, underscores or hyphens.

For existing projects, supply CSS selectors without changing source files. Named groups replace the defaults and the first matching selector wins. Use up to 24 groups.

```sh
wdes-native consistency --page search.html --page saved.html --group "primary=.action-primary" --group "quiet=.action-quiet" --group "row=.result-row" --out ../components.html
```

## Review the evidence

Open the new HTML file or consume JSON on stdout. Each viewport gets its own comparison. Results include font, color, spacing, border and outline differences. Resting and disabled controls are grouped separately. WDES also moves the pointer over enabled buttons and focuses them to measure interactive states. Programmatic focus may differ from keyboard-only focus. Use [Journey](JOURNEY.md) to check Tab order.

1. Check `shared`, `truncated`, `skipped` and `blockedRequests`. A page contributes up to 120 visible elements and interactive states for the first 12 enabled buttons. Missing shared roles leave a comparison inconclusive.
2. Expand a difference and inspect a selector on every affected page. One example is shown per page and distinct value. Page numbers follow the command order. Labels omit URL queries and fragments.
3. Check the reference. Each page gets one vote per distinct value. When the largest counts tie, the report suggests the first value encountered among those tied. A reference is a candidate for review. Keep purposeful differences and split groups if needed.
4. Trace unintentional drift to its component or token. Check the change on each page and run again with a new output filename.

A completed review returns exit 0 even with differences. Configuration and browser errors return 2. A clean run covers only the sampled roles and states. Review reports before sharing because they contain relative filenames, route paths, computed styles and structural selectors.
