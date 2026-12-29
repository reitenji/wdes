# Design, render, judge and revise

Use an actual page, its first decision and the existing content. Preserve artwork, links, behavior, accessible names and product constraints. Work on trusted local fixtures. Use the project's own dev environment for frameworks. The automated source writer targets one static UTF-8 HTML document with a single explicit closing head tag. It runs that page's scripts in Chromium, with remote requests and file requests resolving outside the project blocked, including symlinks that lead outside it. Use local assets. Allow the initial page load to settle. If the document reloads during measurement, disable automatic navigation and retry with a new output directory. For a server route, compare rendered alternatives in [Compare](COMPARE.md) and carry the selected treatment into the owning component.

## Choose a direction

For a skills-only preview, run the following from the trusted project directory using the [Live browser setup](LIVE.md#open-a-session). Replace `<skill-dir>` with the installed path. The page must be a project-relative HTML file. Both `--brief` and `--action` are optional. The command writes evidence to a new directory and leaves the source unchanged. Saved votes, custom systems, application and undo require the native CLI.

```sh
node "<skill-dir>/scripts/wdes.cjs" refine --page index.html --brief "product detail" --action "#reserve" --out trial
```

For an existing product, [check product fit](CRITIQUE.md#check-product-fit) before generating alternatives and before adopting one. Compare a real local variant with the unchanged view first. Skip broad presets for a component repair. A preset winning a blind comparison still needs to work in the surrounding product.

For a reference-led brief, [map the example to local roles](../commands/reference.md) first. Use the closest compatible direction as a starting point. The CLI does not import external DESIGN.md files or URLs as presets. Compare a custom candidate when the defining relationship is absent from the presets.

```sh
wdes-native identity --project . --sector publishing --audience "readers with low vision" --accent "#205744"
wdes-native refine --project . --page index.html --action "#reserve" --sector publishing --out trial
```

Use Node.js for both commands and Playwright with Chromium for rendering. The output directory must be new. Skip optional arguments when the project supplies the context. A brief ranks editorial, utility, technical, craft, expressive and neutral directions. Refine also looks at page subject, numeric density, control density, length, brand color and [saved preferences](MEMORY.md). Explicit `--identity` locks the family across candidates. `--accent` accepts six hex digits after #. Use `--action` for a unique selector to measure. A selector alone never grants permission to change behavior.

## Judge the page

Look for a `contrast` attempt when captions, line numbers or other plain text are hard to read. It moves the foreground toward black or white while retaining its hue as closely as 8-bit RGB allows. It stops at a contrast ratio of 4.5 for text below 24 px or 3 for larger text. The path, text and colors must agree at all four widths. The pass skips links, controls, recognized state labels, hidden text and uncertain backgrounds such as gradients, transparent layers and overlapping boxes. The sampled pairs include the default white canvas only when every background to the root is fully transparent and the browser uses a known light color scheme. The **Unmeasured** column (`contrastUnmeasured`) counts sampled text with unresolved foreground or background colors. Zero low-contrast pairs can still mean incomplete coverage. Repairs use CSS @scope inside the light OS scheme. Both repair planning and generated styles stop at alternate data-wdes-theme, data-theme, data-bs-theme, data-color-scheme and data-color-mode values, and common dark classes. Check custom theme switches, other widths and interactive states separately. Browsers without @scope keep the original colors.

Compare **Low contrast** counts in the review. Each targeted pair must pass after rendering, the count must drop at every width and the usual regression checks must pass. A `contrast-<id>` attempt also retains a stronger layout. Use `--choose contrast` to request just the text color corrections when that candidate is eligible.

When a nearby action extends below the first screen, look for a `fit` attempt. It measures vertical spacing before the action and can reduce excess space or resize a simple illustration within a figure. It leaves the DOM order intact. A rejected fit may trigger a spacing pass using the original typography. Review captions, text embedded in images and any structural selectors before carrying these changes into a reusable component. The media count guards against losing large inline images and SVGs. It cannot tell whether the details of a diagram remain legible.

1. For a standalone page, render the original, three treatments and a combined pass with `refine`. If the combined CSS duplicates a complete treatment, both IDs share one entry named `combined`. The earlier ID remains available through `--choose`. In `report.json`, find the entry in `attempts` whose `id` or `alias` matches the requested name. Check that its `id` appears in `finalists` and read `<id>.css`. For example, `utility-complete` can resolve to `combined.css` without a separate alias file. Check the 390 and 1280 screenshots in `trial/blind.html` before reading the rankings. Choose independently on typography, character, and the first task. When available give the randomized views to a second reviewer without labels. Let a stronger original win.
2. Read `trial/index.html` and `report.json`. Compare all four widths including 320 and 768. The CLI rejects new measured regressions and tries a smaller layout if the combination fails. It considers wrapping, clipping, visibility, control sizes, a subset of contrast pairs and document overflow including text stress. Inspect action hit points and related details. Losing a previously visible detail rejects the candidate even when another detail takes its place. The report uses anonymous node numbers local to each viewport and document. Saved-page verification compares temporary fingerprints of visible facts and their structural location across loads. Reports omit these fingerprints. Replacing a fact or moving it to an ambiguous position can prevent automatic application. A fit candidate may reclaim unused space near the fold. Confirm the actual price, state or condition still reads with the action. These samples cannot establish whether the type belongs with the art or the action works. For preferences run [a separate blind review](FEEDBACK.md).
3. For visual improvement requests use the [reading test](DIRECTION.md#run-the-reading-test) with real text. Try a meaningful structural alternative when the default CSS leaves the composition generic. Change one relationship specific to the page, such as a caption aligned with the edge of its illustration, comparable prices set on one baseline, or a control moved into the decision group. Preserve DOM reading order. Reuse the strongest details from the actual renders. Recheck both layouts, including the activated state, and iterate if necessary.
4. For an authorized static edit run `refine` again with a new output directory, the same brief and `--apply`. Add `--choose <id>` to request a specific eligible finalist. The command never bypasses its checks for an override. It inserts a marked style block, verifies the saved page independently and attempts rollback if verification fails. Read `applied` to distinguish a successful review from an edit. For custom solutions, edit the actual component, repeat the comparison and verify the interaction with [Journey](JOURNEY.md). State which path was used.
5. To remove the intact generated block run `wdes-native refine --project . --page index.html --undo`. An intervening edit to either the page or generated CSS stops automatic undo. Inspect the diff and preserve later work.

## Motion

```sh
wdes-native motion --motion calm --out feedback.css
```

Choose calm, brisk, playful or off. Refine accepts those values plus auto. Keep existing transitions if they already communicate the state. The generated CSS targets buttons and optional `data-wdes-interactive`, `data-wdes-enter` and `data-wdes-loading` hooks. Set `aria-busy="true"` only during actual work and clear it on success or failure. Keep status text available to assistive technology. Verify the loading and settled states with normal and reduced motion. The stylesheet never adds a delay to application logic.

Reports include page images. Use sample content and keep private project data out of shared artifacts.
