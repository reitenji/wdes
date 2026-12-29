# Studio · a library of design references

When asked to create an original design, start with [the actual product and requested scope](DIRECTION.md#choose-the-scope). Consult this library afterwards for a specific question about structure, type, spacing or behavior. A profile match returns the same reference for many briefs. The assistant makes the product-specific design. Deliver that work through [Preview](PREVIEW.md), [Live](LIVE.md) or the project itself.

Start with one decision the visitor must make. Read the actual copy, available art, audience, state transitions and the existing component system. For a new product with no assets, distinguish sample content from facts. A booking calendar, comparison table and essay deserve different reading sequences.

## Select only the relevant material

1. Choose a product from [the bilingual catalog](../studio/products.json). If the CLI is available, use `wdes-native studio "appointment booking"` for JSON or `wdes-native studio --list` for IDs. `--lang tr` selects Turkish notes. Either language works in the query.
2. Inspect the suggested profile and the matched terms. Keywords are a local heuristic. A tie or a fallback calls for judgment. Identify the goal of the current screen. A store's payment step may fit `checkout` better than `commerce`. Set `--profile checkout` explicitly in that case. For a focused copy, bug or contrast request, skip system generation.
3. [Research the open decision](../commands/reference.md#research-the-open-decision) before adopting the suggested composition. Use `research.style` for character, `research.screen` for layout and `research.flow` for state changes. The assistant inspects the evidence and makes the recommendation. Studio supplies questions offline. Without the CLI, read `en.research` or `tr.research` on the matching catalog entry.
4. Compare the proposed composition, signature and type with what you found. Keep the project's design decisions and token names. Override a preset when the content or a real state contradicts it. In `DESIGN.md` the questions are prompts for review. Approved choices belong in the project's existing design notes when updates are requested.

## Compare on real content

Use Studio for system exploration. Its fixed sample screens cannot demonstrate how a new product handles its own data. For a realistic example, [build around actual material](PREVIEW.md#work-from-real-material) and deliver the resulting view directly. Generate the workshop only if the user wants an interactive system or the work needs a reusable artifact. Give every export a new output directory.

```sh
wdes-native studio "randevu" --lang tr --direction signature --out preview
wdes-native studio --profile dashboard --density compact --accent "#2855a0" --out dashboard
```

Open `index.html` locally. The examples are fictitious. Change the product, compare three compositions, try the primary control, switch theme and inspect phone width. The initial CLI export includes `DESIGN.md`, `tokens.css` and `system.json`. A browser export downloads the current selection separately. Both themes are in the CSS. Set `data-wdes-theme="dark"` on the root for dark tokens. Test actual foreground pairs in context, including hover, disabled and focus states.

- **Signature** starts from the product's characteristic detail. Make it do useful work, such as distinguishing a selectable item or anchoring a caption.
- **Focus** gives priority to the decision and its constraints. Keep the label, amount, unit, condition and consequence together. Try this for dense workflows.
- **Story** introduces the subject through a meaningful example or illustration. Use it when the visitor needs context before acting. Keep the next useful fact in reach on a phone.

Build alternatives with the actual project content, using available photographs, genuine product views, data or an original illustration as appropriate. Check that the defining detail is still recognizable without the logo. On a text-led surface, let typography and structure carry the identity. Repeating the sample illustration-and-copy layout across unrelated pages defeats the purpose of the exercise.

## Test the decision

Choose the closest task below. Use the project's own constraints, language and data. In a prototype, label invented content and keep actions local. A sample demonstrates one decision within a product. The profile notes describe the broader flow.

| Task | What should carry the design | Test that can disprove the choice |
|---|---|---|
| Compare a trend | A labeled series and the records behind it | Change period, sort the records and check the sum. Sorting must preserve time order on the plot. |
| Choose a product or dish | Recognizable shape, size or ingredients beside a stable price column | Switch variants and inspect the full object, amount and constraints. Include an unavailable or restricted choice when the product has one. |
| Book, attend or pay | Availability, local time, extra charges and final selection | Change one condition after choosing. Check the new summary, recover from an unavailable slot and make sure a stale confirmation cannot survive. |
| Find a place or service | Location, access, eligibility and cost | Compare two results on a phone. Trace each marker or instruction to a named result without relying on color. |
| Learn or troubleshoot | A worked example, expected result and next step | Try a wrong answer or a failed step. Use only the keyboard to make a correction and find the result. |
| Read or evaluate creative work | An opening passage or a specific work with attribution | Read the first paragraph or identify the creator's contribution. Compare line endings, crop and caption on both sides of the layout change. |

For an image-led task, try to find a specific work in the smallest previews. Keep the feature that distinguishes it from its neighbors. Then read its caption and find the control for a closer look. Give that control a recognizable shape near the work and check its contrast over the lightest and darkest selections. Return to the same work after closing. If the image already fills the phone, verify that a closer look reveals more detail.

Compare at the same width, theme, text size and state. Try the longest translation, enlarge text to 200% and move through the controls in order. Inspect the actual selected, focused and disabled colors against their backgrounds. Check that zoom and long labels allow reflow. A chart needs a text equivalent. A decorative drawing can stay silent when the adjacent content tells the full story.

Record the first failed interaction and repeat it after the fix. For visual judgment, hide version labels, state the preference and name one tradeoff. Report measured outcomes separately from taste and from automated rule findings. A clean scan cannot establish visual quality or accessibility conformance.

## Carry the choice into the project

Use semantic aliases to map exported values to existing components. Inspect overrides for the current page. Reuse its native states and preserve the current locale, including long labels and number formats. For a trusted static HTML page, run a reversible trial with a Studio export.

```sh
wdes-native refine --project . --page index.html --system preview/system.json --out trial
```

This tries the selected identity, accent, heading family and weight, control radius, grouped spacing and transition duration. An explicit motion setting wins. Layout remains content-dependent. The preview is a reference. The command does not inject sample markup, entire palettes or an entire dark theme. It recomputes the recipe locally and rejects mismatched files. Read the selected CSS and evidence. A partial candidate can win when the full treatment regresses. Follow [Refine](REFINE.md) for applying and undoing authorized edits.

Finish with the [art direction check](DIRECTION.md) and a real task. Test an unavailable option, mistaken input or empty result and a recovery path. Compare keyboard and pointer behavior. Use [blind comparison](COMPARE.md) for subjective judgments. Report a preference as a preference, along with the actual browser checks and any limitations.
