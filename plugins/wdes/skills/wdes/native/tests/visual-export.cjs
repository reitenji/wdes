// No network access. Inject fake image metadata and bytes into the export bridge.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { exportFrame } = require('../../scripts/visual.cjs');

test('Figma export sends the token only to the API and disables redirects', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wdes-visual-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const request = { key: 'TEST', id: '12:34', out: path.join(root, 'result.png') };
  const image = 'https://figma-alpha-api.s3.us-west-2.amazonaws.com/images/test';
  process.env.FIGMA_TOKEN = 'offline-test';
  const calls = [];
  t.mock.method(global, 'fetch', async (url, options) => {
    calls.push({ url, options });
    return calls.length === 1
      ? Response.json({ images: { '12:34': image } })
      : new Response('mock-image');
  });
  await exportFrame(request);
  assert.equal(calls.length, 2);
  const [lookup, download] = calls;
  assert.equal(lookup.url.href, 'https://api.figma.com/v1/images/TEST?ids=12%3A34&format=png&scale=1&use_absolute_bounds=true');
  assert.equal(lookup.options.headers['X-Figma-Token'], 'offline-test');
  assert.equal(download.url.href, image);
  assert.equal(download.options.headers, undefined);
  assert.ok(calls.every(c => c.options.redirect === 'error'));
  assert.equal(fs.readFileSync(request.out, 'utf8'), 'mock-image');
});

test('rejects missing frames, unexpected download origins and server errors', async t => {
  const request = { key: 'TEST', id: '12:34' };
  let response;
  let calls = 0;
  t.mock.method(global, 'fetch', async () => {
    calls++;
    return response;
  });
  response = Response.json({ images: { '12:34': null } });
  await assert.rejects(exportFrame(request), /No image returned/);
  response = Response.json({ images: { '12:34': 'https:\/\/figma.com.example.org/image' } });
  await assert.rejects(exportFrame(request), /Unexpected image host/);
  response = new Response('private details', { status: 403 });
  await assert.rejects(exportFrame(request), { message: 'Frame lookup failed (HTTP 403)' });
  assert.equal(calls, 3);
});
