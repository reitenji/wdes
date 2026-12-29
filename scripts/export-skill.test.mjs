import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync,
  readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('export-skill.mjs', import.meta.url));
const source = fileURLToPath(new URL('../plugins/wdes/skills/wdes/', import.meta.url));

function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'wdes-export-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(cwd, args, entry = script) {
  const result = spawnSync(process.execPath, [entry, ...args], { cwd, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result;
}

function listFiles(root, prefix = '') {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap(entry => {
    const path = prefix + entry.name;
    if (entry.isDirectory()) return listFiles(root, path + '/');
    assert.ok(entry.isFile(), path);
    return [path];
  });
}

test('exports identical portable trees with verifiable, sorted SHA-256 checksums', t => {
  const cwd = scratch(t);
  const manifests = ['first bundle', 'second'].map(name => {
    const result = run(cwd, ['--out', name]);
    assert.equal(result.status, 0, result.stderr);
    const root = join(cwd, name);
    const paths = listFiles(root).filter(path => path !== 'SHA256SUMS').sort();
    const runtime = ['LICENSE', 'SKILL.md', 'agents/openai.yaml', 'assets/wdes.svg', 'assets/wdes.png', 'native/Cargo.toml', 'native/Cargo.lock'];
    assert.deepEqual(readFileSync(join(root, 'wdes/LICENSE')), readFileSync(new URL('../LICENSE', import.meta.url)));
    for (const dir of ['assets', 'scripts', 'references', 'native/src']) {
      runtime.push(...listFiles(source, dir + '/').filter(file => /\.(md|json|html|css|c?js|rs)$/.test(file)));
    }
    for (const file of runtime) assert.ok(paths.includes('wdes/' + file), file);
    const expected = paths.map(path => {
      assert.ok(path.startsWith('wdes/'));
      const data = readFileSync(join(root, path));
      assert.deepEqual(data, readFileSync(join(source, path.slice(5))));
      return createHash('sha256').update(data).digest('hex') + '  ' + path + '\n';
    }).join('');
    assert.equal(readFileSync(join(root, 'SHA256SUMS'), 'utf8'), expected);
    return expected;
  });
  assert.equal(manifests[0], manifests[1]);
});

test('requires a new destination and leaves existing files alone', t => {
  const cwd = scratch(t);
  mkdirSync(join(cwd, 'existing'));
  writeFileSync(join(cwd, 'file'), 'keep');
  for (const args of [[], ['--out'], ['--out', 'existing'], ['--out', 'file'], ['--out', 'a', 'b']]) {
    assert.equal(run(cwd, args).status, 1);
  }
  assert.deepEqual(readdirSync(join(cwd, 'existing')), []);
  assert.equal(readFileSync(join(cwd, 'file'), 'utf8'), 'keep');
  assert.equal(existsSync(join(cwd, 'a')), false);
});

test('excludes unrelated files and refuses links in the payload', t => {
  const cwd = scratch(t);
  const initial = run(cwd, ['--out', 'base']);
  assert.equal(initial.status, 0, initial.stderr);
  const fixture = join(cwd, 'plugins/wdes/skills/wdes');
  const entry = join(cwd, 'scripts/export-skill.mjs');
  mkdirSync(dirname(entry));
  copyFileSync(script, entry);
  cpSync(join(cwd, 'base/wdes'), fixture, { recursive: true });
  for (const file of ['.env', 'assets/private.json', 'scripts/config.local.json', 'assets/archive.zip', 'native/target/binary',
    'scripts/node_modules/lib.js', '.wdes/preferences.json', 'references/.private/draft.md',
    'native/src/target/build.rs', 'assets/local.key', 'scripts/build/cached.js']) {
    mkdirSync(dirname(join(fixture, file)), { recursive: true });
    writeFileSync(join(fixture, file), 'private');
  }
  writeFileSync(join(fixture, 'assets/new.css'), 'body {}');
  const result = run(cwd, ['--out', 'filtered'], entry);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual([...listFiles(join(cwd, 'base')), 'wdes/assets/new.css'].sort(),
    listFiles(join(cwd, 'filtered')).sort());
  assert.equal(run(cwd, ['--out', join(fixture, 'nested')], entry).status, 1);
  rmSync(join(fixture, 'assets'), { recursive: true });
  symlinkSync(join(cwd, 'base/wdes/assets'), join(fixture, 'assets'), 'junction');
  const linked = run(cwd, ['--out', 'unsafe'], entry);
  assert.equal(linked.status, 1);
  assert.match(linked.stderr, /directory, not a link/);
  assert.equal(existsSync(join(cwd, 'unsafe')), false);
});

test('portable package contains standards, workflow references and no design runtime', t => {
  const cwd = scratch(t);
  const result = run(cwd, ['--out', 'standards']);
  assert.equal(result.status, 0, result.stderr);
  const root = join(cwd, 'standards/wdes');
  const files = listFiles(root);
  const archived = /^(?:references\/(?:commands|studio)\/|(?:assets|scripts|native\/src|references\/workflows)\/(?:studio|live|concept|refine|comparison|compare|feedback|preview|direction|craft|memory|wdes\.cjs)\b)/i;
  assert.deepEqual(files.filter(file => archived.test(file)), []);
  for (const file of ['SKILL.md', 'references/standard/QUALITY_GATES.md', 'references/workflows/ENGINE.md']) {
    assert.ok(files.includes(file), file);
  }
  for (const file of files.filter(name => name.endsWith('.md'))) {
    const body = readFileSync(join(root, file), 'utf8');
    for (const [, link] of body.matchAll(/\]\(([^#\s:)]+\.md)(?:#[^)]*)?\)/g)) {
      assert.ok(existsSync(join(root, dirname(file), link)), file + ' -> ' + link);
    }
  }
});
