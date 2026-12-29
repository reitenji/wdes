// Embedded by the native CLI. Export and rendering run in separate processes.
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

async function download(url, options, limit, stage) {
  const response = await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(25000) });
  if (!response.ok || !response.body) throw Error(stage + ' failed (HTTP ' + response.status + ')');
  const chunks = [];
  let bytes = 0;
  for await (const chunk of response.body) {
    bytes += chunk.length;
    if (bytes > limit) throw Error(stage + ' exceeds the size limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function exportFrame({ key, id, out }) {
  const endpoint = new URL('https://api.figma.com/v1/images/' + key);
  endpoint.search = new URLSearchParams({ ids: id, format: 'png', scale: '1', use_absolute_bounds: 'true' });
  const meta = await download(endpoint, { headers: { 'X-Figma-Token': process.env.FIGMA_TOKEN } },
    1024 * 1024, 'Frame lookup');
  const render = JSON.parse(meta.toString('utf8')).images?.[id];
  if (!render) throw Error('No image returned. Check the frame and file access.');
  const url = new URL(render);
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !/\.(figma\.com|amazonaws\.com)$/.test(url.hostname)) throw Error('Unexpected image host');
  // The returned URL is already signed. Never forward the personal token.
  const bytes = await download(url, {}, 48 * 1024 * 1024, 'Frame download');
  fs.writeFileSync(out, bytes, { flag: 'wx' });
}

const projectRoot = fs.realpathSync.native(process.cwd());
function allowed(request, source) {
  if (source.protocol !== 'file:') return !request.username && !request.password &&
    request.protocol === source.protocol && request.origin === source.origin;
  if (request.protocol !== 'file:') return false;
  const relative = path.relative(projectRoot, fs.realpathSync.native(fileURLToPath(request)));
  return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
}

async function capture({ pages, viewport }) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ executablePath: process.env.WDES_CHROMIUM || undefined });
  try {
    for (const { url, out } of pages) {
      const source = new URL(url);
      const context = await browser.newContext({
        viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', colorScheme: 'light', serviceWorkers: 'block',
        offline: source.protocol === 'file:', acceptDownloads: false,
      });
      let blocked = false;
      await context.route('**/*', async route => {
        const request = route.request();
        try {
          if (['GET', 'HEAD'].includes(request.method()) && allowed(new URL(request.url()), source)) {
            if (source.protocol === 'file:') return await route.continue();
            // Playwright routing only intercepts the first hop of a redirect.
            const response = await route.fetch({ maxRedirects: 0, timeout: 10000 });
            try {
              if (response.status() < 300 || response.status() >= 400)
                return await route.fulfill({ response });
            } finally {
              await response.dispose();
            }
          }
        } catch { /* fail closed without exposing request details */ }
        blocked = true;
        await route.abort().catch(() => {});
      });
      await context.routeWebSocket(/.*/, socket => {
        blocked = true;
        return socket.close();
      });
      const page = await context.newPage();
      const checkLocation = () => {
        if (blocked || !allowed(new URL(page.url()), source))
          throw Error('Bundle all assets inside the project or serve them from one local origin.');
      };
      page.setDefaultTimeout(15000);
      try {
        const response = await page.goto(url);
        if (response && !response.ok()) throw Error('Page load failed');
        checkLocation();
        await page.evaluate(async () => {
          await document.fonts.ready;
          for (const animation of document.getAnimations()) {
            if (Number.isFinite(animation.effect?.getComputedTiming().endTime) && animation.playbackRate)
              animation.finish();
            else {
              animation.pause();
              animation.currentTime = 0;
            }
          }
        });
        checkLocation();
        const png = await page.screenshot({ type: 'png', caret: 'hide', scale: 'css' });
        checkLocation();
        fs.writeFileSync(out, png, { flag: 'wx' });
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}

module.exports = { exportFrame };
if (!module.parent) {
  const config = JSON.parse(fs.readFileSync(0, 'utf8'));
  const task = config.figma ? exportFrame(config.figma) : capture(config);
  task.catch(error => {
    // Avoid leaking signed URLs, request headers or page data into command logs.
    const message = String(error.message).split('\n')[0];
    if (/^(Frame (lookup|download) (failed \(HTTP \d+\)|exceeds the size limit)|No image returned\. Check the frame and file access\.|Unexpected image host|Bundle all assets inside the project or serve them from one local origin\.)$/.test(message))
      console.error(message);
    else console.error(config.figma ? 'Figma export failed. Check access and connectivity.' :
      'Local capture failed. Check the page, Node.js and Playwright Chromium.');
    process.exitCode = 1;
  });
}
