'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const [, , file, reportId] = process.argv;
const hash = value => createHash('sha256').update(value).digest('hex');
const digest = value => hash(JSON.stringify(value));
const labels = ['First </script><script>alert(7)</script>', 'Second'];

async function run() {
  const browser = await chromium.launch(process.env.WDES_BALLOT_SHELL === '1'
    ? { headless: true } : { executablePath: process.env.WDES_CHROMIUM });
  try {
    const receipts = new Set();
    for (const first of [0, 1]) {
      const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
      page.setDefaultTimeout(30000);
      const issues = [];
      page.on('pageerror', error => issues.push(error.message));
      page.on('dialog', dialog => { issues.push(dialog.message()); void dialog.dismiss() });
      page.on('request', req => { if (/^https?:/.test(req.url())) issues.push(req.url()) });
      // Force both sides deterministically while leaving receipt IDs random.
      await page.addInitScript(bit => {
        const random = crypto.getRandomValues.bind(crypto);
        crypto.getRandomValues = bytes => {
          random(bytes);
          bytes[0] = performance.getEntriesByType('navigation')[0]?.type === 'reload' ? 1 - bit : bit;
          return bytes;
        };
        if (bit === 1) Object.defineProperty(window, 'localStorage', { get() { throw Error() } });
      }, first);
      await page.goto(pathToFileURL(file).href);
      const { sources, images, viewports } = await page.locator('#data').evaluate(el => JSON.parse(el.textContent));
      assert.equal(digest({ sources, viewports }), reportId);
      const action = page.locator('#action');
      const choose = (name, value) => page.locator('input[name="' + name + '"][value="' + value + '"]').check();
      assert.equal(await page.locator('html').getAttribute('lang'), 'tr');
      assert.equal(await page.locator('input:checked').count(), 0);
      assert(await action.isDisabled());
      if (first) assert.match(await page.locator('#storage').innerText(), /Kayıt yapılamıyor/);
      const anonymous = async () => {
        assert.deepEqual(await page.locator('img').evaluateAll(async nodes => {
          await Promise.all(nodes.map(image => image.decode()));
          return nodes.map(image => Boolean(image.alt && image.naturalWidth && !image.draggable));
        }), [true,true]);
        const accessible = await page.locator('body').ariaSnapshot();
        assert.doesNotMatch(accessible, /WDES|First|Second|Page [12]|RWD-|Taşma|A11Y-/);
        assert.doesNotMatch(await page.locator('body').innerText(), /WDES|First|Second/);
        assert.doesNotMatch(await page.title(), /WDES|First|Second/);
      };
      for (let i = 0; i < 2; i++) {
        const frames = images[i].map(src => hash(Buffer.from(src.split(',')[1], 'base64')));
        assert.deepEqual(sources[i], { label: labels[i], source: i + 1, fingerprint: digest({ viewports, frames }) });
        await page.locator('#viewport').selectOption({ index: i });
        await anonymous();
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.deepEqual(await page.locator('img').evaluateAll(nodes => nodes.map(img => img.src)),
          [images[first][i], images[1 - first][i]]);
      }
      await page.locator('#onlyB').click();
      assert.equal(await page.locator('img:visible').count(), 1);
      await anonymous();
      await choose('typography', 'A');
      if (!first) {
        await page.reload();
        assert(await page.locator('input[name=typography][value=A]').isChecked());
        assert.equal(await page.locator('img').first().getAttribute('src'), images[first][0]);
      }
      await choose('character', 'B');
      await choose('clarity', 'tie');
      assert(await action.isDisabled());
      await choose('overall', 'skip');
      await anonymous();
      await action.click();
      const download = async () => {
        // The expected result is a downloaded file. No document navigation follows.
        const [file] = await Promise.all([page.waitForEvent('download'), action.click({noWaitAfter:true})]);
        assert.equal(await file.failure(), null);
        assert.match(file.suggestedFilename(), /^wdes-[a-f0-9]{32}\.json$/);
        return require('node:stream/consumers').json(await file.createReadStream());
      };
      assert.deepEqual(await page.locator('.names b').allTextContents(),
        ['A · ' + labels[first], 'B · ' + labels[1 - first]]);
      const initial = await download();
      assert.match(initial.receiptId, /^[0-9a-f]{32}$/);
      receipts.add(initial.receiptId);
      assert.deepEqual(initial, {
        schema: 'wdes.blind.v1', reportId, receiptId: initial.receiptId,
        mapping: { A: sources[first], B: sources[1 - first] }, viewports,
        blind: { typography: 'A', character: 'B', clarity: 'tie', overall: 'skip' }, afterReveal: null,
      });
      await choose('overall', 'B');
      if (!first) await page.reload();
      const revised = await download();
      assert.deepEqual(revised, { ...initial, afterReveal: { ...initial.blind, overall: 'B' } });
      fs.writeFileSync(path.join(path.dirname(file), 'review-' + first + '.json'), JSON.stringify(revised), { flag: 'wx' });
      if (!first) {
        const valid = await page.evaluate(() => JSON.parse(localStorage.getItem(localStorage.key(0))));
        for (const bad of ['{invalid', JSON.stringify({...valid,receiptId:[valid.receiptId]}),
            JSON.stringify({...valid,blind:{...valid.blind,overall:['A']}})]) {
          await page.evaluate(raw => localStorage.setItem(localStorage.key(0), raw), bad);
          await page.reload();
          assert(await page.locator('main').isHidden());
          assert(await page.getByRole('alert').isVisible());
        }
      }
      assert.deepEqual(issues, []);
      await page.close();
    }
    assert.equal(receipts.size, 2);
  } finally {
    await browser.close();
  }
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
