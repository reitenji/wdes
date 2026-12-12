# Typography, reading order and line wrapping

Read the actual headline, longest translated action and a dense paragraph or table row at normal zoom. Identify what a reader must recognize first and which items they compare. Inspect the rendered font, loaded weights, fallback metrics and existing type roles. UI-004, UI-006.

Run the [reading test](../workflows/DIRECTION.md#run-the-reading-test). Use Live's Wrap tab or `compare --selector … --wraps` to check the same phrase under different line breaks. Inspect words on both sides of each break in the browser. Measurements alone cannot tell which words belong together.

## Choose the smallest effective change

- **Hierarchy.** If a section title looks like another field label, try the existing subheading role and give it space above. Keep the semantic heading level appropriate to the document. A11Y-001.
- **Editorial titles.** Follow the [art direction workflow](../workflows/DIRECTION.md). Look for a composed silhouette, such as a roman line over an italic response. On an illustrated cover preserve that relationship on mobile. Recover vertical space by aligning credits, tightening optical gaps and simplifying the masthead around it. Keep the deck and illustration readable. Derive sizing from the actual words and available width in each script.
- **Reading.** If readers lose their place across a wide article, constrain the prose column before increasing weight. Let diagrams break out. Compare line height on a paragraph with real punctuation and accents. Avoid manual line breaks that only work in one language.
- **Scanning.** In a ledger, align amounts to the end and compare tabular figures if the font supports them. Compare a normal record to a correction. Give the effective value sufficient emphasis to prevent a mistaken reading from the value column alone. Keep signs and units readable. Preserve locale formatting and let descriptions wrap independently. UX-013.
- **Controls.** If a two-line button clips, inspect fixed height and padding before shrinking its text. Check neighboring buttons with the same variant.

Use `$wdes live typeset` to compare two widths or two line heights on one element. Restore **Original** after preview. Leave product files unchanged during comparison.

## Verify in place

Use [`$wdes compare`](../workflows/COMPARE.md) with a title selector and a reading or action anchor. Check measured line widths and character counts. Inspect the actual shortest and longest lines, accents, drop caps and gaps between columns. Use rendered ranges for proportional faces. Average glyph width can misrepresent a column. A change in line count can be intentional when a second column appears. Explain what the reader gains and confirm the text still flows in order.

Compare fallback and loaded text, 200% text resizing and WCAG text spacing overrides. Check for clipped accents, hidden actions and broken associations across wraps. Show the hardest line before and after and identify the role you changed. A11Y-009, A11Y-010, UI-014.
