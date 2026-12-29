// Shared local-only Playwright bridge. The packaged review engine precedes this file.
const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');
const { chromium } = require('playwright');
const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;',
})[c]);

// Windows may give the process a short (8.3) working directory and Rust a long URL.
const projectRoot = fs.realpathSync.native(process.cwd());
function relativeFile(url) {
  return path.relative(projectRoot, fs.realpathSync.native(fileURLToPath(url)));
}

function withinProject(url) {
  if (url.protocol !== 'file:') return false;
  try {
    const relative = relativeFile(url);
    return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
  } catch {
    return false;
  }
}

function allowed(candidate, origin) {
  const url = new URL(candidate);
  return origin.protocol === 'file:' ? withinProject(url) :
    !url.username && !url.password && url.origin === origin.origin && url.protocol === origin.protocol;
}

function readStyles(node, surfaceState) {
  if (surfaceState==='watch') {
    // A shrinking control can lose hit testing before Playwright finishes hover().
    const entry = {};
    node.addEventListener('pointerenter', event => {
      if (event.isTrusted) entry.hover = readStyles(node,'hover');
    }, {once:true});
    return entry;
  }
  if (surfaceState==='hover' && !node.matches(':hover')) return null;
  // A visible control can fade or shrink to zero while still matching :hover.
  if (!node.isConnected || !node.checkVisibility({opacityProperty:surfaceState!=='hover',visibilityProperty:true})) return null;
  const rect = node.getBoundingClientRect();
  if (surfaceState!=='hover' && (!rect.width || !rect.height)) return null;
  const style = getComputedStyle(node);
  const keys = [
    'font-family','font-size','font-weight','line-height','letter-spacing','color','background-color',
    'padding','margin-block','gap','border-radius','border-width','border-color',
    'outline-style','outline-width','outline-color',
  ];
  const effects = ['opacity','box-shadow','transform','translate','scale','rotate'];
  if (surfaceState) keys.push(...effects);
  const values = Object.fromEntries(keys.map(key=>[key,style.getPropertyValue(key)]));
  if (surfaceState) {
    for (const pseudo of ['::before','::after']) {
      const layer = getComputedStyle(node,pseudo);
      if (layer.content === 'none' || layer.content === 'normal' || layer.display === 'none') continue;
      for (const prop of ['background-color','visibility',...effects])
        values[pseudo+' '+prop] = layer.getPropertyValue(prop);
    }
  }
  // Inactive border and outline colors often just repeat the text color.
  if (style.outlineStyle === 'none') values['outline-color'] = 'none';
  if (style.borderWidth === '0px') values['border-color'] = 'none';
  return values;
}

async function withPage(browser, url, viewport, inspect) {
  const origin = new URL(url);
  const context = await browser.newContext({
    viewport, reducedMotion:'reduce', serviceWorkers:'block', acceptDownloads:false,
  });
  try {
    let blocked = 0;
    await context.route('**/*', async route => {
      const req = route.request();
      try {
        if (['GET','HEAD'].includes(req.method()) && allowed(req.url(), origin)) {
          if (origin.protocol === 'file:') return await route.continue();
          // Routing a request directly can allow unchecked redirects. Require
          // canonical local routes and handle each response before the browser.
          const response = await route.fetch({maxRedirects:0, timeout:10000});
          try {
            if (![301,302,303,307,308].includes(response.status()))
              return await route.fulfill({response});
          } finally {
            await response.dispose();
          }
        }
      } catch {
        // Requests may outlive their page. Do not echo page-specific errors.
      }
      blocked++;
      await route.abort().catch(() => {});
    });
    await context.routeWebSocket(/.*/, socket => { blocked++; return socket.close() });
    const page = await context.newPage();
    page.setDefaultTimeout(3000);
    const response = await page.goto(url, { timeout:12000, waitUntil:'load' });
    if (response && !response.ok()) throw Error('Failed to load page');
    const checkLocation = () => {
      if (!allowed(page.url(), origin)) throw Error('Page left the local review');
    };
    checkLocation();
    await page.waitForFunction(() => document.fonts.status === 'loaded');
    const result = await inspect(page, checkLocation);
    checkLocation();
    return { ...result, blockedRequests:blocked };
  } finally {
    await context.close();
  }
}

const sizeLabel = ({ width,height }) => width + ' × ' + height;
function blockedNote(total) {
  return total ? '<aside>Blocked requests · ' + total +
    '. Use local assets and offline test data. Missing resources can affect results.</aside>' : '';
}

async function main() {
  const config = JSON.parse(fs.readFileSync(0, 'utf8'));
  const browser = await chromium.launch({ executablePath:process.env.WDES_CHROMIUM, headless:true });
  try {
    const { result, title, content } = await review(browser, config);
    const html = config.template.replaceAll('<!--TITLE-->', () => escape(title))
      .replace('<!--CONTENT-->', () => content);
    fs.writeFileSync(config.out, html, { flag:'wx' });
    console.log(JSON.stringify({ mode:config.mode, ...result }));
    if (result.passed === false) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

// Avoid Playwright diagnostics that may contain field values or page text.
main().catch(() => {
  console.error('Review failed. Check the new report path, selectors and local test page.');
  process.exitCode = 2;
});
