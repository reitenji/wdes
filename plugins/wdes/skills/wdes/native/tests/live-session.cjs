'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { inspect, parseVariants, sameTarget } = require('../../scripts/live.cjs');

async function run() {
  const file = process.argv[2];
  const id = randomBytes(10).toString('hex');
  const dir = path.join(require('node:os').tmpdir(), 'wdes-live-' + id);
  fs.mkdirSync(dir, { mode: 0o700 });
  const connect = (reply, cwd, view = false, portable = false) => {
    const args = ['live-poll', '--session', id, '--assistant', 'codex'];
    if (reply) args.push('--reply');
    if (view) args.push('--view');
    if (portable) args.unshift(path.resolve(__dirname, '../../scripts/wdes.cjs'));
    const child = spawn(portable ? process.execPath : process.argv[3], args, { cwd, timeout: 45000 });
    child.stdin.end(reply);
    return new Promise((resolve, reject) => {
      let out = '', error = '';
      child.stdout.on('data', chunk => out += chunk);
      child.stderr.on('data', chunk => error += chunk);
      child.on('error', reject);
      child.on('close', code => {
        if (code !== 0) return reject(Error(error));
        try { resolve(JSON.parse(out)); } catch (e) { reject(e); }
      });
    });
  };
  const config = {
    session: id,
    url: pathToFileURL(file).href, variants: path.join(dir, 'variants.json'),
    scan: fs.readFileSync('../scripts/live-scan.js', 'utf8'),
    typography: fs.readFileSync('../scripts/live-type.js', 'utf8'),
    panel: fs.readFileSync('../scripts/live-panel.js', 'utf8'),
    options: fs.readFileSync('../scripts/live-options.js', 'utf8'),
  };
  assert(!sameTarget(pathToFileURL(path.dirname(file)).href, new URL(config.url)));
  assert(!sameTarget('https://example.org', new URL('http://localhost:5173')));
  const propose = (selector, styles) => JSON.stringify({
    selector, variants: [{ name: 'Reading', styles }, { name: 'Compact', styles: { 'font-size': '19px' } }],
  });
  assert.throws(() => parseVariants(propose('#title', { position: 'fixed' })));
  assert.throws(() => parseVariants(propose('#title', { color: 'url(example)' })));
  const browser = await chromium.launch({ executablePath: process.env.WDES_CHROMIUM });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(10000);
    const events = [];
    const session = inspect(page, config, message => events.push(message));
    const test = async () => {
      const next = async event => {
        for (let i = 0; i < 100 && !events.length; i++) await sleep(100);
        const received = events.shift();
        assert.equal(received?.event, event, JSON.stringify(received));
        return received;
      };
      assert.equal((await next('ready')).variants, config.variants);
      assert.equal((await next('selected')).findings.length, 4);
      const panel = page.locator('[data-wdes-live]');
      const initialSize = page.viewportSize();
      await page.setViewportSize({ width: 320, height: 844 });
      await panel.locator('#assistant').click();
      assert(await panel.locator('section').evaluate(el => el.scrollWidth === el.clientWidth));
      assert.match(await panel.locator('#connect-prompt').inputValue(), new RegExp(id));
      await panel.locator('#assistant').click();
      await page.setViewportSize(initialSize);
      const click = name => panel.getByRole('button', { name, exact: true }).click();
      await click('Pick');
      await page.locator('#small').click();
      assert.equal((await next('selected')).selector, '#small');
      assert.equal(await page.locator('#small').textContent(), '');
      await page.locator('#small').evaluate(button => button.setAttribute('aria-label', 'Open'));
      await panel.locator('[data-findings]').getByText('A11Y-002').waitFor({ state: 'detached' });
      await click('Pick');
      const title = page.locator('#title');
      const before = await title.getAttribute('style');
      await title.click();
      assert.equal((await next('selected')).selector, '#title');
      const profile = panel.locator('#profile');
      await profile.locator('summary').click();
      await profile.locator('li').first().waitFor();
      assert.match(await profile.locator('li').first().textContent(), /12 chars · \d+ px · \d+%/);
      await profile.locator('summary').click();
      const alternatives = panel.locator('.variants button');
      for (const tab of ['Type', 'Wrap', 'Layout', 'Color']) {
        await click(tab);
        assert.equal(await alternatives.count(), 3);
        await alternatives.first().click();
        assert.notEqual(await title.getAttribute('style'), before);
        await page.keyboard.press('ArrowRight');
        assert.equal(await alternatives.nth(1).getAttribute('aria-pressed'), 'true');
        await click('Choose');
        const chosen = await next('choice');
        assert.equal(chosen.selector, '#title');
        assert(Object.keys(chosen.styles).length > 0);
        assert.equal(chosen.focus, { Type: 'typeset', Wrap: 'wrap', Layout: 'layout', Color: 'colorize' }[tab]);
        if (tab === 'Wrap') {
          assert.deepEqual(chosen.styles, { 'text-wrap-style': 'pretty' });
          assert.equal(await title.evaluate(el => getComputedStyle(el).textWrapStyle), 'pretty');
        }
        await click('Original');
        assert.equal(await title.getAttribute('style'), before);
      }
      fs.writeFileSync(config.variants, propose('#small', { padding: '8px' }));
      await next('rejected');
      fs.writeFileSync(config.variants, propose('#title', { 'font-size': '32px', 'line-height': '1.4' }));
      await next('previews');
      await click('Layout');
      await click('Custom');
      await click('Reading');
      assert.equal(await title.evaluate(el => getComputedStyle(el).fontSize), '32px');
      await click('Original');
      assert.equal(await title.getAttribute('style'), before);
      await click('Compact');
      await click('Choose');
      assert.deepEqual(await next('choice'), { event: 'choice', selector: '#title', name: 'Compact' });
      await page.keyboard.press('Escape');
      assert.equal(await title.getAttribute('style'), before);
      // Pick a nested component, expand to its parent, then request a page-specific design.
      await page.evaluate(() => {
        const card = document.createElement('article');
        card.id = 'plan';
        card.style.cssText = '--accent:#146549;display:grid;gap:12px;width:280px';
        card.innerHTML = '<h2>Private plan</h2><p>Private price</p><button>Select</button>';
        document.body.prepend(card);
      });
      const card = page.locator('#plan');
      const original = await card.getAttribute('style');
      await click('Pick');
      await card.locator('h2').click();
      await next('selected');
      await click('Parent');
      assert.equal((await next('selected')).selector, '#plan');
      await panel.locator('#brief').fill('Highlight the next action');
      assert.equal((await connect(null, dir)).event, 'wrong_project');
      const listening = connect();
      await panel.getByText('Codex', { exact: true }).waitFor();
      assert.equal((await connect()).event, 'busy');
      await click('Generate');
      const request = await next('generate');
      assert.deepEqual(await listening, request);
      await panel.getByText('Working', { exact: true }).waitFor();
      assert.equal(request.selector, '#plan');
      assert.equal(request.brief, 'Highlight the next action');
      assert.equal(request.context.parts[0].path, 'h2:nth-child(1)');
      assert.doesNotMatch(JSON.stringify(request), /Private plan|Private price|private form input/);
      const locked = panel.locator('#brief,#generate,#critique,#pick,#page,#rescan,#tools,#whole,#parent');
      assert.equal(await locked.count(), 9);
      assert(await locked.evaluateAll(nodes => nodes.every(n => n.matches(':disabled'))));
      assert.equal(await panel.locator('#pending').textContent(), request.brief);
      await panel.locator('#generate').evaluate(button => button.click());
      await click('Collapse');
      await click('Expand');
      assert(await panel.locator('#brief').isDisabled());
      const feedback = { selector: request.selector, requestId: request.requestId, message: 'Keep the action visible.' };
      assert.equal((await connect(JSON.stringify(feedback))).event, 'previews');
      await next('previews');
      assert(await locked.evaluateAll(nodes => nodes.every(n => !n.matches(':disabled'))));
      await click('Tools');
      assert.equal(await alternatives.count(), 3);
      await alternatives.first().click();
      assert.notEqual(await card.locator('h2').getAttribute('style'), null);
      await click('Collapse');
      assert.notEqual(await card.locator('h2').getAttribute('style'), null);
      await click('Expand');
      await click('Original');
      assert.equal(await card.getAttribute('style'), original);
      assert.equal(await card.locator('h2').getAttribute('style'), null);
      const reply = (requestId, path) => JSON.stringify({ selector: '#plan', requestId,
        variants: [{ name: 'Lead action', styles: { gap: '16px' },
          parts: [{ path, styles: { 'border-radius': '18px' } }] }] });
      const action = 'button:nth-child(3)';
      assert.throws(() => parseVariants(reply(request.requestId, action + ', body')));
      await panel.locator('#brief').fill('Focus on the button');
      await click('Generate');
      const latest = await next('generate');
      assert.deepEqual(await connect(), latest);
      assert.equal((await connect(reply(request.requestId, action))).event, 'rejected');
      fs.writeFileSync(config.variants, reply(request.requestId, action));
      await next('rejected');
      const response = await connect(reply(latest.requestId, action));
      assert.equal(response.event, 'previews');
      await next('previews');
      await click('Lead action');
      assert.equal(await card.locator('button').evaluate(b => b.style.borderRadius), '18px');
      assert.equal(await page.locator('#small').evaluate(b => b.style.borderRadius), '');
      await click('Choose');
      assert.equal((await next('choice')).parts[0].path, action);
      assert.equal((await connect()).name, 'Lead action');
      await panel.locator('#brief').fill('What should change?');
      await click('Critique');
      const critique = await next('generate');
      assert.equal(critique.intent, 'critique');
      assert.equal(critique.history.at(-1).brief, 'Focus on the button');
      assert.equal(critique.current.name, 'Lead action');
      assert.equal(critique.current.parts[0].styles['border-radius'], '18px');
      assert.equal((await connect()).requestId, critique.requestId);
      await panel.getByText('Working', { exact: true }).waitFor();
      assert(await panel.locator('#original').isDisabled());
      await page.keyboard.press('Escape');
      assert.equal(await card.evaluate(b => b.style.gap), '16px');
      const message = 'The action competes with the price. Keep its shape and tighten the gap.';
      const answer = { selector: '#plan', requestId: critique.requestId, message };
      assert.throws(() => parseVariants(JSON.stringify({ ...answer, message: 'x'.repeat(1500) })));
      assert.equal((await connect(JSON.stringify(answer))).event, 'previews');
      await next('previews');
      await panel.getByText(message, { exact: true }).waitFor();
      assert.equal(await card.evaluate(b => b.style.gap), '16px');
      await panel.locator('#brief').fill('Keep the rounded action and try that.');
      await click('Refine');
      const follow = await next('generate');
      assert.equal(follow.intent, 'refine');
      assert.equal(follow.history.at(-1).message, message);
      assert.equal(follow.current.styles.gap, '16px');
      assert.equal(await card.evaluate(b => b.style.gap), '16px');
      await connect();
      const refined = JSON.parse(reply(follow.requestId, action));
      refined.message = 'The price and action are now closer together.';
      refined.variants[0].styles.gap = '8px';
      assert.equal((await connect(JSON.stringify(refined))).event, 'previews');
      await next('previews');
      assert.equal(await card.evaluate(b => b.style.gap), '8px');
      await click('Previous');
      assert.equal(await card.evaluate(b => b.style.gap), '16px');
      await card.locator('button').evaluate(b => b.style.color = 'green');
      await page.keyboard.press('Escape');
      assert.equal(await card.getAttribute('style'), original);
      assert.equal(await card.locator('button').evaluate(b => b.style.cssText), 'color: green;');
      await click('Page');
      assert.equal((await next('selected')).selector, null);
      assert.equal(await panel.locator('#conversation').textContent(), '');
      await page.evaluate(() => {
        const section = document.createElement('section');
        section.style.minHeight = '1600px';
        section.innerHTML = '<div><div><div><div><b>Deep</b></div></div></div></div>';
        document.body.append(section);
      });
      await click('Whole page');
      await next('selected');
      const whole = await next('generate');
      assert.equal(whole.context.target.tag, 'body');
      const deep = whole.context.parts.find(p => p.tag === 'b');
      assert(deep);
      assert.equal(whole.view, undefined);
      const received = await connect(null, undefined, true);
      const png = fs.readFileSync(received.view.path);
      assert.equal(png.readUInt32BE(16), received.view.width);
      assert(png.readUInt32BE(20) >= 1600);
      assert.equal(received.view.cropped, false);
      const pageDesign = { selector: whole.selector, requestId: whole.requestId,
        message: 'Align the page hierarchy.', variants: [{ name: 'Station', styles: { color: 'navy' },
          parts: [{ path: deep.path, styles: { 'font-family': 'monospace' } }] }] };
      assert.equal((await connect(JSON.stringify(pageDesign))).event, 'previews');
      await next('previews');
      await click('Station');
      assert.equal(await page.locator('section b').evaluate(b => b.style.fontFamily), 'monospace');
      await click('Original');
      assert.equal(await page.locator('section b').evaluate(b => b.style.fontFamily), '');
      await page.reload();
      assert.equal((await next('selected')).selector, null);
      assert.equal(await panel.count(), 1);
      const finalPoll = connect();
      await panel.getByText('Codex', { exact: true }).waitFor();
      await page.close();
      assert.equal((await finalPoll).event, 'exit');
    };
    await Promise.all([session, test()]);
    events.length = 0;
    const live = await browser.newPage({ viewport: { width: 1120, height: 760 } });
    live.setDefaultTimeout(6000);
    process.chdir(path.resolve(__dirname, '../..'));
    const design = inspect(live, { ...config, focus: 'design', selector: '#title', images: ['assets/wdes.png'] }, e => events.push(e));
    const dock = live.locator('[data-wdes-live]');
    const button = name => dock.getByRole('button', { name, exact: true });
    await dock.locator('#direction').waitFor();
    await dock.locator('#direction').selectOption('layout');
    await dock.locator('#amount').selectOption('2');
    await dock.locator('#brief').fill('Compare two arrangements');
    const waiting = connect();
    await dock.getByText('Codex', { exact: true }).waitFor();
    assert.equal(events.filter(e => e.event === 'generate').length, 0);
    await button('Generate').click();
    const req = await waiting;
    assert.equal(req.direction, 'layout');
    assert.equal(req.count, 2);
    assert(await dock.locator('#amount').isDisabled());
    const options = { ...JSON.parse(propose('#title', { color: 'navy' })), requestId: req.requestId,
      message: 'Compare the emphasis at the same viewport.' };
    assert.equal((await connect(JSON.stringify(options))).event, 'previews');
    await button('Next design').click();
    assert.equal(await live.locator('#title').evaluate(h => h.style.fontSize), '19px');
    await button('Previous design').click();
    assert.equal(await live.locator('#title').evaluate(h => h.style.color), 'navy');
    await button('Original').click();
    assert.equal(await live.locator('#title').evaluate(h => h.style.color), '');
    await button('Show design').click();
    assert.equal(await live.locator('#title').evaluate(h => h.style.color), 'navy');
    for (const width of [320, 390, 1280]) {
      await live.setViewportSize({ width, height: 780 });
      assert(await dock.locator('section').evaluate(el => el.scrollWidth === el.clientWidth));
    }
    await button('Original').click();
    await live.evaluate(() => {
      const field = document.createElement('input');
      field.value = 'Unsaved draft';
      field.id = 'draft';
      document.body.append(field);
    });
    const layout = {
      html: '<main><h1>Intercity</h1><details><summary>Departures</summary>14:32</details><img src="wdes.png" alt="Rail" width="40"></main>',
      css: 'main{display:grid;grid-template-columns:2fr 1fr}@media(max-width:500px){main{display:block}}',
    };
    const listeningForConcept = connect(null, undefined, true, true);
    await dock.getByText('Codex', { exact: true }).waitFor();
    await dock.locator('#direction').selectOption('concept');
    await dock.locator('#brief').fill('Try a new timetable structure');
    await button('Generate').click();
    const request = await listeningForConcept;
    assert.equal(request.direction, 'concept');
    assert.deepEqual(request.images, ['wdes.png']);
    const maskedOriginal = fs.readFileSync(request.view.path);
    assert.equal(request.view.concept, undefined);
    const proposeLayout = (requestId, concept) => JSON.stringify({ selector: request.selector, requestId,
      message: 'Separate the train from the time.', lang: 'tr', variants: [
        { name: 'New hierarchy', concept }, { name: 'Text only', styles: { color: 'purple' } },
      ] });
    assert.equal((await connect(proposeLayout(request.requestId, { ...layout, html: '<script>alert()</script>' }))).event, 'rejected');
    assert.equal((await connect()).requestId, request.requestId);
    const reply = await connect(proposeLayout(request.requestId, layout), undefined, false, true);
    assert.equal(reply.event, 'previews');
    const dialog = dock.locator('dialog[open]');
    const frame = dock.frameLocator('iframe');
    await frame.getByText('Intercity').waitFor();
    await frame.getByAltText('Rail').evaluate(img => img.decode());
    assert.equal(await frame.locator('html').getAttribute('lang'), 'tr');
    assert.equal(await dialog.locator('iframe').evaluate(el => el.contentDocument), null);
    assert.equal(await live.locator('body h1').count(), 1);
    assert.equal(await frame.locator('main').evaluate(el => getComputedStyle(el).display), 'grid');
    await button('Phone').click();
    assert.equal(await frame.locator('main').evaluate(el => getComputedStyle(el).display), 'block');
    await button('Next design').click();
    assert.equal(await dialog.count(), 0);
    assert.equal(await live.locator('#title').evaluate(el => el.style.color), 'purple');
    await button('Previous design').click();
    await frame.getByText('Intercity').waitFor();
    assert.equal(await live.locator('#title').evaluate(el => el.style.color), '');
    const refine = connect(null, undefined, true, true);
    await dock.getByText('Codex', { exact: true }).waitFor();
    await dock.locator('#brief').fill('Keep the hierarchy, take the color from option two and show a night service.');
    await button('Generate').click();
    const nextLayout = await refine;
    assert.deepEqual(nextLayout.current, { name: 'New hierarchy', concept: layout });
    assert.deepEqual(nextLayout.directions, {
      requestId: request.requestId, selected: 1,
      variants: JSON.parse(proposeLayout(request.requestId, layout)).variants,
    });
    assert.doesNotMatch(JSON.stringify(nextLayout), /srcdoc|data:image/);
    assert.ok(maskedOriginal.equals(fs.readFileSync(nextLayout.view.path)),
      'The concept dialog must not cover the masked original during refinement.');
    assert.ok(fs.existsSync(nextLayout.view.concept.path));
    assert.equal(await button('Phone').isDisabled(), true);
    assert.equal(await dock.locator('#brief').isDisabled(), true);
    await live.keyboard.press('Escape');
    assert.equal(await dialog.count(), 1);
    const blended = JSON.parse(proposeLayout(nextLayout.requestId, {
      html: layout.html.replace('Intercity', 'Night train'), css: layout.css + 'h1{color:purple}',
    }));
    blended.variants.pop();
    assert.equal((await connect(JSON.stringify(blended))).event, 'previews');
    await frame.getByText('Night train').waitFor();
    assert.equal(await frame.locator('h1').evaluate(el => getComputedStyle(el).color), 'rgb(128, 0, 128)');
    const again = connect();
    await dock.getByText('Codex', { exact: true }).waitFor();
    await dock.locator('#direction').selectOption('critique');
    await dock.locator('#brief').fill('What carried over from the second direction?');
    await button('Critique').click();
    const review = await again;
    assert.deepEqual(review.directions, nextLayout.directions);
    assert.equal(review.current.concept.html, blended.variants[0].concept.html);
    assert.equal((await connect(JSON.stringify({ selector: request.selector, requestId: review.requestId,
      message: 'Only its color.' }))).event, 'previews');
    await button('Previous').click();
    await frame.getByText('Intercity').waitFor();
    for (const width of [320, 390, 1280]) {
      await live.setViewportSize({ width, height: 780 });
      assert(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
      assert(await dialog.locator('iframe').evaluate(el => el.clientHeight > 160));
    }
    const chosen = connect();
    await button('Choose').click();
    const decision = await chosen;
    assert.equal(decision.event, 'choice');
    assert.equal(decision.concept, true);
    assert.equal(decision.styles, undefined);
    assert.equal(decision.name, 'New hierarchy');
    assert.equal(decision.requestId, request.requestId);
    assert.match(await dock.getByRole('status').innerText(), /same AI chat/);
    for (const [width, height] of [[320, 640], [844, 390], [1280, 780]]) {
      await live.setViewportSize({ width, height });
      // Wide system fonts can push the copy button onto a third row.
      await button('Copy request').evaluate((el, wrap) => el.style.flexBasis = wrap ? '100%' : '', width === 320);
      const bounds = await dock.locator('section').boundingBox();
      const hint = await dock.getByRole('status').boundingBox();
      assert.ok(await dialog.locator('iframe').evaluate(el => el.clientHeight > 130));
      assert.ok(hint.y + hint.height <= bounds.y + bounds.height,
        `Keep the implementation hint in view at ${width} × ${height}`);
    }
    await live.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: async text => { window.copied = text; },
    } }));
    await button('Copy request').click();
    const copied = await live.evaluate(() => window.copied);
    assert.ok(copied.includes(request.requestId) && copied.includes('design 1'));
    assert.ok(!copied.includes(id) && !copied.includes(decision.name));
    await live.evaluate(() => { navigator.clipboard.writeText = async () => { throw Error('Denied'); }; });
    await button('Copy request').click();
    const manual = dock.getByRole('textbox', { name: 'Implementation request' });
    await manual.waitFor();
    assert.equal(await manual.inputValue(), copied);
    assert.equal(await manual.evaluate(el => el.selectionEnd - el.selectionStart), copied.length);
    await live.keyboard.press('Escape');
    assert.equal(await dialog.count(), 0);
    assert(await manual.isHidden() && await button('Copy request').isHidden());
    assert.equal(await live.locator('#draft').inputValue(), 'Unsaved draft');
    assert.equal(await live.locator('#title').evaluate(el => el.style.color), '');
    await live.setViewportSize({ width: 1100, height: 850 });
    await live.evaluate(() => {
      const card = document.createElement('main');
      card.id = 'return';
      card.style.cssText = 'position:absolute;left:250px;top:90px;width:600px;height:530px;box-sizing:border-box';
      card.innerHTML = '<h1>Return</h1><p>Choose a method</p><button>Continue</button>';
      document.body.append(card);
    });
    const card = live.locator('#return');
    await button('Pick').click();
    await card.click({ position: { x: 4, y: 4 } });
    const separate = connect();
    await dock.getByText('Codex', { exact: true }).waitFor();
    await button('Generate').click();
    const fresh = await separate;
    assert.equal(fresh.directions, undefined);
    assert.deepEqual(fresh.history, []);
    assert.equal((await connect(JSON.stringify({ selector: fresh.selector, requestId: fresh.requestId,
      message: 'Check the return method.' }))).event, 'previews');
    await button('Tools').click();
    await dock.locator('.variants button').filter({ hasText: 'Action first' }).click();
    const bounds = await card.boundingBox();
    assert.ok((await dock.locator('section').boundingBox()).y >= bounds.y + bounds.height,
      'Tools must make room for the selection when the compact controls fit below it.');
    await button('Next design').click();
    assert.doesNotMatch(await dock.locator('#name').innerText(), /Action first/);
    await button('Original').click();
    await button('Show design').click();
    await button('Original').click();
    await button('Tools').click();
    assert.ok(await dock.locator('.variants').isVisible());
    await live.close();
    await design;
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
