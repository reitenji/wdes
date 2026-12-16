// Embedded in the Rust executable. Keep all Chromium operations in one timed process.
const fs = require('node:fs');
const { chromium } = require('playwright');
const { expect } = require('playwright/test');
const { version } = require('playwright/package.json');

async function geometry(element) {
  const box = element.getBoundingClientRect();
  const entry = await new Promise(resolve => {
    const observer = new IntersectionObserver(([value]) => {
      observer.disconnect();
      resolve(value);
    });
    observer.observe(element);
  });
  const r = entry.intersectionRect;
  const painted = element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  let hits = 0;
  if (painted && r.width > 0 && r.height > 0) {
    for (const x of [.15, .5, .85]) {
      for (const y of [.15, .5, .85]) {
        const top = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
        if (top && (element.contains(top) ||
            (top.contains(element) && getComputedStyle(element).pointerEvents === 'none'))) hits++;
      }
    }
  }
  let state = 'full';
  if (!painted || !box.height || !box.width) state = 'hidden';
  else if (r.width <= 0 || r.height <= 0) state = 'outside';
  else if (!hits) state = 'covered';
  else if (entry.intersectionRatio < .999 || hits < 9) state = 'partial';
  return {
    state, top_px: Math.round(box.top), bottom_px: Math.round(box.bottom),
    distance_below_px: Math.max(0, Math.round(box.top - document.documentElement.clientHeight)),
    intersection_ratio: Math.round(entry.intersectionRatio * 1000) / 1000, exposed_samples: hits,
  };
}

async function fillNumber(page, element, { value, variant, method = 'fill' }, locale) {
  const rendered = await page.evaluate(({ locale, value, variant }) => {
    if (!Intl.NumberFormat.supportedLocalesOf([locale]).length) {
      throw new Error('Unsupported numeric locale: ' + locale);
    }
    const digits = (value.split('.')[1] || '').length;
    const format = new Intl.NumberFormat(locale, {
      useGrouping: variant !== 'plain', minimumFractionDigits: digits, maximumFractionDigits: digits,
    });
    const localized = format.format(value);
    if (variant === 'padded') return ' ' + localized + ' ';
    return variant === 'invalid' ? localized + 'x' : localized;
  }, { locale, value, variant });
  if (method === 'paste') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: await page.evaluate(() => location.origin),
    });
    await element.focus();
    await element.press('ControlOrMeta+a');
    await page.evaluate(text => navigator.clipboard.writeText(text), rendered);
    await element.press('ControlOrMeta+v');
  } else {
    await element.fill(rendered);
  }
  return { locale, variant, method, value: rendered };
}

async function runSteps(page, steps, locale, data) {
  for (const step of steps) {
    const { selector, action } = step;
    const element = page.locator(selector);
    if (action.startsWith('expect_')) {
      try {
        const assertion = expect(element);
        if (action === 'expect_value') await assertion.toHaveValue(step.value, { timeout: 2500 });
        else if (action === 'expect_text') await assertion.toHaveText(step.value, { timeout: 2500 });
        else await assertion.toBeVisible({ timeout: 2500 });
      } catch (error) {
        if (await element.count() > 1) {
          data.step_gap = 'Ambiguous assertion selector: ' + selector;
          break;
        }
        if (!error.matcherResult) throw error;
        data.failures.push({ action, selector, message: error.message.split('Call log:')[0].trim() });
      }
      continue;
    }
    try {
      await element.waitFor({ state: 'attached' });
      if (action === 'click') await element.click();
      else if (action === 'press') await element.press(step.key);
      else if (action === 'fill') await element.fill(step.value);
      else if (action === 'fill_number') {
        const observation = await fillNumber(page, element, step, locale);
        (data.measurements.number_inputs ??= []).push(observation);
      }
    } catch (error) {
      data.step_gap = action + ' on ' + selector + ': ' + error.message.split('\n')[0];
      break;
    }
  }
}

async function inspectControls(page, selectors, data) {
  const client = await page.context().newCDPSession(page);
  const { root } = await client.send('DOM.getDocument');
  for (const selector of selectors) {
    const { nodeIds } = await client.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
    if (nodeIds.length !== 1) {
      data.gaps.push('Expected one named control matching ' + selector);
      continue;
    }
    const { nodes } = await client.send('Accessibility.getPartialAXTree', {
      nodeId: nodeIds[0], fetchRelatives: false,
    });
    if (!nodes.length) data.gaps.push('Missing accessibility tree node for ' + selector);
    else if (nodes[0].ignored) data.gaps.push('Control not exposed in this state: ' + selector);
    else if (!nodes[0].name?.value?.trim()) data.unnamed.push(selector);
  }
}

async function stableScreenshot(page) {
  // Avoid stitching tiles when the document already fits in the viewport.
  // A transient compositor artifact must not become an approved baseline.
  let previous, captureError;
  for (let attempt = 0; attempt < 4; attempt++) {
    const fullPage = await page.evaluate(() => {
      const root = document.scrollingElement || document.documentElement;
      return root.scrollWidth > innerWidth || root.scrollHeight > innerHeight;
    });
    let png;
    try {
      png = await page.screenshot({ animations: 'disabled', fullPage, type: 'png' });
    } catch (error) {
      // Chromium can miss a frame after layout. A missed frame breaks the pair
      // and consumes one of the same four attempts. Preserve other failures.
      if (error?.message?.split(/\r?\n/, 1)[0] !==
          'page.screenshot: Protocol error (Page.captureScreenshot): Unable to capture screenshot') throw error;
      captureError = error;
      previous = undefined;
      continue;
    }
    if (previous?.equals(png)) return png;
    previous = png;
  }
  throw new Error('Could not capture two consecutive identical screenshots in four attempts', { cause: captureError });
}

async function measure(browser, { check, url, axe, screenshot }) {
  const [width, height] = check.viewport;
  const { locale = 'en-US', theme = 'light' } = check;
  const page = await browser.newPage({
    viewport: { width, height }, locale, colorScheme: theme, reducedMotion: 'reduce', deviceScaleFactor: 1,
  });
  page.setDefaultTimeout(5000);
  const response = await page.goto(url, { waitUntil: 'load', timeout: 15000 });
  if (response && !response.ok()) throw new Error('Page returned HTTP ' + response.status());
  if (check.ready) await page.locator(check.ready).waitFor({ state: 'visible' });
  const opened = new URL(page.url());
  const requested = new URL(url);
  const measurements = { opened_path: opened.pathname };
  // Coverage uses the project-relative route only when the requested fixture actually opened.
  if (requested.protocol === 'file:' && check.route) {
    measurements.opened_path = opened.protocol === 'file:' && opened.host === requested.host &&
      opened.pathname === requested.pathname ? check.route : null;
  }
  const data = {
    version: version + '/' + browser.version(), measurements, failures: [], gaps: [], unnamed: [],
  };
  if (check.first_screen) {
    await page.evaluate(() => document.fonts.ready);
    measurements.first_screen = [];
    for (const { id, selector } of check.first_screen) {
      const element = page.locator(selector);
      const matches = await element.count();
      const box = matches === 1 ? await element.evaluate(geometry) : { state: 'unmeasured', matches };
      measurements.first_screen.push({ id, selector, ...box });
    }
  }
  await runSteps(page, check.steps || [], locale, data);
  await page.evaluate(() => document.fonts.ready);
  if (check.reflow) {
    data.widths = await page.evaluate(() => [
      document.documentElement.clientWidth, document.documentElement.scrollWidth,
    ]);
  }
  if (check.named_controls?.length) await inspectControls(page, check.named_controls, data);
  if (axe) {
    await page.addScriptTag({ content: axe });
    data.axe = await page.evaluate(async ids => {
      if (window.axe.version !== '4.11.4' || ids.some(id => !window.axe.getRules().some(r => r.ruleId === id))) {
        throw new Error('axe version or rule mismatch');
      }
      return window.axe.run(document, { runOnly: { type: 'rule', values: ids } });
    }, check.axe_rules);
  }
  if (check.dom_ready_budget_ms) {
    data.samples = [];
    for (let i = 0; i < 5; i++) {
      const reload = await page.reload({ waitUntil: 'load', timeout: 15000 });
      if (reload && !reload.ok()) throw new Error('Lab navigation returned HTTP ' + reload.status());
      data.samples.push(await page.evaluate(() =>
        performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd));
    }
  }
  if (screenshot) {
    const png = await stableScreenshot(page);
    fs.writeFileSync(screenshot, png, { flag: 'wx' });
  }
  return data;
}

async function main() {
  const params = JSON.parse(fs.readFileSync(0, 'utf8'));
  const browser = await chromium.launch({ executablePath: process.env.WDES_CHROMIUM || undefined });
  try {
    process.stdout.write(JSON.stringify(await measure(browser, params)));
  } finally {
    await browser.close();
  }
}

module.exports = { stableScreenshot };
if (!module.parent) main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
