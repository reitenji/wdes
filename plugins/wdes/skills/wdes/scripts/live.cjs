'use strict';

const fs = require('node:fs');
const { fileURLToPath } = require('node:url');
const { setTimeout: sleep } = require('node:timers/promises');

const allowed = new Set([
  'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing',
  'word-spacing', 'text-align', 'text-wrap', 'text-transform', 'max-width',
  'min-height', 'min-width', 'padding', 'padding-block', 'padding-inline',
  'margin', 'margin-block', 'margin-inline', 'gap', 'row-gap', 'column-gap',
  'color', 'background-color', 'border-color', 'border-width', 'border-radius',
  'box-shadow', 'outline-color', 'outline-width', 'outline-offset',
]);

// Only send reviewed style data into the page. No markup, script or CSS rules.
function parseVariants(text) {
  const { selector, variants } = JSON.parse(text);
  if (typeof selector !== 'string' || !selector.trim() || selector.length > 512 ||
      !Array.isArray(variants) || !variants.length || variants.length > 4) {
    throw Error('Provide a selector and one to four alternatives.');
  }
  const names = new Set(['original', 'choose']);
  return { selector, variants: variants.map(({ name, styles }) => {
    if (typeof name !== 'string' || !name.trim() || name.length > 40 ||
        names.has(name.trim().toLowerCase()) || !styles || !Object.keys(styles).length) {
      throw Error('Each alternative needs a distinct short name and styles.');
    }
    names.add(name.trim().toLowerCase());
    for (const [key, value] of Object.entries(styles)) {
      if (!allowed.has(key) || typeof value !== 'string' || !value.trim() ||
          value.length > 160 || /[^a-zA-Z0-9#(),.+% */_-]|url\s*\(|\/\*/i.test(value)) {
        throw Error('Use supported properties and plain CSS values.');
      }
    }
    return { name: name.trim(), styles };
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

// The two function expressions come from the binary. Pass all runtime data separately.
async function attach(page, config, selector) {
  const tools = await page.evaluateHandle('({scan: ' + config.scan +
    '\n, mount: ' + config.panel + '\n, options: ' + config.options + '\n})');
  try {
    return await tools.evaluateHandle(({ scan, mount, options }, { selector, once, focus }) => {
      if (selector && document.querySelectorAll(selector).length !== 1) {
        throw Error('The CSS selector must match exactly one element.');
      }
      if (once) return scan(selector ? document.querySelector(selector) : null);
      const events = [];
      const panel = mount({ scan, selector, options, focus, emit: event => events.push(event) });
      return { events, panel };
    }, { selector, once: config.once, focus: config.focus });
  } finally {
    await tools.dispose();
  }
}

async function inspect(page, config, emit) {
  const original = new URL(config.url);
  const file = original.protocol === 'file:' ? fileURLToPath(original) : null;
  let stamp = file && revision(file)?.id;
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
  await page.goto(config.url, { waitUntil: 'load' });
  if (!sameTarget(page.url(), original)) throw Error('The page left the local target.');
  if (config.once) {
    const result = await attach(page, config, config.selector);
    emit(await result.jsonValue());
    return;
  }
  while (!page.isClosed()) {
    try {
      if (file) {
        const current = revision(file)?.id;
        if (current && current !== stamp) {
          stamp = current;
          await page.reload({ waitUntil: 'load' });
        }
      }
      if (mounted !== generation) {
        if (!sameTarget(page.url(), original)) throw Error('The page left the local target.');
        mounted = generation;
        handle = await attach(page, config, initial ? config.selector : null);
        loaded = revision(config.variants)?.id;
        if (initial) emit({ event: 'ready', variants: config.variants });
        initial = false;
      }
      for (const event of await handle.evaluate(state => state.events.splice(0))) emit(event);
      const next = revision(config.variants);
      if (next && next.id !== loaded) {
        loaded = next.id;
        try {
          if (next.size > 16384) throw Error('Preview data must fit in 16 KiB.');
          const data = parseVariants(fs.readFileSync(config.variants, 'utf8'));
          const accepted = await handle.evaluate(({ panel }, value) => {
            if (!value.variants.every(item => Object.entries(item.styles)
                .every(([key, style]) => CSS.supports(key, style)))) return false;
            return panel.update(value);
          }, data);
          emit({ event: accepted ? 'previews' : 'rejected', selector: data.selector });
        } catch {
          emit({ event: 'rejected', reason: 'Check preview JSON, size and style properties.' });
        }
      }
    } catch (error) {
      if (page.isClosed()) return;
      // A reload invalidates the old handle before the next DOM is ready.
      if (!/Execution context was destroyed|Cannot find context|navigation/.test(error.message)) throw error;
    }
    await sleep(200);
  }
}

async function main() {
  const config = JSON.parse(fs.readFileSync(0, 'utf8'));
  const { chromium } = require('playwright');
  const browser = await chromium.launch({
    headless: config.once, executablePath: process.env.WDES_CHROMIUM || undefined,
  });
  try {
    const page = await browser.newPage(config.once ? {} : { viewport: null });
    await inspect(page, config, event => console.log(JSON.stringify(event)));
  } finally {
    await browser.close();
  }
}

module.exports = { inspect, parseVariants, sameTarget };
if (!module.parent) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
