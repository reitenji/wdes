'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function checkInteractionColors(page, skill) {
  const { authoredPaint, paintGuard } = require(path.join(skill, 'scripts/paint.cjs'));
  const live = fs.readFileSync(path.join(skill, 'scripts/live-options.js'), 'utf8');
  await page.setContent(`<!doctype html><style>
    main { --accent:#124455; --on-accent:white }
    main.dark { --accent:#f5d36c; --on-accent:#161616 }
    button { background:#593419; color:white; padding:14px }
    button:focus-visible { outline:3px solid blue }
    #custom:focus-visible { background:#194332 }
    #custom:hover { background:#441163 }
    button[aria-pressed=true] { background:#151518 }
  </style><main><button id="plain">Plain</button><button id="custom">With states</button></main>`);
  const solid = () => page.evaluate('(' + live + ')(document.querySelector("#plain"),"colorize","#plain").variants.find(v=>v.name==="Solid").styles');
  const styles = await solid();
  assert.equal(styles.color, 'var(--on-accent)');
  assert.equal(styles['background-color'], 'var(--accent)');
  const targets = ['#plain', '#custom'];
  const masks = await page.evaluate(authoredPaint, targets);
  const paint = Object.entries(styles).map(([key, value]) => key + ':' + value + ' !important').join(';');
  await page.addStyleTag({ content: targets.map((id, i) => id + paintGuard(masks[i]) + '{' + paint + '}').join('\n') });
  const background = id => page.locator(id).evaluate(el => getComputedStyle(el).backgroundColor);
  await page.mouse.move(400, 300);
  for (const id of targets) assert.equal(await background(id), 'rgb(18, 68, 85)');
  await page.keyboard.press('Tab');
  assert.equal(await background('#plain'), 'rgb(18, 68, 85)');
  assert.equal(await page.locator('#plain:focus-visible').evaluate(el => getComputedStyle(el).outlineWidth), '3px');
  await page.keyboard.press('Tab');
  assert.equal(await background('#custom'), 'rgb(25, 67, 50)');
  await page.locator('#custom').hover();
  assert.equal(await background('#custom'), 'rgb(68, 17, 99)');
  await page.locator('main').evaluate(el => el.classList.add('dark'));
  assert.equal(await background('#plain'), 'rgb(245, 211, 108)');
  assert.equal(await page.locator('#plain').evaluate(el => getComputedStyle(el).color), 'rgb(22, 22, 22)');
  await page.locator('#plain').evaluate(el => el.setAttribute('aria-pressed', 'true'));
  assert.equal(await background('#plain'), 'rgb(21, 21, 24)');
  await page.locator('main').evaluate(el => el.style.setProperty('--on-accent', 'white'));
  assert.notEqual((await solid()).color, 'var(--on-accent)');
  // An unrelated field also puts :focus-within on html, body and main.
  await page.setContent(`<style>button{background:black;color:white}
    .tools:focus-within #save { background:navy;color:yellow }
    .tools:focus-within #more, .tools:focus-within a { background:navy;color:yellow }
    </style><main><input aria-label="Search"><div class="tools">
    <input aria-label="Edit"><button id="save">Save</button><span><button id="more">More</button></span>
    </div><input aria-label="Find"></main>`);
  const [save, more] = await page.evaluate(authoredPaint, ['#save', '#more']);
  for (const [id, mask] of [['#save',save], ['#more',more], ['#save',31]]) {
    const style = await page.addStyleTag({ content: id + paintGuard(mask) + '{background:green!important;color:white!important}' });
    const check = async expected => {
      await page.keyboard.press('Tab');
      assert.equal(await background(id), expected, id);
      assert.equal(await page.locator(id).evaluate(el=>getComputedStyle(el).color),
        expected==='rgb(0, 128, 0)' ? 'rgb(255, 255, 255)' : 'rgb(255, 255, 0)');
    };
    await check('rgb(0, 128, 0)');
    for (let i = 0; i < 3; i++) await check('rgb(0, 0, 128)');
    await check('rgb(0, 128, 0)');
    await page.keyboard.press('Tab');
    await style.evaluate(el => el.remove());
  }
}

async function check() {
  const skill = path.resolve(__dirname, '../plugins/wdes/skills/wdes');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wdes-review-'));
  const launcher = path.join(skill, 'scripts/wdes.cjs');
  const demo = spawnSync(process.execPath, [launcher, 'live', '--demo', '--lang', 'tr', '--once', '--focus', 'design'],
    { cwd: dir, encoding: 'utf8', timeout: 30000 });
  assert.equal(demo.status, 0, demo.stderr);
  const resultDemo = JSON.parse(demo.stdout);
  assert.equal(resultDemo.selector, '#headline');
  assert.ok(resultDemo.variants.length >= 2);
  const browser = await chromium.launch({ executablePath: process.env.WDES_CHROMIUM || undefined });
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror', err => errors.push(err.message));
    await page.route(/^https?:/, route => { errors.push('External request'); return route.abort(); });
    await checkInteractionColors(page, skill);
    await page.goto(pathToFileURL(path.join(skill, 'assets/preview.html')).href);
    const frame = page.frameLocator('iframe');
    const options = page.locator('#variants button');
    const fit = node => node.evaluate(el => el.scrollWidth <= el.clientWidth + 1);
    async function openDetails(expected) {
      const details = frame.locator('details').first();
      const summary = details.locator('summary');
      const content = details.getByText(expected);
      assert.equal(await details.evaluate(el => el.open), false);
      await summary.press('Enter');
      await content.waitFor({ state: 'visible' });
      assert.equal(await details.evaluate(el => el.open), true);
      await summary.press('Space');
      await content.waitFor({ state: 'hidden' });
      assert.equal(await details.evaluate(el => el.open), false);

      // Confirm that pointer events reach the newly navigated frame before clicking.
      await summary.hover();
      await details.locator('summary:hover').waitFor();
      await summary.click();
      await content.waitFor({ state: 'visible' });
      assert.equal(await details.evaluate(el => el.open), true);
      assert.ok((await details.innerText()).includes(expected));
    }
    await frame.getByText('Bern', { exact: true }).waitFor();
    assert.equal(await page.locator('iframe').getAttribute('sandbox'), '');
    assert.equal(await page.locator('iframe').evaluate(el => el.contentDocument), null);
    await page.getByRole('button', { name: 'Install WDES' }).click();
    const install = page.locator('#install-dialog');
    for (const [client, agent] of [['Codex','codex'], ['Claude Code','claude-code'], ['Cursor','cursor']]) {
      await install.getByRole('button', { name: client }).click();
      assert.equal(await install.locator('#command').inputValue(), 'npx skills add reitenji/wdes --skill wdes --agent ' + agent);
      for (const width of [320, 390, 451, 512, 1280]) {
        await page.setViewportSize({ width, height: 720 });
        assert.ok(await install.locator('#command').evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
        assert.ok(await install.locator('#copy-command').evaluate(el => el.scrollWidth <= el.clientWidth && el.clientHeight <= 44));
      }
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'install');
    await page.getByRole('button', { name: 'Phone' }).click();
    assert.equal((await page.locator('iframe').boundingBox()).width, 390);
    await page.getByRole('button', { name: 'Fit' }).click();
    await page.keyboard.press('ArrowRight');
    assert.equal(await options.last().getAttribute('aria-pressed'), 'true');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await options.nth(1).getAttribute('aria-pressed'), 'true');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
      configurable: true, value: { writeText: async text => { window.lastBrief = text; } },
    }));
    await page.getByRole('button', { name: 'Copy brief' }).click();
    assert.match(await page.evaluate(() => window.lastBrief), /Station board/);
    assert.ok(await page.locator('#copy .check').isVisible(), 'Phone users need visible copy confirmation');
    await options.last().click();
    assert.ok(!await page.locator('#copy .check').isVisible());
    await options.nth(1).click();
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
    await page.locator('#copy').click();
    await page.locator('dialog[open]').waitFor();
    assert.match(await page.locator('#brief').inputValue(), /Station board/);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'copy');

    await page.goto(pathToFileURL(path.join(skill, 'assets/preview.html')).href + '?example=exhibition&design=2#tr');
    assert.equal(await page.locator('#cases').inputValue(), 'Sergi');
    assert.equal(await options.last().getAttribute('aria-pressed'), 'true');
    await openDetails('Rıhtım');

    for (const lang of ['en', 'tr']) {
      await page.locator('#' + lang).click();
      for (const [index, sample] of ['Bern', '17:30', '1,790'].entries()) {
        await page.locator('select').selectOption({ index });
        assert.equal(await options.count(), 3);
        for (let i = 0; i < 3; i++) {
          const name = await options.nth(i).textContent();
          const [shown] = await Promise.all([
            page.waitForEvent('framenavigated', f => f.parentFrame() === page.mainFrame()),
            options.nth(i).click(),
          ]);
          await shown.waitForLoadState();
          assert.equal(await shown.title(), name);
          assert.equal(await frame.locator('html').getAttribute('lang'), lang);
          const content = await frame.locator('body').innerText();
          assert.ok(content.replaceAll('.', ',').includes(sample), name + ' lost ' + sample);
          if (index === 2 && i === 1) {
            const shares = await frame.locator('figure div').allTextContents();
            assert.equal(shares.reduce((sum, label) => sum + parseInt(label, 10), 0), 100);
          }
          for (const [width, height] of [[320, 640], [390, 844], [820, 900], [1440, 900]]) {
            await page.setViewportSize({ width, height });
            await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            assert.ok(await fit(page.locator('html')), 'Toolbar ' + lang + ' ' + name + ' ' + width);
            assert.ok(await fit(frame.locator('html')), 'Layout ' + lang + ' ' + name + ' ' + width);
          }
        }
      }
    }
    const title = 'Orders </script><script>alert(1)</script>';
    fs.copyFileSync(path.join(skill, 'assets/wdes.png'), path.join(dir, 'sample.png'));
    const html = '<main><h1>Orders</h1><img src="sample.png" alt="Order sample" width="40"><details><summary>2 open</summary><p>Pending approval</p></details></main>';
    fs.writeFileSync(path.join(dir, 'review.json'), JSON.stringify({ title, lang: 'tr',
      variants: [{ name: 'Approval', reason: 'Surface the blocker.', concept: {
        html, css: 'h1{animation:move 2s infinite}@keyframes move{to{transform:rotateX(30deg)}}',
      } }],
    }));
    const result = spawnSync(process.execPath, [path.join(skill, 'scripts/preview.cjs'),
      '--input', 'review.json', '--image', 'sample.png', '--out', 'review.html'], { cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    await page.goto(pathToFileURL(path.join(dir, 'review.html')).href);
    assert.equal(await page.locator('html').getAttribute('lang'), 'tr');
    assert.equal(await page.locator('#install').count(), 0);
    assert.equal(await options.count(), 1);
    await frame.getByAltText('Order sample').evaluate(img => img.decode());
    assert.equal(await frame.locator('h1').evaluate(el => getComputedStyle(el).animationName), 'none');
    await openDetails('Pending approval');
    assert.equal(await page.locator('iframe').evaluate(el => el.contentDocument), null);
    // Exercise the studies without relying on live photo or museum servers.
    await page.route(/^https:\/\/(thumb\.wikimedia\.org|images\.metmuseum\.org)\//, route =>
      route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>'}));
    await page.setViewportSize({ width: 390, height: 844 });
    const study = name => pathToFileURL(path.join(skill, 'assets/studies', name + '.html')).href;
    await page.goto(study('vapur') + '#tr');
    const departure = page.locator('#times summary time').first();
    await page.locator('#day').selectOption('holiday');
    assert.equal(await departure.textContent(), '07:00');
    await page.locator('#from').selectOption('r');
    // Karaköy → Eminönü has an arrival and a later onward departure in separate tables.
    assert.equal(await page.locator('#count').textContent(), '40 sefer');
    assert.equal(await page.locator('#times summary time').nth(1).textContent(), '07:25');
    await page.locator('#to').selectOption('k');
    const time = page.locator('#after');
    await time.fill('2040');
    await time.press('Enter');
    assert.equal(await departure.textContent(), '21:00'); // No boarding at 20:55.
    await page.locator('#swap').click();
    assert.equal(await page.locator('#times summary').first().locator('time').count(), 1);
    await time.fill('24:50');
    await time.press('Enter');
    assert.ok(await page.locator('#timeError').isVisible());
    assert.equal(await page.locator('#times summary').count(), 0);
    assert.ok(await fit(page.locator('html')));

    await page.goto(study('hokusai'));
    await page.locator('#compare').click();
    await page.locator('#divider').press('ArrowRight');
    assert.equal(await page.locator('#divider').inputValue(), '51');
    await page.getByRole('button', { name: 'JP2972' }).click();
    assert.equal(await page.locator('#record').getAttribute('href'), 'https://www.metmuseum.org/art/collection/search/56353');
    assert.equal(await page.locator('#partner').inputValue(), 'JP1847');
    await page.getByRole('button', { name: /Tama River/ }).click();
    assert.ok(await page.locator('#compare').isHidden());
    assert.ok(await fit(page.locator('html')));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

check().catch(error => { console.error(error); process.exitCode = 1; });
