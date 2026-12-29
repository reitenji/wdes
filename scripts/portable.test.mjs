import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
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

test('task references work offline and stay within the product brief', t => {
  const { cwd, run } = setup(t);
  function direction(...args) {
    const result = run('direction', ...args);
    assert.equal(result.status, 0, result.stderr);
    return JSON.parse(result.stdout);
  }
  const available = direction('--list');
  assert.equal(new Set(available.map(row => row.id)).size, 15);
  for (const [brief, id] of [
    ['Rezervasyon için saat seç', 'booking'], ['Product listing for a workshop', 'collection'],
    ['Ürün sayfası', 'product'], ['Sipariş özeti ve ödeme', 'checkout'],
    ['Hesap ayarları', 'settings'], ['Kargo takibini göster', 'record'],
    ['Operations dashboard', 'workspace'], ['Dergi yazısı', 'editorial'],
    ['Sign up', 'form'], ['Landing page', 'landing'],
    ['Adım adım tarif', 'sequence'],
    ['Bir oda için müsaitlik ve fiyat seçimi', 'booking'],
    ['Pansiyon oda rezervasyonu', 'stay'], ['Restoran öğle menüsü', 'menu'],
    ['Subscription pricing', 'pricing'], ['Sanatçı portföyü', 'portfolio'],
    ['Hesap oluştur', 'form'], ['Ürün kataloğundaki seçenekler', 'collection'],
  ]) {
    const [pattern] = direction('--brief', brief + ' PrivateExample382');
    assert.equal(pattern?.id, id, brief);
    assert.deepEqual(pattern, direction('--pattern', id)[0]);
    assert.ok(!('terms' in pattern) && !('specializes' in pattern));
    assert.ok(pattern.composition && pattern.narrow && pattern.review && pattern.rules.length);
    assert.ok(Object.values(pattern.sources).every(url => new URL(url).protocol === 'https:'));
    assert.ok(!JSON.stringify(pattern).includes('PrivateExample382'));
  }
  assert.deepEqual(direction('--brief','unrelated transformation'), []);
  for (const args of [['--list','--pattern','record'],['--pattern','missing'],['--brief',' '],['--brief','x'.repeat(1025)],
    ['--brief','item','--pattern',''], ['--list','--brief','']]) {
    assert.equal(run('direction', ...args).status, 2);
  }
  assert.deepEqual(readdirSync(cwd), []);
});


test('portable refine validates local inputs before browser discovery or output creation', t => {
  const { cwd, root, run } = setup(t);
  writeFileSync(join(cwd, 'page.html'), '<button>Choose</button>');
  writeFileSync(join(root, 'private.html'), '<h1>Outside</h1>');
  symlinkSync(root, join(cwd, 'external'), 'junction');
  for (const args of [
    ['--page', 'page.html', '--apply'], ['--page', 'page.html', '--undo'],
    ['--page', 'page.html', '--target', 'button', '--set', 'color=--ink'],
    ['--page', 'page.html', '--action', ' '], ['--page', 'page.html', '--brief', 'x'.repeat(1025)],
    ['--page', '../private.html'], ['--page', 'external/private.html'],
    ['--page', 'http://localhost:3000/'], ['--page', 'file:///private.html'],
  ]) {
    const result = run('refine', '--out', 'blocked', ...args);
    assert.equal(result.status, 2);
    assert.doesNotMatch(result.stderr, /Playwright|WDES_CHROMIUM/);
    assert.ok(!existsSync(join(cwd, 'blocked')));
  }
  const preview = run('refine', '--page', 'page.html', '--out', 'draft', '--action', 'button');
  assert.equal(preview.status, 2);
  assert.match(preview.stderr, /Playwright|WDES_CHROMIUM/);
  assert.ok(!existsSync(join(cwd, 'draft')));
});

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
});
