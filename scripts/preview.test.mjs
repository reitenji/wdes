import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const live = createRequire(import.meta.url)('../plugins/wdes/skills/wdes/scripts/live.cjs');

const script = fileURLToPath(new URL('../plugins/wdes/skills/wdes/scripts/preview.cjs', import.meta.url));
const concept = {
  html: '<main class="queue"><h1>Cases</h1><details open><summary>5 pending</summary>First reply</details></main>',
  css: '.queue {display:grid} @media (max-width:500px){.queue{padding:8px}} @keyframes fold{to{transform:rotateX(25deg)}}',
};
const direction = { name: 'Queue', reason: 'Show the oldest case first.', concept };
const input = { title: 'Support', lang: 'tr', variants: [direction, { ...direction, name: 'Inbox' }] };

function preview(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'wdes-preview-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const out = join(cwd, 'review.html');
  function run(data) {
    writeFileSync(join(cwd, 'input.json'), JSON.stringify(data));
    return spawnSync(process.execPath, [script, '--input', 'input.json', '--out', out], { cwd, encoding: 'utf8' });
  }
  return { run, out };
}

test('package an offline review, preserving the design and protecting the output file', t => {
  const { run, out } = preview(t);
  const title = '</script><script>throw "test"</script> $&';
  const result = run({ ...input, title });
  assert.equal(result.status, 0, result.stderr);
  const html = readFileSync(out, 'utf8');
  assert.ok(!html.includes(title));
  assert.ok(!html.includes('Zürich HB'), 'do not ship the sample catalog in a custom review');
  const data = JSON.parse(html.match(/<script id="designs" type="application\/json">(.+?)<\/script>/s)[1]);
  assert.equal(data.title, title);
  assert.equal(data.lang, 'tr');
  assert.equal(data.variants.length, 2);
  for (const variant of data.variants) {
    assert.ok(variant.srcdoc.includes(concept.html));
    assert.ok(variant.srcdoc.includes(concept.css));
    assert.ok(variant.srcdoc.includes("default-src 'none'"));
    assert.ok(variant.srcdoc.includes('prefers-reduced-motion'));
  }
  assert.notEqual(run(input).status, 0);
  assert.equal(readFileSync(out, 'utf8'), html);
});

test('reject bad decks before creating a file', t => {
  const { run, out } = preview(t);
  assert.notEqual(run({ ...input, lang: ['tr'] }).status, 0);
  assert.equal(existsSync(out), false);
  for (const variants of [[], [direction, direction], [direction, { ...direction, name: 'Bad', concept: { html: '<img src=x>', css: '' } }]]) {
    assert.notEqual(run({ ...input, variants }).status, 0);
    assert.equal(existsSync(out), false);
  }
});

test('the documented preview and Live examples are runnable', t => {
  const guide = name => readFileSync(new URL('../plugins/wdes/skills/wdes/references/workflows/' + name + '.md', import.meta.url), 'utf8');
  const samples = name => Array.from(guide(name).matchAll(/```json\n([\s\S]*?)\n```/g), match => match[1]);
  const { run } = preview(t);
  const result = run(JSON.parse(samples('PREVIEW')[0]));
  assert.equal(result.status, 0, result.stderr);
  const replies = samples('LIVE');
  assert.ok(replies.some(text => live.parseVariants(text).variants.some(option => option.concept)));
  for (const text of replies) live.parseVariants(text);
});

test('a structural alternative is distinct from an on-page CSS edit', () => {
  const parse = variant => live.parseVariants(JSON.stringify({ selector: '#cases', variants: [variant] }));
  const [choice] = parse(direction).variants;
  assert.deepEqual(choice.concept, concept);
  assert.equal(choice.styles, undefined);
  assert.throws(() => parse({ ...direction, styles: { color: 'red' } }));
  assert.throws(() => parse({ ...direction, parts: [] }));
  assert.throws(() => parse({ ...direction, concept: { ...concept, js: 'alert()' } }));
});

test('concepts cannot request scripts, navigation, resources, or host styles', () => {
  const parse = fragment => live.parseVariants(JSON.stringify({ selector: 'body',
    variants: [{ ...direction, concept: { ...concept, ...fragment } }] }));
  for (const html of [
    '<script>alert(1)</script>', '<iframe></iframe>', '<input>', '<a href="/">Exit</a>',
    '<div onclick="run()">hi</div>', '<div class="x" onmouseover=run()>hi</div>',
    '<meta http-equiv="refresh" content="1">', '<base href="https://example.org">',
    '<link rel="preconnect" href="//example.org">', '<div style="background:url(x)"></div>',
    '<svg><use href="//example.org"></use></svg>', '<div><p>mismatch</div>',
    '<video autoplay></video>', '<form><button>Go</button></form>',
  ]) assert.throws(() => parse({ html }), undefined, html);
  for (const css of [
    'body{background:url(https://example.org)}', '@import "file.css"', 'div{background:image-set("x" 1x)}',
    'div{background:u\\72l(x)}', '@font-face{src:local("Test")}', '</style><div>escape</div>',
  ]) assert.throws(() => parse({ css }), undefined, css);
});
