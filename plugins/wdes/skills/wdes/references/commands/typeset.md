# Typography, reading order and line wrapping

Read the actual headline, longest translated action and a dense paragraph or table row at normal zoom. Identify what a reader must recognize first and which items they compare. Inspect the rendered font, loaded weights, fallback metrics and existing type roles. UI-004, UI-006.

## Choose the smallest effective change

- **Hierarchy.** If a section title looks like another field label, try the existing subheading role and give it space above. Keep the semantic heading level appropriate to the document. A11Y-001.
- **Editorial titles.** Compare an expressive two-line mobile headline with a single line at the same viewport. In one 390 × 844 comparison, the opening paragraph moved from 820 px to 722 px down the page. Read both covers at normal size. The pause between two words can carry the magazine's identity even when both words fit on one line. Weigh that effect against the extra scrolling needed to start reading.
- **Reading.** If readers lose their place across a wide article, constrain the prose column before increasing weight. Let diagrams break out. Compare line height on a paragraph with real punctuation and accents. Avoid manual line breaks that only work in one language.
- **Scanning.** In a ledger, align amounts to the end and compare tabular figures if the font supports them. Keep signs and units readable. Preserve locale formatting and let descriptions wrap independently. UX-013.
- **Controls.** If a two-line button clips, inspect fixed height and padding before shrinking its text. Check neighboring buttons with the same variant.

Use `$wdes live typeset` to compare two widths or two line heights on one element. Restore **Original** after preview. Leave product files unchanged during comparison.

## Verify in place

Use [`$wdes compare`](../workflows/COMPARE.md) to follow the same paragraph across adjacent widths. Inspect line positions, short final lines, drop caps and the gap between columns. A change in line count can be intentional when a second column appears. Explain what the reader gains and confirm the text still flows in order.

Compare fallback and loaded text, 200% text resizing and WCAG text spacing overrides. Check for clipped accents, hidden actions and broken associations across wraps. Show the hardest line before and after and identify the role you changed. A11Y-009, A11Y-010, UI-014.
