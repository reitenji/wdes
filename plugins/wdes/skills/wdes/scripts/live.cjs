'use strict';

const fs = require('node:fs');
const { fileURLToPath } = require('node:url');
const { setTimeout: sleep } = require('node:timers/promises');

const allowed = new Set([
  'font-family', 'font-variant-numeric', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
  'word-spacing', 'text-align', 'text-wrap', 'text-wrap-style', 'text-transform', 'max-width',
  'min-height', 'min-width', 'padding', 'padding-block', 'padding-inline',
  'margin', 'margin-block', 'margin-inline', 'gap', 'row-gap', 'column-gap',
  'color', 'background-color', 'border-color', 'border-width', 'border-radius',
  'box-shadow', 'outline-color', 'outline-width', 'outline-offset',
  'border-style', 'box-sizing', 'display', 'align-items', 'justify-content',
  'grid-template-columns', 'grid-column', 'flex-wrap', 'flex-direction', 'flex-basis',
]);

// Only the declaration map can touch the original nodes. Structural concepts
// are separate sandbox documents and are never candidates for a source edit.
const loadImages = typeof conceptImages === 'function' ? conceptImages : require('./concept.cjs').loadImages;

function parseVariants(text, images) {
  const { selector, variants = [], requestId, message, lang } = JSON.parse(text);
  if (message !== undefined && (!requestId || typeof message !== 'string' ||
      !message.trim() || message.length > 1200)) throw Error('Invalid assistant response.');
  if (requestId !== undefined && (typeof requestId !== 'string' || !/^[a-f0-9]{32}$/.test(requestId))) {
    throw Error('Invalid design request.');
  }
  function validateStyles(styles) {
    if (!styles || typeof styles !== 'object' || Array.isArray(styles) || !Object.keys(styles).length) {
      throw Error('Expected a non-empty style map.');
    }
    for (const [key, value] of Object.entries(styles)) {
      if (!allowed.has(key) || typeof value !== 'string' || !value.trim() ||
          (key === 'display' && !['block', 'flex', 'inline-flex', 'grid'].includes(value)) ||
          value.length > 160 || /[^a-zA-Z0-9#(),.+% */_-]|url\s*\(|\/\*/i.test(value)) {
        throw Error('Use supported properties and plain CSS values.');
      }
    }
  }
  if (typeof selector !== 'string' || !selector.trim() || selector.length > 512 ||
      !Array.isArray(variants) || (!variants.length && !message) || variants.length > 4) {
    throw Error('Provide a selector and one to four alternatives.');
  }
  const names = new Set(['original', 'choose']);
  return { selector, ...(requestId && { requestId }), ...(message && { message: message.trim() }),
    variants: variants.map(({ name, styles, parts, concept }) => {
    if (typeof name !== 'string' || !name.trim() || name.length > 40 ||
        names.has(name.trim().toLowerCase())) {
      throw Error('Each alternative needs a distinct short name.');
    }
    names.add(name.trim().toLowerCase());
    if (concept !== undefined) {
      if (styles !== undefined || parts !== undefined) throw Error('Keep concepts separate from style edits.');
      const compile = typeof conceptDocument === 'function' ? conceptDocument : require('./concept.cjs');
      return { name: name.trim(), concept, srcdoc: compile(concept, lang, images) };
    }
    validateStyles(styles);
    const item = { name: name.trim(), styles };
    if (parts !== undefined) {
      if (!Array.isArray(parts) || !parts.length || parts.length > 64) throw Error('Invalid part count.');
      const paths = new Set();
      item.parts = parts.map(({ path, styles }) => {
        const steps = typeof path === 'string' ? path.split(' > ') : [];
        if (!steps.length || steps.length > 8 || paths.has(path) ||
            steps.some(step => !/^[a-z][a-z0-9-]{0,39}:nth-child\(([1-9]|1[0-9]|2[0-4])\)$/.test(step))) {
          throw Error('Use only paths from the selected component.');
        }
        paths.add(path);
        validateStyles(styles);
        return { path, styles };
      });
    }
    return item;
  }) };
}

function sameTarget(url, original) {
  const current = new URL(url);
  if (current.username || current.password) return false;
  if (original.protocol === 'file:') {
    return current.protocol === 'file:' && current.host === original.host &&
      current.pathname === original.pathname;
  }
  return current.origin === original.origin;
}

function revision(path) {
  const stat = fs.lstatSync(path, { throwIfNoEntry: false });
  if (!stat?.isFile()) return null;
  return { id: [stat.mtimeMs, stat.ctimeMs, stat.ino, stat.size].join('-'), size: stat.size };
}

// The function expressions come from the binary. Pass all runtime data separately.
async function attach(page, config, selector) {
  const tools = await page.evaluateHandle('({inspect: ' + config.scan + '\n, typography: ' +
    config.typography + '\n, mount: ' + config.panel + '\n, options: ' + config.options + '\n})');
  try {
    return await tools.evaluateHandle(({ inspect, typography, mount, options }, { session, selector, once, focus, compare, anchor, editing, preferences }) => {
      const scan = (node, design) => inspect(node, typography, design);
      if (selector && document.querySelectorAll(selector).length !== 1) {
        throw Error('The CSS selector must match exactly one element.');
      }
      if (once) {
        const node = selector ? document.querySelector(selector) : null;
        const sample = scan(node, focus === 'design');
        if (node && focus === 'design') sample.variants = options(node, focus, sample.selector, sample.context).variants;
        if (compare) {
          const root = document.scrollingElement || document.documentElement;
          sample.overflow = Math.max(0, root.scrollWidth - innerWidth);
          sample.documentHeight = root.scrollHeight;
          sample.documentWidth = root.scrollWidth;
          if (anchor) {
            const matches = document.querySelectorAll(anchor);
            if (matches.length !== 1 || matches[0] === document.querySelector(selector)) {
              throw Error('The anchor must match a single element distinct from the primary selection.');
            }
            const target = matches[0];
            const next = inspect(target);
            sample.anchor = {
              top: next.position.top, width: next.width, height: next.height,
              inViewport: next.inViewport, lines: next.lines, lineProfile: next.lineProfile,
              fontSize: next.styles['font-size'],
              visible: !!(next.width && next.height &&
                target.checkVisibility({ visibilityProperty: true, opacityProperty: true })),
            };
          }
          if (selector) {
            const page = scan(null);
            sample.page = { findings: page.findings, advice: page.advice };
          }
        }
        return sample;
      }
      const events = [];
      const panel = mount({ session, scan, selector, options, focus, editing, preferences, emit: event => events.push(event) });
      return { events, panel };
    }, { session: config.session, selector, once: config.once, focus: config.focus, compare: !!config.pages, anchor: config.anchor,
      editing: !!config.writeFile, preferences: config.preferences });
  } finally {
    await tools.dispose();
  }
}

function editorFor(config) {
  // The native runner embeds both scripts. Tests load the same modules directly.
  const make = typeof createLiveEditor === 'function' ? createLiveEditor : require('./live-write.cjs');
  return make(config, parseVariants, sameTarget);
}

async function inspect(page, config, emit) {
  const images = loadImages(config.images);
  const original = new URL(config.url);
  const file = original.protocol === 'file:' ? fileURLToPath(original) : null;
  let stamp = file && revision(file)?.id;
  const editor = config.writeFile && editorFor(config);
  let loaded = null;
  let handle;
  let initial = true;
  let generation = 0;
  let mounted = -1;
  page.on('framenavigated', frame => {
    if (frame === page.mainFrame() && !sameTarget(frame.url(), original)) {
      void page.close().catch(() => {});
    }
  });
  page.on('domcontentloaded', () => generation++);
  const response = await page.goto(config.url, { waitUntil: 'load' });
  if (response && !response.ok()) throw new Error('Page load failed (HTTP ' + response.status() + ').');
  if (!sameTarget(page.url(), original)) throw Error('The page left the local target.');
  if (config.once) {
    await page.evaluate(async comparing => {
      // Settle motion before measuring. Letting the screenshot finish animations
      // later would capture a different layout from the reported geometry.
      if (comparing) {
        for (const animation of document.getAnimations()) {
          if (Number.isFinite(animation.effect?.getComputedTiming().endTime) && animation.playbackRate) {
            animation.finish();
          } else {
            animation.pause();
            animation.currentTime = 0;
          }
        }
      }
      await document.fonts.ready;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, !!config.pages);
    const result = await attach(page, config, config.selector);
    emit(await result.jsonValue());
    return;
  }
  const connect = typeof createAssistant === 'function' ? createAssistant : require('./live-agent.cjs');
  // Only a local poll with --view can request pixels. The page receives neither
  // the capture nor its filesystem path. Keep only the latest pair in the private session.
  const agent = config.session && await connect(config.session, async () => {
    if (!sameTarget(page.url(), original)) throw Error('Target changed.');
    const size = await page.evaluate(() => ({
      width: Math.max(document.documentElement.scrollWidth, innerWidth),
      height: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight, innerHeight),
      scroll: [scrollX, scrollY],
    }));
    const width = Math.min(size.width, 4096);
    const height = Math.min(size.height, 14000, Math.floor(20000000 / width));
    const privateFields = 'body :is(input, textarea, [contenteditable], iframe)';
    const maskColor = '#495064';
    const png = await page.screenshot({
      fullPage: true, clip: { x: 0, y: 0, width, height }, scale: 'css', timeout: 8000,
      // A modal renders in the top layer, independently of its host.
      style: ':host([data-wdes-live]), [data-wdes-live] { visibility: hidden !important } ' +
        ':host([data-wdes-live]) dialog[open] { opacity: 0 !important } ' +
        // Chromium can round a mask one pixel away from the field on the first capture.
        `${privateFields} { outline: 2px solid ${maskColor} !important; outline-offset: -1px !important; border-radius: 0 !important }`,
      mask: [page.locator(privateFields + ':visible')],
      maskColor,
    });
    if (!sameTarget(page.url(), original)) throw Error('Target changed.');
    const { dirname, join } = require('node:path');
    const path = join(dirname(config.variants), 'page.png');
    fs.writeFileSync(path, png, { mode: 0o600 });
    // Show the assistant the design being refined as well as the masked original.
    // Only the isolated concept surface is eligible, never an app iframe.
    const frame = await handle.evaluateHandle(({ panel }) => panel.conceptFrame());
    let concept;
    try {
      const element = frame.asElement();
      const bounds = await element?.boundingBox();
      if (bounds && bounds.width <= 4096 && bounds.height <= 4096) {
        const image = await element.screenshot({ scale: 'css', timeout: 3000 });
        const path = join(dirname(config.variants), 'concept.png');
        fs.writeFileSync(path, image, { mode: 0o600 });
        concept = { path, width: image.readUInt32BE(16), height: image.readUInt32BE(20) };
      }
    } finally { await frame.dispose(); }
    return { path, width, height, pixelWidth: png.readUInt32BE(16), pixelHeight: png.readUInt32BE(20),
      scroll: size.scroll, cropped: width < size.width || height < size.height, concept };
  });
  let connection;
  try {
    while (!page.isClosed()) {
      try {
        if (file) {
          const current = revision(file)?.id;
          if (current && current !== stamp) {
            editor?.capture();
            stamp = current;
            await page.reload({ waitUntil: 'load' });
          }
        }
        if (mounted !== generation) {
          if (!sameTarget(page.url(), original)) throw Error('The page left the local target.');
          mounted = generation;
          handle = await attach(page, config, initial ? config.selector : null);
          connection = null;
          loaded = revision(config.variants)?.id;
          if (initial) emit({ event: 'ready', variants: config.variants, session: config.session });
          initial = false;
        }
        for (const event of await handle.evaluate(state => state.events.splice(0))) {
          if (event.event === 'generate' && images.size) event.images = [...images.keys()];
          agent?.observe(event);
          emit(event);
          if (editor && ((event.event === 'choice' && !event.concept) || event.event === 'undo')) {
            const result = await editor.review(page, event);
            emit(result);
            if (result.event === 'applied' || result.event === 'undone') {
              stamp = null;
            } else {
              await handle.evaluate(({ panel }, args) => panel.reviewed(...args),
                [result.message, config.preferences]);
            }
            break;
          }
        }
        const next = revision(config.variants);
        const reply = agent?.reply;
        if (reply || (next && next.id !== loaded)) {
          if (!reply) loaded = next.id;
          let result;
          try {
            if (!reply && next.size > 16384) throw Error('Preview data must fit in 16 KiB.');
            const data = parseVariants(reply || fs.readFileSync(config.variants, 'utf8'), images);
            const accepted = await handle.evaluate(({ panel }, value) => {
              if (!value.variants.every(item => item.concept || [item, ...(item.parts || [])].every(part =>
                  Object.entries(part.styles).every(([key, style]) => CSS.supports(key, style))))) return false;
              return panel.update(value);
            }, data);
            result = { event: accepted ? 'previews' : 'rejected', selector: data.selector };
          } catch {
            result = { event: 'rejected', reason: 'Check preview JSON, size and style properties.' };
          }
          if (reply) agent.acknowledge(result);
          agent?.observe(result);
          emit(result);
        }
        if (agent && connection !== agent.status) {
          connection = agent.status;
          await handle.evaluate(({ panel }, status) => panel.connection(status), connection);
        }
      } catch (error) {
        if (page.isClosed()) return;
        // A reload invalidates the old handle before the next DOM is ready.
        if (!/Execution context was destroyed|Cannot find context|navigation/.test(error.message)) throw error;
      }
      await sleep(200);
    }
  } finally {
    agent?.close();
  }
}

// Compare only line breaking, using the same choices as the live panel.
// Keep text and page-supplied style attributes out of the measurements.
async function measureWraps(page, config) {
  const tools = await page.evaluateHandle('({scan: ' + config.scan + '\n, options: ' + config.options + '\n})');
  try {
    return await tools.evaluate(({ scan, options }, { selector, anchor }) => {
      const node = document.querySelector(selector);
      const target = anchor && document.querySelector(anchor);
      const property = 'text-wrap-style';
      const original = node.getAttribute('style');
      const computed = getComputedStyle(node);
      try {
        return options(node, 'wrap', selector).variants.map(({ styles }) => {
          const style = styles[property];
          if (!CSS.supports(property, style)) return { style, skipped: 'unsupported' };
          if (computed.textWrapMode === 'nowrap') return { style, skipped: 'nowrap' };
          node.style.setProperty(property, style, 'important');
          if (computed.textWrapStyle !== style) return { style, skipped: 'overridden' };
          const { lines, lineProfile, height } = scan(node);
          return {
            style, lines, lineProfile, height,
            overflow: Math.max(0, (document.scrollingElement || document.documentElement).scrollWidth - innerWidth),
            anchorTop: target && target.getClientRects().length ? Math.round(target.getBoundingClientRect().top) : null,
          };
        });
      } finally {
        if (original === null) node.removeAttribute('style');
        else node.setAttribute('style', original);
      }
    }, { selector: config.selector, anchor: config.anchor });
  } finally {
    await tools.dispose();
  }
}

// Measure the same DOM twice without reloading or replaying app actions. Use a
// temporary stylesheet in the top document, isolated from the original PNG.
async function measureTextStress(page, config) {
  const inspect = await page.evaluateHandle('(' + config.scan + '\n)');
  try {
    return await inspect.evaluate((scan, { selector, anchor }) => {
      const root = document.documentElement;
      const previous = document.adoptedStyleSheets.slice();
      const sheet = new CSSStyleSheet();
      const still = '* { transition: none !important }';
      function describe(query) {
        if (!query) return undefined;
        const node = document.querySelector(query);
        if (!node) return { visible: false };
        const sample = scan(node);
        const style = getComputedStyle(node);
        const visible = !!(sample.width && sample.height &&
          node.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
        return {
          visible, lines: sample.lines, top: sample.position.top, inViewport: sample.inViewport,
          width: sample.width, height: sample.height, fontSize: style.fontSize,
          lineHeight: style.lineHeight, letterSpacing: style.letterSpacing,
          clipped: visible && (
            (node.clientWidth > 0 && /^(hidden|clip)$/.test(style.overflowX) && node.scrollWidth > node.clientWidth) ||
            (node.clientHeight > 0 && /^(hidden|clip)$/.test(style.overflowY) && node.scrollHeight > node.clientHeight)
          ),
        };
      }
      function trial(css) {
        sheet.replaceSync(still + css);
        const doc = document.scrollingElement || root;
        return {
          rootFontSize: getComputedStyle(root).fontSize, overflow: Math.max(0, doc.scrollWidth - innerWidth),
          documentHeight: doc.scrollHeight, selection: describe(selector), anchor: describe(anchor),
        };
      }
      try {
        document.adoptedStyleSheets = [...previous, sheet];
        const root200 = trial(':root { font-size: 200% !important }');
        const spacing = trial('body, body * { letter-spacing: .12em !important; word-spacing: .16em !important; line-height: 1.5 !important } p { margin-block-end: 2em !important }');
        return { root200, spacing };
      } finally {
        document.adoptedStyleSheets = previous;
      }
    }, { selector: config.selector, anchor: config.anchor });
  } finally {
    await inspect.dispose();
  }
}

// Bind ballots to the labelled captures without tying them to one reviewer's
// randomized order. Hash the exact PNGs rather than page URLs or source code.
function blindReport(pages, viewports, hashes, firstScreen) {
  const { createHash } = require('node:crypto');
  const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
  const sources = pages.map(({ label }, index) => ({
    label, source: index + 1, fingerprint: digest({ viewports, frames: hashes[index] }),
  }));
  // Existing two-page reports and saved reviews use the original v1 hash.
  const contract = { sources, viewports };
  if (sources.length > 2) contract.firstScreen = firstScreen;
  return { sources, reportId: digest(contract) };
}

// Each capture has its own context so storage, navigation and app state cannot
// carry from one design or viewport to the next.
async function compare(browser, config) {
  const pages = [];
  const images = [];
  const hashes = [];
  let bytes = 0;
  let language;
  for (const { label, url } of config.pages) {
    const samples = [];
    const frames = [];
    const digests = [];
    for (const viewport of config.viewports) {
      const page = await browser.newPage({ viewport, reducedMotion: 'reduce', deviceScaleFactor: 1 });
      try {
        let observation;
        await inspect(page, { ...config, url }, data => { observation = data; });
        language ??= await page.evaluate(() => /^tr(-|$)/i.test(document.documentElement.lang) ? 'tr' : 'en');
        const { documentWidth, documentHeight } = observation;
        if (!config.firstScreen && (documentWidth * documentHeight > 16000000 || Math.max(documentWidth, documentHeight) > 16384)) {
          throw Error('Page too large for a full screenshot. Use a smaller fixture.');
        }
        // Preserve a common scale even if one document overflows horizontally.
        const png = await page.screenshot(config.firstScreen ? { type: 'png', timeout: 12000 } : {
          type: 'png', timeout: 12000, fullPage: true,
          clip: { x: 0, y: 0, width: viewport.width, height: Math.max(viewport.height, documentHeight) },
        });
        bytes += png.length;
        if (bytes > 48 * 1024 * 1024) throw Error('Report too large. Compare fewer viewports.');
        frames.push('data:image/png;base64,' + png.toString('base64'));
        if (config.blind) digests.push(require('node:crypto').createHash('sha256').update(png).digest('hex'));
        if (config.wraps) observation.wraps = await measureWraps(page, config);
        if (config.textStress) observation.textStress = await measureTextStress(page, config);
        if (config.anchor) {
          const base = pages[0]?.samples[samples.length] ?? observation;
          const next = observation.anchor;
          observation.change = {
            lines: observation.lines && base.lines ? observation.lines - base.lines : null,
            anchorTop: next.visible && base.anchor.visible ? next.top - base.anchor.top : null,
          };
        }
        samples.push({ viewport, ...observation });
      } finally {
        await page.close();
      }
    }
    const transitions = [];
    if (config.selector) for (const from of samples) {
      const to = samples.find(s => s.viewport.width === from.viewport.width + 1 &&
        s.viewport.height === from.viewport.height);
      if (to && from.width > 0 && to.width <= from.width * .8) {
        transitions.push({ rule: 'RWD-002', from: from.viewport, to: to.viewport,
          before: from.width, after: to.width });
      }
    }
    pages.push({ label, samples, transitions });
    images.push(frames);
    hashes.push(digests);
  }
  const { viewports } = config;
  const ballot = config.blind && blindReport(pages, viewports, hashes, config.firstScreen);
  const summary = ballot ? { blind: true, firstScreen: config.firstScreen, reportId: ballot.reportId, viewports, language }
    : { pages, selector: config.selector, anchor: config.anchor, viewports, language };
  const data = JSON.stringify({ ...summary, sources: ballot ? ballot.sources : undefined, images }).replace(/</g, '\\u003c');
  const html = config.template.replace('<!--WDES_DATA-->', () => data);
  fs.writeFileSync(config.out, html, { flag: 'wx' });
  console.log(JSON.stringify(summary));
}

function browserTools() {
  const path = require('node:path');
  let playwright;
  // The embedded bridge is a temporary script, not a dependency root.
  const paths = module.parent ? [process.cwd(), __dirname] : [process.cwd()];
  for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try { playwright = require.resolve(name, { paths }); break; }
    catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  }
  if (!playwright) {
    const shared = path.join(require('node:os').homedir(), '.wdes', 'tools', 'node_modules', 'playwright');
    if (fs.existsSync(path.join(shared, 'package.json'))) playwright = shared;
  }
  const chrome = process.platform === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : process.platform === 'win32'
    ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
        .filter(Boolean).map(dir => path.join(dir, 'Google/Chrome/Application/chrome.exe'))
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const { chromium } = playwright ? require(playwright) : {};
  const candidates = process.env.WDES_CHROMIUM ? [process.env.WDES_CHROMIUM] : [...chrome, chromium?.executablePath()];
  const executable = candidates.find(file => {
    if (!file || !path.isAbsolute(file)) return false;
    try { fs.accessSync(file, fs.constants.X_OK); return fs.statSync(file).isFile(); }
    catch { return false; }
  });
  const next = !playwright ? 'Install Playwright once for WDES Live in sh or PowerShell.\nnpm install --prefix "$HOME/.wdes/tools" --no-save --package-lock=false --ignore-scripts playwright@1.56.0'
    : !executable ? 'Set WDES_CHROMIUM to the absolute path of Chrome or install Chromium with Playwright.'
    : 'Try live --demo or live --url with a trusted local page.';
  return { chromium, executable, next };
}

async function main() {
  const config = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (config.undo) {
    console.log(JSON.stringify(editorFor(config).undo()));
    return;
  }
  const { chromium, executable, next } = browserTools();
  if (!chromium || (process.env.WDES_CHROMIUM && !executable)) throw Error(next);
  return runBrowser(config, chromium, executable);
}

async function runBrowser(config, chromium, executablePath) {
  const browser = await chromium.launch({
    headless: config.once, executablePath: executablePath || undefined,
  });
  try {
    if (config.pages) return await compare(browser, config);
    const page = await browser.newPage(config.once ? {} : { viewport: null });
    await inspect(page, config, event => console.log(JSON.stringify(event)));
  } finally {
    await browser.close();
  }
}

module.exports = { inspect, parseVariants, loadImages, sameTarget, browserTools, runBrowser };
if (!module.parent) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
