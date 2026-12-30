// Compare the same task on two isolated product states. A fixture match is not a gate result.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdirSync, readdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');

async function capture(browser, scenario, side, dir) {
  if (!scenario.observe) return { evidence: scenario[side] };
  const [width, height] = scenario.viewport || [390, 844];
  const page = await browser.newPage({ viewport: { width, height } });
  try {
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.route('**/*', route => route.abort());
    await page.setContent(scenario[side]);
    const evidence = await scenario.observe(page);
    assert(evidence && Object.keys(evidence).length, 'Missing observation');
    const image = scenario.id + '-' + side + '.png';
    await page.screenshot({ path: join(dir, image), animations: 'disabled' });
    assert.deepEqual(errors, [], 'Fixture script error');
    return { evidence, image, viewport: page.viewportSize() };
  } finally {
    await page.close();
  }
}

async function run(dir, cli) {
  const root = join(__dirname, '../benchmarks/standards');
  const cases = readdirSync(root).filter(f => f.endsWith('.cjs')).flatMap(f => require(join(root, f)));
  const rules = JSON.parse(execFileSync(cli, ['rules', 'list', '--json']));
  assert.deepEqual(cases.map(c => c.id).sort(), rules.map(r => r.id).sort(), 'Expected one pair per rule');
  mkdirSync(dir, { recursive: true });
  require('./standards-native.cjs')(cli, join(dir, 'native'), cases, rules);
  const browser = await chromium.launch({ headless: true, executablePath: process.env.WDES_CHROMIUM });
  const results = [], failures = [];
  try {
    for (const c of cases) {
      try {
        for (const value of [c.task, c.good, c.bad]) assert.equal(typeof value === 'string' && !!value.trim(), true);
        assert.notEqual(c.good, c.bad);
        const good = await capture(browser, c, 'good', dir);
        const bad = await capture(browser, c, 'bad', dir);
        const row = { id: c.id, task: c.task, good, bad, probe: !!c.accept };
        results.push(row);
        if (c.accept) {
          assert.equal(c.accept(good.evidence), true, 'Expected example rejected');
          assert.equal(c.accept(bad.evidence), false, 'Counterexample accepted');
        }
      } catch (err) {
        failures.push(c.id + ' ' + err.message);
      }
    }
    writeFileSync(join(dir, 'cases.json'), JSON.stringify({ browser: browser.version(), results, failures }, null, 2));
    assert.equal(failures.length, 0, failures.join('\n'));
    console.log('Standards pairs:', results.length, 'browser:', results.filter(r => r.good.image).length,
      'paired assertions:', results.filter(r => r.probe).length, 'review evidence:', dir);
  } finally {
    await browser.close();
  }
}

run(...process.argv.slice(2)).catch(error => { console.error(error); process.exitCode = 1; });
