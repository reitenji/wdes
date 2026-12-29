# Compare rendered pages

Use `$wdes compare` for a read-only review of local alternatives or to verify a change. Name the decision first. For a magazine, ask whether the cover still feels distinctive and how far the reader must scroll to reach the opening paragraph. Keep the article, artwork, theme, zoom and page state the same across versions.

## Capture matched views

Choose a narrow and a wide viewport. Add a pair one CSS pixel apart at the same height across each relevant layout change. Check both the old and new breakpoints if they moved. Target the same content in every version.

```sh
wdes-native compare --project . --page before.html --page after.html --label Before --label After --selector '.story > div:first-child > p:first-child' --viewports 390x844,940x920,941x920,1280x780 --out ../review.html
```

- Supply 2–4 trusted local pages as static files or loopback URLs. Omit labels or give one per page in the same order. Each capture opens in a fresh browser context. Page scripts can still contact backends. Use test data.
- Capture in Chromium with reduced motion. Finite animations finish before measurement. The report captures the viewport width down the full page. Check horizontal overflow separately in the reported metrics. For asynchronous content, make sure the same data is present in every image.
- The selector is optional. If supplied, it must match exactly one element on each page. Use a paragraph for line measurements and a heading for title wraps.
- To check a composition, put the baseline first. Supply both `--selector h1` and `--anchor ".story p:first-of-type"` with unique, distinct targets on each page. Adjust selectors to the markup, for instance `--anchor ".story > div:first-child > p:first-child"` for a two-column article. Use the key control for an interactive task. Pick an element that remains present in every state.
- Supply 1–8 unique viewports. Both dimensions must be 240–2560 CSS pixels.
- For line breaks, add `--wraps` with `--selector`. After each unmodified screenshot the browser tries `text-wrap-style` values auto, pretty and balance on that element only, then restores the inline style. Each sample's `wraps` array records line count, optional line profile, height, document overflow and the optional anchor position. Check the report notes for line fill and displacement. A skipped trial identifies an unsupported or overridden style or a no-wrap selection. Inspect the words in Live before choosing. The trials preserve font, width and markup and cannot remove a forced break.
- Choose a new output file. The standalone HTML report embeds full-page screenshots, including potentially sensitive content below the fold. Keep it local and review it before sharing.

Read the JSON on standard output alongside the report. Check dimensions, measured line positions, computed styles, overflow and findings. Treat separate typography advice as a prompt to inspect the rendered text. A warning alone gives no reason to remove a deliberate style.

## Collect blind preferences

For first impressions or fixed navigation use `--blind --first-screen`. It captures the initial viewport at each size, including its actual bottom edge. Omit `--first-screen` for full-page captures. Apply the same mode to all versions. Check task completion and keyboard behavior in a separate browser test.

Use `--blind` for two to four matched pages. Give each reviewer the same task and the same HTML report in a separate browser profile. Choose a neutral report filename. Remove identifying text from the designs themselves before capture.

```sh
wdes-native compare --project . --page before.html --page after.html --label Before --label After --blind --viewports 390x844,1280x780 --out ../review-pair.html
wdes-native compare --page original.html --page list.html --page calendar.html --blind --first-screen --out ../review.html
```

Omit labels for numbered pages or supply one distinct name per design (1–64 characters after trimming). Keep sensitive information out of labels. Run ordinary compare separately for `--selector`, `--anchor`, `--wraps` and `--text-stress`. The blind report omits diagnostic hints. Standard output includes the report ID, viewport list, language, `blind` and `firstScreen` flags.

1. Open the report offline. A fresh review shuffles the designs once. Their letters stay fixed across viewport sizes. Inspect the same detail in each design. Choose a letter and toggle **100%** to scroll the original capture at its CSS width. On small screens, reviews with three or four designs open in single view. **All** shows the group. Tab to the preview and use arrow keys to scroll it.
2. Vote once across the views for typography, character, primary task clarity and overall preference. Choose a single letter, **Tie** for equal preference across all designs, or **Skip** when you cannot judge. The ballot cannot record a tie between a subset of designs. Overall is an independent choice.
3. Choose **Lock votes & reveal names**. The original four choices stay fixed. Editing afterward records a separate full set of preferences. The report saves progress in this browser when local storage is available. Use one tab. If storage is blocked, finish and download before leaving.
4. Choose **Download JSON** to save one receipt. It includes the clear labels, source order, capture fingerprints, viewports, presentation order and both vote sets. It omits images and page addresses. Share the file only by choice. Keep one intended revision per receipt when using `wdes-native feedback`.

The review makes no network requests. The local HTML contains all labels and the complete screenshots. Anyone inspecting the file can recover the mapping. Clearing storage or switching browsers can start a new ballot. A preference sample cannot establish objective quality or verify reviewer identities.

### Receipt format

Each local review gets a random 32-hex-digit `receiptId`. The `blind` and `afterReveal` votes contain `typography`, `character`, `clarity` and `overall`. Each answer is a displayed letter, `tie` or `skip`. The revision is null until the first edit after reveal.

To verify `reportId`, sort the entries of `mapping` by one-based `source` number. Use the format matching the report.

| Schema | Mapping keys | Input for the report ID |
|---|---|---|
| `wdes.blind.v1` | A, B | `JSON.stringify({sources,viewports})` |
| `wdes.blind.v2` | A, B, C and optionally D | `JSON.stringify({sources,viewports,firstScreen})` |

Hash the UTF-8 bytes with SHA-256 and encode lowercase hexadecimal. Each source has keys `label,source,fingerprint` in order. Each viewport has `width,height` in order. Each fingerprint hashes `JSON.stringify({viewports,frames})` the same way, where each frame is the lowercase SHA-256 hex digest of that viewport’s PNG bytes. The v2 boolean `firstScreen` separates first impressions from full-page reviews even when the images match. Randomizing the order leaves the ID unchanged. The ID groups comparable reports and cannot authenticate votes.

## Test text resizing and spacing

Add `--text-stress` to a matched comparison. Include a short phone viewport and a wider one. When a decision depends on the next action, supply its unique selector as the anchor.

```sh
wdes-native compare --page before.html --page after.html --selector h1 --anchor "#reserve" --text-stress --viewports 320x700,768x900 --out ../text-review.html
```

After the original screenshot, the browser tries two temporary styles separately. It sets the root font size to 200%, then returns to normal sizing and requests 1.5 line height, .12em letter spacing, .16em word spacing and 2em space after paragraphs. Look in the review notes and the JSON fields `textStress.root200` and `textStress.spacing`. They show computed root size, document height and horizontal overflow. The selected element and optional anchor also report their actual geometry, type size and possible clipping by their own overflow rules.

Check the effective styles. Fixed sizes, stronger declarations and embedded documents can limit the effect. A trigger for review is a selected element that hides its own overflowing content or a control that becomes unreachable. Inspect the ancestor layout, keyboard path, overlays and any local scrolling in the browser. Reflow related items and relax restrictive heights before reducing text size. Compare again after the fix. Test browser zoom separately.

## Interpret the change

Compare the lead and the next useful element together. Each sample with an anchor includes `change.lines` for the main selection and `change.anchorTop` in pixels against the first page at this width. Negative means fewer lines or an earlier start. Hidden anchors have no position delta. Inspect `anchor.inViewport` for the approximate percentage of its box inside the viewport. Occluding overlays require a visual check.

For short, horizontal DOM text, `lineProfile` reports visible character counts, measured widths and fill percentages per line. Generated content and floated initials can differ from the visible title. Inspect the image. If the improved reading position comes at the cost of an intentional title shape, follow [Art direction](DIRECTION.md) to combine the better features and render again.

At equal heights, RWD-002 warns when the measured width falls by at least 20% as the viewport widens by one pixel. In one magazine article, neither version overflowed horizontally. The opening paragraph still revealed a problem.

| Viewport | Original paragraph width | Revised paragraph width |
|---|---:|---:|
| 940 × 920 | 399.5 px | 408.1 px |
| 941 × 920 | 274.3 px | 408.6 px |

The original lost 31% of its measure while keeping two columns. Trace the parent width and read the new wraps. A deliberate shift from one column to two can also trigger this warning. In the revised article, 827 × 920 and 828 × 920 yielded 608 px and 359.5 px. Inspect the first and last lines of each column, reading order and hierarchy before accepting that transition. Record the reason and both measurements.

Report which version serves the task, the tradeoff, any untested states and the local evidence path. Compare the first screen at normal scale as well as the full page. Warning counts cannot establish visual quality or certify a release. Verify behavior and accessibility separately.
