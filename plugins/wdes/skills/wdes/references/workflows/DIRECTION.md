# Art direction for an existing or proposed page

Use this workflow for page-level visual work. Complete the choice yourself within the authorized scope. Keep exploratory files outside the deliverable. For a review, use temporary browser styles or existing variants and leave source untouched.

## Read the page before changing it

Look at the first screen and the whole composition on a real narrow and wide viewport, with the fonts loaded. Read the words. Identify the audience, the first thing they need to recognize, and the next thing they need to reach. Pick a specific element as that second anchor. Record where it starts and whether the whole control or a complete line of text is visible.

Find a relationship worth protecting. It might be a pause between contrasting type styles, the relative size of an object and its caption, or the repeated alignment that lets people compare a dozen values. Trace it to the existing typography, art, color and content. For a new page, propose a relationship grounded in the supplied material. Choose one primary visual gesture and one quieter echo elsewhere. Give the remaining elements a clear supporting role.

Write a short working constraint before exploring, for example “Keep the change of voice across two lines and let the reader see the opening sentence earlier.” Keep this intent through mobile reflow. Requested changes, content integrity, usability and accessibility take priority.

## Build two competing compositions

Render both at the **same** sizes with the actual content. Change the allocation of space between elements, the alignment or the ordering of supporting information. A different accent or a slightly different font size alone is insufficient. Use reversible browser overrides, temporary copies with intact asset paths or an existing component preview. Keep private captures local.

1. **Lead with character.** Push the defining relationship until the page reads clearly at a glance. Let the distinctive shape carry the composition. Align type to a meaningful edge in the art or the information. Match the optical edges of the visible glyphs and drawing, accounting for side bearings, transparent margins and italic overhang.
2. **Lead with the task.** Recompose the surrounding material so the next useful content arrives sooner or reads more easily. Combine related supporting information, resolve ambiguous gaps, and remove redundant framing. Keep the same facts, controls, reading order and usable target sizes. Test the longest actual strings and a smaller device.

Choose the right emphasis for the work.

- **Editorial or cultural.** See the title and artwork as a pair. A short title intentionally split by voice, weight or style should retain its distinct lines on a phone. Preserve a prominent drawing or photograph and its caption. Fit the supporting text around them. Start with the existing type family. Try a fluid scale with a legible lower bound and inspect diacritics at tight leading. Keep metadata subordinate but readable. A lone tiny heading above large art loses the opening rhythm.
- **A product or object.** Show what differentiates it at a useful scale. Carry a material, contour, color or construction detail into the typography, spacing or interaction. Keep identity, price and selected option easy to relate to the action. Check the object in every selectable state. A decorative frame that competes with the subject costs clarity.
- **A working interface.** Put the strongest contrast on the values people compare or the state requiring attention. Test fixed digit widths, decimal or time alignment and the rhythm of repeated groups. Distinguish exceptions with a redundant cue. Keep identity in the functional structure, including the selected and empty states. Try the longest value beside the most urgent status.
- **Other surfaces.** Derive the priority from the visitor's actual decision. Preserve conventions where people need speed. Let the subject shape the composition where recognition matters.

## Decide, combine and verify

View the captures at normal size and then as thumbnails. Cover the brand name. Check whether the subject and intended character are still recognizable. Read one full paragraph or complete the real primary interaction. Prefer the version that keeps the defining relationship **and** improves the task. Fewer warnings, less scrolling and larger type are each insufficient on their own.

If the stronger composition pushes the anchor away or the faster version loses character, **render a third composition**. Keep the distinctive scale, line shape and art from the first. Borrow grouping and sequencing from the second. Reclaim space from duplicated rows, disconnected captions and optical gaps first. Keep spacing meaningful between unlike groups. Recheck both the protected relationship and the anchor. For a split editorial title, reject a single-line shortcut when a stacked version fits and improves the reading position. On a dense utility screen, reject an oversized heading that displaces essential data.

Use [compare](COMPARE.md) with `--selector` for the lead and `--anchor` for the next element, placing the baseline first. Check changes in line count, per-line widths, text size, anchor position and visibility at each width. If the CLI is unavailable, inspect equivalent browser geometry and screenshots. Check both sides of a changed breakpoint and ensure the identity survives font fallback, longer copy, text resizing and the smallest supported width. Inspect tap targets and keyboard focus after regrouping. Avoid forced line breaks that clip or lose meaning in other languages.

Apply the chosen composition to the source when authorized. Reopen the result without exploratory styles. Compare its actual rendering to the chosen version. Correct any regression before reporting. Briefly explain the preserved relationship, the rejected compromise and the result on a specific viewport. Distinguish visual judgment from measurements and disclose missing checks.
