'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const [, , cli, dir] = process.argv;
const run = (...args) => JSON.parse(execFileSync(cli, args, { cwd: dir, encoding: 'utf8' }));
const local = file => pathToFileURL(path.join(dir, file)).href;
const labels = ['One </script><script>alert(1)</script>', 'Two', 'Üç', 'Four'];
const names = ['typography', 'character', 'clarity', 'overall'];

async function check(browser, count) {
  const tr = count === 3, lang = tr ? 'tr' : 'en';
  const letters = 'ABCD'.slice(0, count).split('');
  const last = letters.at(-1);
  const file = 'review-' + count + '.html', out = 'summary-' + count + '.html';
  const args = ['compare', '--blind', '--viewports', '390x844,1280x780', '--out', file];
  if (tr) args.push('--first-screen');
  for (const [index, letter] of letters.entries()) {
    const html = '<!doctype html><html lang="' + lang + '"><meta name="viewport" content="width=device-width">' +
      '<main style="height:1450px"><h1>Task ' + index + '</h1></main>';
    const fixture = letter + '-' + count + '.html';
    fs.writeFileSync(path.join(dir, fixture), html, {flag:'wx'});
    args.push('--page', fixture, '--label', labels[index]);
  }
  const status = run(...args);
  assert.equal(status.firstScreen, tr);
  assert.equal(status.language, lang);
  assert.deepEqual(Object.keys(status).sort(), ['blind', 'firstScreen', 'language', 'reportId', 'viewports']);
  const page = await browser.newPage({ viewport: {width:320, height:700} });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('dialog', dialog => { errors.push(dialog.message()); void dialog.dismiss() });
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()) });
  await page.goto(local(file));
  const { images, sources, viewports, firstScreen } = await page.locator('#data').evaluate(e => JSON.parse(e.textContent));
  const hash = value => createHash('sha256').update(value).digest('hex');
  assert.equal(hash(JSON.stringify({sources,viewports,firstScreen})), status.reportId);
  for (const [i, source] of sources.entries()) {
    const frames = images[i].map(src => hash(Buffer.from(src.split(',')[1], 'base64')));
    assert.deepEqual(source, {label: labels[i], source: i + 1, fingerprint: hash(JSON.stringify({viewports,frames}))});
  }
  const fit = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const key = 'wdes.blind.v2.' + status.reportId;
  const order = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).order, key);
  assert.deepEqual([...order].sort(), letters.map((_, i) => i));
  const anonymous = async () => {
    const tree = await page.locator('body').ariaSnapshot();
    for (const label of labels) assert(!tree.includes(label));
    assert.equal(await page.locator('#key').innerText(), '');
    assert.deepEqual(await page.locator('.names b').allTextContents(), letters);
    await fit();
  };
  const action = page.locator('#action');
  assert(await action.isDisabled());
  assert.equal(await page.locator('img:visible').count(), 1);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'viewport');
  await page.locator('#viewport').selectOption({index:1});
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'actual');
  await page.keyboard.press('Enter');
  const preview = page.locator('img:visible');
  await preview.evaluate(node => node.decode());
  assert.equal(await preview.evaluate(el => el.clientWidth), 1280);
  assert(await page.locator('.images').evaluate(el => el.scrollWidth > el.clientWidth));
  await fit();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'both');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('img:visible').count(), count);
  assert(await page.locator('#actual').isHidden());
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'viewport');
  await page.locator('#viewport').selectOption({index:0});
  await page.keyboard.press('Tab');
  for (const [i, letter] of letters.entries()) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'only' + letter);
    await page.keyboard.press('Enter');
    const img = page.locator('img:visible');
    await img.evaluate(node => node.decode());
    assert.equal(await img.getAttribute('src'), images[order[i]][0]);
    if (tr) assert(await page.locator('.images').evaluate(el => el.scrollHeight <= el.clientHeight + 1));
    await anonymous();
  }
  for (let i = 0; i < count; i++) await page.keyboard.press('Shift+Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'both');
  await page.keyboard.press('Enter');
  await page.setViewportSize({width:1280,height:850});
  await anonymous();
  const choose = (name, value) => page.locator('input[name="' + name + '"][value="' + value + '"]').check();
  const answers = { typography: last, character: 'tie', clarity: 'skip', overall: 'C' };
  for (const letter of letters) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'only' + letter);
  }
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'images');
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.name), names[0]);
  await page.keyboard.press('Space');
  for (let i = 1; i < count; i++) await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('input:checked').inputValue(), last);
  await page.reload();
  assert.deepEqual(await page.locator('img').evaluateAll(imgs => imgs.map(img => img.src)), order.map(n => images[n][0]));
  for (const key of names.slice(1)) await choose(key, answers[key]);
  await anonymous();
  await action.click();
  assert.deepEqual(await page.locator('#key dd').allTextContents(), order.map(n => labels[n]));
  await choose('overall','B');
  await page.reload();
  const [download] = await Promise.all([page.waitForEvent('download'), action.click({noWaitAfter:true})]);
  const receipt = path.join(dir, 'vote-' + count + '.json');
  await download.saveAs(receipt);
  const record = JSON.parse(fs.readFileSync(receipt, 'utf8'));
  assert.deepEqual(Object.keys(record).sort(), ['afterReveal','blind','firstScreen','mapping','receiptId','reportId','schema','viewports']);
  assert.match(record.receiptId,/^[a-f0-9]{32}$/);
  assert.deepEqual(record.viewports,viewports);
  assert.equal(record.schema,'wdes.blind.v2');
  assert.equal(record.reportId,status.reportId);
  assert.equal(record.firstScreen,tr);
  assert.deepEqual(record.blind, answers);
  assert.deepEqual(record.afterReveal, {...answers, overall:'B'});
  assert.deepEqual(record.mapping, Object.fromEntries(letters.map((letter,i) => [letter,sources[order[i]]])));
  const result = run('feedback',receipt,receipt,'--lang',lang,'--out',out);
  assert.equal(result.duplicatesIgnored,1);
  assert.equal(result.blind.character.ties,1);
  assert.equal(result.blind.clarity.skipped,1);
  assert.equal(result.blind.overall.bySource[order[2]],1);
  assert.equal(result.afterReveal.overall.bySource[order[1]],1);
  assert.equal(result.blind.typography.byPosition[count-1],1);
  assert.deepEqual(result.presentations,[{order:order.map(i=>i+1),receipts:1}]);
  await page.evaluate(key => {
    const state = JSON.parse(localStorage.getItem(key));
    state.order[1] = state.order[0];
    localStorage.setItem(key,JSON.stringify(state));
  },key);
  await page.reload();
  assert(await page.locator('main').isHidden());
  assert(await page.locator('#error').isVisible());
  await page.goto(local(out));
  assert.equal(await page.locator('html').getAttribute('lang'),lang);
  assert.equal(await page.locator('tbody').count(),2);
  assert.equal(await page.locator('tbody').first().locator('tr:last-child .choice').nth(order[2]).innerText(),'1');
  await page.locator('summary').press('Enter');
  await page.locator('#audit').waitFor();
  for (const width of [320,390,768,1280]) {
    await page.setViewportSize({width,height:800});
    await fit();
  }
  assert.deepEqual(errors,[]);
  await page.close();
}

async function main() {
  const browser = await chromium.launch(process.env.WDES_BALLOT_SHELL === '1'
    ? { headless:true } : { executablePath:process.env.WDES_CHROMIUM });
  try {
    for (const count of [3,4]) await check(browser,count);
  } finally { await browser.close() }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
