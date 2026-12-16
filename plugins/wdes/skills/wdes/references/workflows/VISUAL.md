# Compare a page with a design frame

Use `$wdes visual` to locate visible changes in one viewport. Agree on the state, content, theme and fonts first. A change in pixel count can come from a different font renderer or new copy. Open the images before deciding whether the design needs a fix.

## Reproduce a comparison locally

With `wdes-native`, Node.js, Playwright and Chromium installed, run these commands at the WDES repository root. The first command captures the Live demo twice. The second reuses its screenshot like a Figma PNG export. Choose fresh output directories on subsequent runs.

```sh
wdes-native visual --reference plugins/wdes/skills/wdes/assets/live.html --page plugins/wdes/skills/wdes/assets/live.html --viewport 390x844 --tolerance 1 --out demo-reference
wdes-native visual --reference demo-reference/reference.png --page plugins/wdes/skills/wdes/assets/live.html --tolerance 1 --out demo-review
```

Open `demo-review/index.html`, then try a changed copy of the page. For desktop, repeat at 1280×800. If required, point `WDES_CHROMIUM` at a compatible browser executable and `NODE_PATH` at the directory containing Playwright.

## Use a Figma reference

Export one frame at **1× PNG** into the project, including the desired background. For example, compare a 390×844 frame with the same viewport of a trusted local development server.

```sh
wdes-native visual --project . --reference design/checkout.png --page http://127.0.0.1:3000/checkout --viewport 390x844 --tolerance 2 --max-change 0.5 --out checkout-review
```

Alternatively, copy the link to the selected frame. Supply a [Figma personal access token](https://developers.figma.com/docs/rest-api/personal-access-tokens/) with `file_content:read` through the process environment as `FIGMA_TOKEN`. Keep it out of arguments, project files and CI. Replace the sample link with the real frame link.

```sh
wdes-native visual --figma 'https://www.figma.com/design/FILEKEY/Design?node-id=12-34' --page checkout.html --out frame-review
```

The export process requests the [Figma image endpoint](https://developers.figma.com/docs/rest-api/file-endpoints/) for that file and numeric node at scale 1. It downloads the signed PNG separately without the token. The capture process runs without `FIGMA_TOKEN`. Use a local export when offline, rate limited or working with a different link format.

## Read the result

The offline HTML report defaults to English. Pass `--lang tr` for Turkish labels, decimal commas and percentages. The flag leaves the source page, measured values, exit status and JSON format unchanged.

- Choose project-relative files or loopback pages without credentials. Bundle assets in the project or serve them from the same local origin. Use final URLs and read-only requests. Redirects, WebSockets and requests other than GET and HEAD stop capture. Use trusted fixtures with test data. Each page runs scripts in a fresh Chromium context, using a light theme, reduced motion and one device pixel per CSS pixel.
- The viewport starts at the top of the page. HTML references default to 1280×800. PNG references set the viewport unless supplied explicitly. A size mismatch stops the run without resizing the image. Each side is limited to 4096 pixels and the total to 12 megapixels. Use a static PNG up to 48 MiB. Transparent pixels are composited on white.
- Open `index.html` alongside `reference.png`, `actual.png` and `changes.png`. The map highlights a pixel when any absolute RGB channel difference exceeds `--tolerance` (0–255, default 0). Review the strongest changes at full size. Keep reports private if the screen or design contains sensitive data.
- Standard output and `result.json` include dimensions, reference type, tolerance, `changedPixels`, `totalPixels`, `changedPercent`, `maxChange` and `exceeded`. A completed comparison returns 0. Exceeding an optional `--max-change` percentage returns 1 and keeps the report. Invalid input or capture failure returns 2. The output directory must be new and its parent must exist.

## Review a pull request

The **Visual review** GitHub Actions job compares the PR base and head versions of the Live demo and settings fixture at 390×844 and 1280×800. It uses a tolerance of one RGB level to filter browser rounding. The summary shows counts and percentages. Download and extract the `visual-review` artifact, then open each report locally. The job uses read-only repository access, runs without Figma credentials and leaves visual changes for human review. The examples cover these two fixtures only. Add a matching base and head fixture to the workflow for other surfaces.
