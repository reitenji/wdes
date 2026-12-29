import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('a fresh clone checks each outgoing commit once and rejects a broken non-current branch', t => {
  const root = mkdtempSync(join(tmpdir(), 'wdes push '));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const trace = join(root, 'checked');
  const env = { ...process.env, WDES_TRACE: trace };
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8', stdio: 'pipe' }).trim();
  git('init', '-q', '-b', 'develop', 'source');
  mkdirSync(join(root, 'source', 'scripts'));
  mkdirSync(join(root, 'source', '.githooks'));
  copyFileSync(new URL('../.gitattributes', import.meta.url), join(root, 'source/.gitattributes'));
  writeFileSync(join(root, 'source', 'scripts/check-local.sh'),
    'git rev-parse HEAD >> "$WDES_TRACE"\ntest "$(cat value)" = good\n');
  writeFileSync(join(root, 'source', 'value'), 'good');
  copyFileSync(new URL('../.githooks/pre-push', import.meta.url), join(root, 'source/.githooks/pre-push'));
  git('-C', 'source', 'add', '.');
  git('-C', 'source', 'update-index', '--chmod=+x', '.githooks/pre-push');
  const commit = (dir, msg) => git('-C', dir, '-c', 'user.name=Test', '-c',
    'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', 'commit', '-qam', msg);
  commit('source', 'good');
  git('clone', '-q', '--config', 'core.hooksPath=.githooks', 'source', 'copy');
  git('init', '-q', '--bare', 'dest.git');
  const run = (...args) => git('-C', 'copy', ...args);
  const good = run('rev-parse', 'HEAD');
  run('switch', '-qc', 'broken');
  writeFileSync(join(root, 'copy', 'value'), 'bad');
  commit('copy', 'broken');
  const bad = run('rev-parse', 'HEAD');
  run('switch', '-q', 'develop');
  writeFileSync(join(root, 'copy', 'value'), 'dirty');
  const push = (...refs) => run('push', '-q', '../dest.git', ...refs);
  assert.throws(() => push('broken'));
  assert.equal(run('ls-remote', '../dest.git'), '');
  push('develop', 'develop:refs/heads/extra');
  push(':refs/heads/extra');
  assert.equal(git('--git-dir=dest.git', 'rev-parse', 'develop'), good);
  assert.deepEqual(readFileSync(trace, 'utf8').trim().split(/\r?\n/), [bad, good]);
  assert.equal(readFileSync(join(root, 'copy/value'), 'utf8'), 'dirty');
});
