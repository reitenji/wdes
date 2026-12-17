# Preview a design before implementation

Use this when someone wants to see options or carry a review to another device. Produce a single local HTML file. Keep the target repository unchanged. For a conversation on a running page, use [Live](LIVE.md). For a working prototype with scripts, network calls or real form controls, use a separate authorized prototype or the actual project.

## Try the tool

For `$wdes preview demo`, open or link [the offline review](../../assets/preview.html) directly. No setup or server is necessary. Its fictional examples share the same information between designs. Find the changed platform for Bern, the museum’s final entry time or the amount left after payments. Change the design below the work, try the phone width and switch languages. **Copy brief** prepares a local prompt for the current choice. The user decides whether to send it.

## Design for the brief

Read the [design judgment guide](CRAFT.md). For an existing screen inspect the actual rendered page, its content and the closest local components. If a screenshot or project is missing and that changes the decision, ask for the missing view. Use safe sample data for sensitive fields. Never include secrets or real personal records in a shareable file.

1. Name a decision the visitor makes. Use the same representative data, hardest label and important state throughout. Preserve proven product conventions. Recreate a baseline only if you have seen it. Label a reconstruction as such.
2. Give each design a different answer to that decision. For a repair queue, one useful version keeps all machines aligned by waiting time. Another starts with the blocked job, its cause and the next qualified technician. Changing only the palette would miss the comparison. Match the requested number of directions.
3. Make each option specific enough to implement. Set the type scale, hierarchy, spacing, alignment, layout changes and state cues. Use an illustration, diagram or motion only when it explains the subject. Test long labels and keep the primary state clear without animation. Avoid interchangeable hero blocks, decorative metrics and filler copy.
4. Write a short reason in the user’s language explaining what the reader gains or gives up. Use a new directory for intermediate work outside the project. Render and check both narrow and wide compositions before showing the result.

## Make the review

Write UTF-8 JSON with `title` (up to 80 characters), optional `lang` (default `en`) and one to four `variants`. Each needs a unique `name` (40 characters), `reason` (250 characters) and `concept`. Here is a small runnable example using the same service decision twice.

```json
{
  "title": "Workshop queue",
  "lang": "en",
  "variants": [
    {
      "name": "Waiting time",
      "reason": "A dispatcher can compare waits across the two jobs.",
      "concept": {
        "html": "<main><h1>Workshop</h1><p><strong>48 min</strong> Press 02 · Jammed</p><p><strong>12 min</strong> Mill 03 · Inspection</p><small>Alex can clear the jam.</small></main>",
        "css": "main{padding:6vw;color:#102524}h1{font-size:clamp(2rem,7vw,5rem)}p{display:grid;grid-template-columns:5em 1fr;border-top:1px solid;padding-top:1em;font-size:clamp(1rem,3vw,2rem)}"
      }
    },
    {
      "name": "Blocked job",
      "reason": "The jam and the technician are together. Comparing all waits takes a second glance.",
      "concept": {
        "html": "<main><h1>Press 02</h1><strong>Jammed · 48 min</strong><p>Alex can clear the jam.</p><hr><small>Mill 03 · Inspection · 12 min</small></main>",
        "css": "body{background:#152424;color:white}main{padding:6vw;font-size:clamp(1rem,3vw,2rem)}h1{font-size:clamp(3rem,11vw,7rem);margin:0 0 .25em}strong{color:#ffd777}hr{margin-block:2em;border:0;border-top:1px solid #96b2ae}"
      }
    }
  ]
}
```

Run Node.js 20+ with absolute paths when the skill and project differ. No npm install is needed. The input limit is 512 KiB and the output path must be new.

```sh
node "<skill-dir>/scripts/preview.cjs" --input designs.json --out review.html
```

Open `review.html`. Compare the variants and confirm the key fact is visible and accurate in each. **Phone** limits the frame to 390 CSS pixels. **Fit** uses the available width. On small screens use the available width. The language switch translates the controls. Custom designs retain their supplied copy. The result includes the designs themselves, so review it for private content before sharing. Deliver the file, a recommendation tied to something you saw and any unchecked states. If Node is unavailable, make a standalone local sketch using the host’s tools when possible and explain how it was checked.

## Concept format

Each `concept` has exactly two strings, `html` and `css`. Use a balanced HTML fragment, quoted attributes and plain CSS. The preview uses a sandboxed frame with a separate origin. Source files never receive this markup.

- Use headings, sections, paragraphs, lists, tables, figures and basic inline SVG geometry. Use `class` for styling, `lang` or `dir` for language, and `details` with `summary` for disclosure. Close non-void HTML tags explicitly.
- Media and container queries, grids, local font stacks, gradients, transforms and keyframes work. Include a legible static state. The frame disables animations and transitions under reduced motion.
- Omit scripts, event handlers, style attributes, documents, links, forms, images, embedded fonts and external resources. CSS comments, imports, escapes and URLs are rejected. See the [exact permitted elements and attributes](../../scripts/concept.cjs).
- For product photography or a real interaction, keep it visible in the original page via an in-place Live style trial or test the change in the project when authorized. A concept alone cannot verify the interaction.

For follow-ups, retain the last accepted parts, update the affected design and save a fresh review. If the user requests implementation, translate the selected direction into the real components and verify their behavior. Never paste a demo document into the product.
