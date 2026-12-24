import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../plugins/wdes/skills/wdes/scripts/wdes.cjs', import.meta.url));
function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'wdes-node-'));
  const cwd = join(root, 'project');
  mkdirSync(cwd);
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8',
    timeout: 10000, env: { ...process.env, TMPDIR: root, HOME: root, USERPROFILE: root,
      NODE_PATH: '', WDES_CHROMIUM: join(root, 'absent') },
  });
  return { cwd, root, run };
}

test('doctor offers a real offline preview when browser tools are absent', t => {
  const { cwd, root, run } = setup(t);
  const result = run('doctor');
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.live, false);
  assert.ok(existsSync(report.preview));
  assert.match(report.next, /Playwright|WDES_CHROMIUM/);
  if (!report.playwright) assert.ok(report.next.includes('npm install --prefix "$HOME/.wdes/tools"'));
  const launch = run('live', '--demo');
  assert.equal(launch.status, 2);
  assert.match(launch.stderr, /Playwright|WDES_CHROMIUM/);
  assert.deepEqual(readdirSync(cwd), []);
  assert.deepEqual(readdirSync(root).filter(name => name.startsWith('wdes-live-')), []);
});

test('Live finds a shared Playwright installation without configuring the project', t => {
  const { cwd, root, run } = setup(t);
  const library = join(root, '.wdes', 'tools', 'node_modules', 'playwright');
  mkdirSync(library, { recursive: true });
  writeFileSync(join(library, 'package.json'), '{"main":"index.js"}');
  writeFileSync(join(library, 'index.js'), 'exports.chromium = {};');
  const result = run('doctor');
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.playwright, true);
  assert.equal(report.live, false, 'Respect an invalid WDES_CHROMIUM override');
  assert.deepEqual(readdirSync(cwd), []);
});

test('the portable launcher only accepts local read-only requests', t => {
  const { cwd, root, run } = setup(t);
  writeFileSync(join(root, 'private.html'), 'outside the project');
  symlinkSync(root, join(cwd, 'external'), 'junction');
  for (const url of ['https://example.org', 'http://me@localhost:3000', 'file:///private.html',
    'http://localhost.example.org', '../private.html', 'external/private.html', join(root, 'private.html')]) {
    const result = run('live', '--url', url);
    assert.equal(result.status, 2, url);
    assert.match(result.stderr, /local|project/, url);
  }
  for (const args of [['--edit'], ['--undo'], ['--demo', '--url', 'index.html'], ['--focus', 'unknown', '--demo']]) {
    assert.equal(run('live', ...args).status, 2);
  }
  assert.match(run('live-poll', '--session', 'invalid').stderr, /session code/i);
  assert.match(run('live-poll', '--session', '12345678901234567890', '--view', '--reply').stderr, /view/);
  assert.match(run('live-poll', '--session', '12345678901234567890', '--assistant', 'other').stderr, /Unknown assistant/);
});

test('Live names each supported assistant while it is connected', { timeout: 30000 }, async t => {
  const createAssistant = createRequire(import.meta.url)('../plugins/wdes/skills/wdes/scripts/live-agent.cjs');
  const id = randomBytes(10).toString('hex');
  const dir = join(tmpdir(), 'wdes-live-' + id);
  mkdirSync(dir, { mode: 0o700 });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const live = await createAssistant(id);
  t.after(() => live.close());
  for (const [label, name] of Object.entries({ codex: 'Codex', claude: 'Claude', cursor: 'Cursor',
    gemini: 'Gemini', antigravity: 'Antigravity', agent: 'Agent' })) {
    const poll = spawn(process.execPath, [script, 'live-poll', '--session', id, '--assistant', label],
      { stdio: ['ignore', 'ignore', 'pipe'], timeout: 10000 });
    let error = '';
    let closed = false;
    poll.stderr.on('data', chunk => { error += chunk; });
    poll.on('close', () => { closed = true; });
    while (live.status === 'Connect AI' && !closed) await sleep(10, undefined, { signal: t.signal });
    assert.equal(live.status, name, error);
    poll.kill();
    while (live.status !== 'Connect AI' || !closed) await sleep(10, undefined, { signal: t.signal });
  }
});
