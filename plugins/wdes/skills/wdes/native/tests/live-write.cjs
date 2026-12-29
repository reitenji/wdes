'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const { setTimeout: sleep } = require('node:timers/promises');
const { chromium } = require('playwright');
const { inspect, parseVariants, sameTarget } = require('../../scripts/live.cjs');
const createEditor = require('../../scripts/live-write.cjs');

async function run() {
  const project = fs.realpathSync.native(process.argv[2]);
  const binary = process.argv[3];
  const read = name => fs.readFileSync('../scripts/live-' + name + '.js', 'utf8');
  const file = 'page.html';
  const options = {
    binary, writeFile: file, url: pathToFileURL(path.join(project, file)).href,
    selector: '#headline', preferences: { 'typeset:editorial': 1 },
    variants: file + '.json', scan: read('scan'), typography: read('type'),
    panel: read('panel'), options: read('options'),
  };
  process.chdir(project);
  const html = '\uFEFF<!doctype html>\r\n<html><head><title>Page</title>' +
    '<style>:root{--ink:#132134}@media(prefers-color-scheme:dark){:root{--ink:white}}' +
    'button[aria-pressed=true]{background-color:#17364b;color:white}</style></head>\r\n' +
    '<body><article id="card"><h1 id="headline">İstanbul</h1><button>Visit</button></article>' +
    '<div style="width:120px;height:44px;overflow:hidden"><button id="buy" style="display:block;width:90px;height:36px">Buy</button></div>' +
    '<div style="width:80px;overflow:clip"><button id="wide" style="display:block;width:90px;height:36px">Wide</button></div>' +
    '</body></html>\r\n';
  const source = () => fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, html);
  const editor = createEditor(options, parseVariants, sameTarget);
  const choice = { selector: '#headline', name: 'Compact', styles: { color: 'red' } };
  for (const malicious of [
    { parts: [{ path: 'button:nth-child(2), body', styles: { color: 'red' } }] },
    { parts: [{ path: 'button:nth-child(2)', styles: { color: 'red; }' } }] },
    { selector: '#headline, body' }, { selector: '#headline</style>' },
    { styles: { color: 'red; } </style>' } }, { styles: { color: 'url(a)' } },
  ]) assert.equal((await editor.review({}, { ...choice, ...malicious })).event, 'rejected');
  assert.throws(() => editor.undo(), /No intact/);
  assert.equal(source(), html);

  const browser = await chromium.launch({ executablePath: process.env.WDES_CHROMIUM });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(7000);
    const events = [];
    async function event(name) {
      for (let i = 0; i < 100; i++) {
        const index = events.findIndex(item => item.event === name);
        if (index !== -1) return events.splice(index, 1)[0];
        await sleep(80);
      }
      assert.fail('Missing ' + name + ' ' + JSON.stringify(events));
    }
    const panel = page.locator('[data-wdes-live]');
    const click = name => panel.getByRole('button', { name, exact: true }).click();
    async function review(button) {
      if (button) await click(button);
      for (let i = 0; i < 80; i++) {
        const tab = browser.contexts().find(context => context !== page.context())?.pages()[0];
        if (tab) {
          await tab.locator('#save:not(:empty)').waitFor({ timeout: 4000 });
          return tab;
        }
        await sleep(75);
      }
      assert.fail('Missing review tab ' + JSON.stringify(events));
    }
    // Hold the disposable context open at confirmation. No timing assumptions
    // about how quickly Chromium can finish the measurement.
    await page.goto(options.url);
    const fit = { ...choice, selector: '#buy', focus: 'layout', styles: { 'margin-inline': '5px' } };
    const pending = editor.review(page, fit);
    const confirmation = await review();
    const newContext = browser.newContext;
    let resume;
    const paused = new Promise(resolve => { resume = resolve; });
    browser.newContext = async function(...args) {
      await paused;
      return newContext.apply(this, args);
    };
    try {
      await confirmation.locator('#save').press('Enter');
      assert.deepEqual(await confirmation.locator('button').evaluateAll(buttons => buttons.map(b => b.disabled)),
        [true, true, true]);
      assert.match(await confirmation.getByRole('status').innerText(), /checking/i);
      assert.equal(source(), html);
      await confirmation.close();
    } finally {
      browser.newContext = newContext;
      resume();
    }
    assert.equal((await pending).event, 'cancelled');
    assert.equal(source(), html);

    // Horizontal and vertical clipping, a zoom-only failure, and an already
    // overflowing ancestor whose overflow must not get worse.
    for (const [selector, styles, allowed] of [
      ['#buy', { 'margin-inline': '150px' }, false],
      ['#buy', { 'margin-inline': '-150px' }, false],
      ['#buy', { 'padding-block': '60px' }, false],
      ['#buy', { 'min-width': '7rem' }, false],
      ['#wide', { 'margin-inline': '10px' }, false],
      ['#wide', { 'font-weight': '700' }, true],
      ['#buy', fit.styles, true],
    ]) {
      const outcome = editor.review(page, { ...fit, selector, styles });
      const reviewTab = await review();
      await reviewTab.locator('#save').click().catch(error => {
        if (!error.message.includes('Target page, context or browser has been closed')) throw error;
      });
      const result = await outcome;
      assert.equal(result.event, allowed ? 'applied' : 'rejected', JSON.stringify({ selector, styles, result }));
      if (allowed) {
        assert.equal(source().match(/data-wdes-patch/g)?.length, 1);
        assert.equal(editor.undo().event, 'undone');
      } else assert.match(result.message, /RWD-003/);
      assert.equal(source(), html);
    }
    const session = inspect(page, options, message => events.push(message));
    // The trusted click closes its own tab. Chromium can report that closure
    // before Playwright finishes acknowledging the input, especially on macOS.
    // Require both the closed tab and the expected editor outcome in either order.
    async function confirm(tab, selector, outcome) {
      const [, result] = await Promise.all([
        tab.waitForEvent('close', { timeout: 8000 }),
        event(outcome),
        tab.locator(selector).click().catch(error => {
          if (!error.message.includes('Target page, context or browser has been closed')) throw error;
        }),
      ]);
      return result;
    }
    async function test() {
      await event('ready');
      // Confirmation alone cannot authorize a measured regression. Exercise
      // the real review button and its separate, script-disabled rendering.
      for (const [styles, rule] of [
        [{ color: '#ffffff' }, /A11Y-003/],
        [{ 'min-width': '450px' }, /RWD-003/],
        [{ 'color': 'var(--missing-color)' }, /UI-004/],
        [{ 'font-size': '3px' }, /UI-006/],
        [{ color: 'var(--ink)' }, /A11Y-003.*dark/],
        [{ 'font-style': 'normal' }, /UI-004 no effective change/],
      ]) {
        const outcome = editor.review(page, { ...choice, styles });
        const reviewTab = await review();
        await reviewTab.locator('#save:not(:empty)').click().catch(error => {
          if (!error.message.includes('Target page, context or browser has been closed')) throw error;
        });
        const failure = await outcome;
        assert.equal(failure.event, 'rejected');
        assert.match(failure.message, rule);
        assert.equal(source(), html);
      }
      assert.match(await panel.locator('.variants button').first().textContent(), /Editorial$/);
      await click('Editorial');
      let tab = await review('Review');
      assert.match(await tab.locator('pre').innerText(), /\+ #headline \{/);
      assert.equal(source(), html);
      await tab.locator('#save').evaluate(button => button.click());
      await sleep(100);
      assert.equal(source(), html);
      assert.equal((await confirm(tab, '#vote', 'remembered')).key, 'typeset:editorial');
      assert.equal(source(), html);
      assert.deepEqual(JSON.parse(fs.readFileSync('.wdes/preferences.json', 'utf8')).votes, { 'typeset:editorial': 1 });
      tab = await review('Review');
      await page.evaluate(() => { location.hash = 'headline'; });
      await confirm(tab, '#save', 'applied');
      const first = source();
      assert.match(first, /data-wdes-patch/);
      assert.match(first, /font-size: 33\.5px !important/);
      await page.locator('style[data-wdes-patch]').waitFor({ state: 'attached' });
      assert.equal(await page.locator('#headline').evaluate(node => getComputedStyle(node).fontSize), '33.5px');
      await page.goto(options.url + '?view=compact');
      tab = await review('Undo last source edit');
      assert.match(await tab.locator('pre').innerText(), /− #headline \{/);
      await confirm(tab, '#save', 'undone');
      assert.equal(source(), html);
      await page.locator('style[data-wdes-patch]').waitFor({ state: 'detached' });
      await click('Pick');
      await page.locator('#headline').click();
      await click('Parent');
      await click('Generate');
      assert.equal((await event('generate')).selector, '#card');
      await click('Action first');
      const previewColor = await page.locator('#card button').evaluate(b => getComputedStyle(b).backgroundColor);
      tab = await review('Review');
      assert.match(await tab.locator('pre').innerText(), /#card > button:nth-child\(2\)/);
      assert.equal(source(), html);
      await confirm(tab, '#save', 'applied');
      await page.locator('style[data-wdes-patch]').waitFor({ state: 'attached' });
      assert.equal(await page.locator('#card button').evaluate(b => getComputedStyle(b).backgroundColor), previewColor);
      assert.equal(await page.locator('#card button').evaluate(b => {
        b.setAttribute('aria-pressed', 'true');
        return getComputedStyle(b).backgroundColor;
      }), 'rgb(23, 54, 75)');
      tab = await review('Undo last source edit');
      await confirm(tab, '#save', 'undone');
      assert.equal(source(), html);
      await page.locator('style[data-wdes-patch]').waitFor({ state: 'detached' });
      await click('Pick');
      await page.locator('#headline').click();
      await click('Compact');
      tab = await review('Review');
      fs.writeFileSync(file, html + 'outside edit');
      assert.match((await confirm(tab, '#save', 'rejected')).message, /Source changed/);
      assert.equal(source(), html + 'outside edit');
      await page.close();
      await session;
      fs.writeFileSync(file, first.replace('33.5px', '44px'));
      assert.throws(() => createEditor(options, parseVariants, sameTarget).undo(), /Source changed/);
      fs.writeFileSync(file, first + 'outside edit');
      assert.throws(() => createEditor(options, parseVariants, sameTarget).undo(), /Source changed/);
      fs.writeFileSync(file, first);
      const result = execFileSync(binary, ['live', '--url', file, '--undo'], { encoding: 'utf8' });
      assert.equal(JSON.parse(result).event, 'undone');
      assert.equal(source(), html);
    }
    await Promise.race([test(), session.then(() => new Promise(() => {}))]);
  } finally { await browser.close(); }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
