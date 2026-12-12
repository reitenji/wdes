# Art direction for an existing or proposed page

For a trusted static page use [Refine](REFINE.md) to render candidates, inspect the blind previews and evaluate the task at multiple widths. Use the steps below for custom direction, including when preset candidates miss the purpose of the page.

Use this workflow for page-level visual work. Complete the choice yourself within the authorized scope. Keep exploratory files outside the deliverable. For a review, use temporary browser styles or existing variants and leave source untouched.

## Read the page before changing it

Look at the first screen and the whole composition on a real narrow and wide viewport, with the fonts loaded. Read the words. Identify the audience, the first thing they need to recognize, and the next thing they need to reach. Pick a specific element as that second anchor. Record where it starts and whether the whole control or a complete line of text is visible.

Find a relationship worth protecting. It might be a pause between contrasting type styles, the relative size of an object and its caption, or the repeated alignment that lets people compare a dozen values. Trace it to the existing typography, art, color and content. For a new page, propose a relationship grounded in the supplied material. Choose one primary visual gesture and one quieter echo elsewhere. Give the remaining elements a clear supporting role.

Write a short working constraint before exploring, for example “Keep the change of voice across two lines and let the reader see the opening sentence earlier.” Keep this intent through mobile reflow. Requested changes, content integrity, usability and accessibility take priority.

## Run the reading test

Trace the decision in DOM order before optimizing the first screen. List what a person must know before acting. Read up to the button and stop. If a price, selected option, consequence or instruction needed to confirm the action comes later, restore that information before the action in the visual and keyboard sequence. An opening action such as “Show details” can precede the details. An acknowledgement such as “I understand” follows the content it confirms. A visible button still fails this test if reaching it skips essential facts.

When a diagram changes scale, read its smallest useful label at the rendered size, especially as a tablet switches to columns. For SVG text, multiply the computed font size by the length of the vertical basis vector from `getScreenCTM()` using `Math.hypot(matrix.c, matrix.d)`. Also inspect paths and raster labels visually. Give the drawing more space or stack the columns when numbers become hard to read. A preserved SVG file alone says nothing about the displayed label size.

Read the lead aloud and mark the smallest units of meaning. Include the short supporting line people actually need to act. Examples include a name with a qualifier, a determiner with its noun, a number with its unit and a label with its value. Mark where a pause would change the meaning. Check where the last words land at real phone and desktop widths.

- **Test the plain reading first.** In a temporary view remove discretionary breaks, isolated accents and forced casing. Give a short name enough room to read in one breath. Try a wider text column or a modestly smaller display size before allowing it to fragment. Keep the stronger typographic contrast where the language or an existing editorial treatment calls for it.
- **Compare actual line endings.** Inspect the rendered words, including text split by inline markup. Use [wrap trials](COMPARE.md) or equivalent browser overrides on short titles and supporting sentences. Test natural flow, `pretty` and `balance` with identical size and spacing. Read each version aloud again. Even widths can still separate a phrase. Prefer the clearest grouping. Try adjusting the measure or grouping a short phrase with a wrapping inline block when necessary. Allow it to reflow under enlargement and translation. Avoid global no-wrap, hard-coded breaks and shrinking body text.
- **Read across the page.** Point to the subject, its caption and the decisive fact or choice in turn. If the eye has to backtrack, bring them together. Identify the single comparison people make most often. Align like values and units on a shared edge with tabular figures where helpful. Keep exceptions recognizable and totals distinct. Check how the last item reads in an incomplete grid.

Apply this test to both compositions. Keep a clear reading path even when the expressive version wins.

## Build two competing compositions

Render both at the **same** sizes with the actual content. Change the allocation of space between elements, the alignment or the ordering of supporting information. A different accent or a slightly different font size alone is insufficient. Use reversible browser overrides, temporary copies with intact asset paths or an existing component preview. Keep private captures local.

1. **Lead with character.** Push the defining relationship until the page reads clearly at a glance. Let the distinctive shape carry the composition. Align type to a meaningful edge in the art or the information. Match the optical edges of the visible glyphs and drawing, accounting for side bearings, transparent margins and italic overhang.
2. **Lead with the task.** Recompose the surrounding material so the next useful content arrives sooner or reads more easily. Combine related supporting information, resolve ambiguous gaps, and remove redundant framing. Keep the same facts, controls, reading order and usable target sizes. Test the longest actual strings and a smaller device.

Choose the right emphasis for the work.

- **Editorial or cultural.** See the title and artwork as a pair. A short title intentionally split by voice, weight or style should retain its distinct lines on a phone. Preserve a prominent drawing or photograph and its caption. Fit the supporting text around them. Start with the existing type family. Try a fluid scale with a legible lower bound and inspect diacritics at tight leading. Keep metadata subordinate but readable. A lone tiny heading above large art loses the opening rhythm.
- **A product or object.** Show what differentiates it at a useful scale. Carry a material, contour, color or construction detail into the typography, spacing or interaction. Keep identity, price and selected option easy to relate to the action. Check the object in every selectable state. A decorative frame that competes with the subject costs clarity.
- **A working interface.** Put the strongest contrast on the values people compare or the state requiring attention. Test fixed digit widths, decimal or time alignment and the rhythm of repeated groups. Distinguish exceptions with a redundant cue. Keep identity in the functional structure, including the selected and empty states. Try the longest value beside the most urgent status.
- **Other surfaces.** Derive the priority from the visitor's actual decision. Preserve conventions where people need speed. Let the subject shape the composition where recognition matters.

**Test identity independently of line length.** For a single object, compare two settings of the same short name in the same space. Try a plain name and a second setting that echoes a distinctive detail of the object or wordmark through one meaningful word. Check the drawing, name and caption as a group. Put related attributes together along an edge of the artwork if that closes a gap in the reading order. Remove isolated decoration that contributes little. Give the purchase or selection controls a common alignment. Try a full-width choice when an inline label crowds the value.

## Test a product or local service

Read the task as a shopper or visitor. Name the fact that determines whether the offer works for them, such as the available time, total cost, portion size or pickup location. Find it at actual phone size before reading the headline. If it takes a search, give that fact optical priority and put it in the same reading group as its unit, relevant condition and action. Retain a quiet route through the alternatives. For sequential instructions, keep each number beside its step and preserve the sequence on mobile.

Render one alternative with the decision group on a contrasting surface and one with a continuous background and a strong typographic axis. Compare both with the illustration visible. Cover the illustration and the brand name. Check whether an existing material, gesture or shape still gives the page an identity at this size. A useful echo might be the shape of a list marker or the spacing of a rule. Use a single restrained motif. Avoid inventing product features, brand claims or controls. Keep the subject large enough to inspect and its details legible.

At the narrowest size, verify that the chosen option and the price or condition still read as one decision. Check selected, unavailable and reset states where they exist. Keep required information above a commitment even when that puts the control below the fold.

## Test what belongs together

- **A service in progress.** Pair the current state with the next time or step. Try a version where the timeline begins before the large artwork. Read the status without scanning past a poster. For a reversible bookmark, also test an earlier action. For a pause, confirmation or change, read the affected state and consequence first.
- **An object for sale.** Compare the largest useful view of the object with a tighter crop of empty background. Keep dimensions, material and price easy to compare. Try a single-line name when it still reads at a comfortable size. Keep a deliberate second line if the name has a natural change of emphasis. Neither a compact heading nor a taller one is a goal in itself.
- **A diagram or instrument.** Keep the drawing, key values and explanatory line in one visual group. Check whether the caption could be mistaken for the next section. Read the current value, understand the proposed change, then operate it. Check again after the state changes. Avoid a button between a diagram and the sentence that explains it.
- **A recognizable identity.** Sketch one small mark derived from a specific detail in the subject. Test it in the masthead against a type-only signature at phone size. Keep it only if it remains legible and helps recognition without displacing the task. A generic icon beside every action adds little. Keep decorative marks out of the accessible name.

When a reviewer prefers an alternative, identify a comparable page where the opposite treatment worked. Isolate one plausible explanation and try a reversible variation. An overall choice gives no direct evidence about type, character or clarity separately. Use [Feedback](FEEDBACK.md) to compare variants without mixing personal taste and automated checks.

## Challenge the strongest candidate

Before committing to one version, inspect it without the rationale you used to create it. Try to find a plausible misreading and a visual detail that could belong to any unrelated project. Revise the composition to address those specific weaknesses. Compare again at both sizes. Keep an existing strength when the experiment adds noise.

**On an expressive surface, design the relationship between lettering and subject.** Trace the dominant direction, contour, negative space or cadence in the image. Sketch how a word, initial or punctuation mark could answer that exact feature. Try a change of baseline, alignment, proportion or countershape that would make sense only alongside this art. Preserve the legibility of accents and numerals. Check whether a caption or secondary title has the same weight as the lead. Step down one of the competing voices. Remove any shadow, frame or texture that merely adds another outline. Use the boundary of the composition to connect the next section.

**On an operational surface, force a decision under an exception.** Find an item whose current value, status or availability differs from the normal case. Read the row from the primary comparison column at a glance, then from the exception itself. If either path still invites a wrong decision, make the current value unmistakable, visually demote any superseded one and retain the explanation nearby. Preserve the accessible meaning. Avoid relying on color alone. Model the most important lookup as a recognizable, consistently placed typographic unit. Check repeated single digits, long names, missing values and changed states. One high-priority exception can matter more than the number of rows in view.

**On every surface, inspect normal and quiet states.** Compare with and without focus, hover and long values. Check that only meaningful changes alter the primary hierarchy. Preserve focus indicators and test the settled state after interactions.

Inspect the smallest rendered text in each layout, including short status marks, badges, units and legends. At normal text size, investigate anything below 12 CSS pixels, including inherited sizes. Try a larger role or simplify nearby framing before compressing letter spacing. This is a review trigger, not a universal accessibility cutoff. Check adjacent glyphs, badge gaps and focus outlines at 320 CSS pixels. Separately try doubled text size and increased letter, word and line spacing. Check the chosen state and the longest label again.

**Check the last few pixels.** At the smallest supported width also test a short screen, for example 320 × 700. When a primary control straddles the fold, measure its bottom edge including focus. Try recovering the missing space from redundant gaps or disconnected labels. Keep type and targets usable. A clearly scrollable layout is preferable to sacrificing essential context. Compare with the uninterrupted layout before choosing.

## Decide, combine and verify

During the final layout comparison include [text resizing and spacing trials](COMPARE.md#test-text-resizing-and-spacing) with `--text-stress` or equivalent browser overrides. Check each result independently. If text disappears or a control clips, correct the responsible constraint and verify again at the original size too.

View the captures at normal size and then as thumbnails. Cover the brand name. Check whether the subject and intended character are still recognizable. Read one full paragraph or complete the real primary interaction. Prefer the version that keeps the defining relationship **and** improves the task. Fewer warnings, less scrolling and larger type are each insufficient on their own.

If the stronger composition pushes the anchor away or the faster version loses character, **render a third composition**. Keep the distinctive scale, line shape and art from the first. Borrow grouping and sequencing from the second. Reclaim space from duplicated rows, disconnected captions and optical gaps first. Keep spacing meaningful between unlike groups. Recheck both the protected relationship and the anchor. For a split editorial title, reject a single-line shortcut when a stacked version fits and improves the reading position. On a dense utility screen, reject an oversized heading that displaces essential data.

Use [compare](COMPARE.md) with `--selector` for the lead and `--anchor` for the next element, placing the baseline first. Check changes in line count, per-line widths, text size, anchor position and visibility at each width. If the CLI is unavailable, inspect equivalent browser geometry and screenshots. Check both sides of a changed breakpoint and ensure the identity survives font fallback, longer copy, text resizing and the smallest supported width. Inspect tap targets and keyboard focus after regrouping. Avoid forced line breaks that clip or lose meaning in other languages.

Apply the chosen composition to the source when authorized. Reopen the result without exploratory styles. Compare its actual rendering to the chosen version. Correct any regression before reporting. Briefly explain the preserved relationship, the rejected compromise and the result on a specific viewport. Distinguish visual judgment from measurements and disclose missing checks.
