const assert = require('node:assert/strict');
const test = require('node:test');
const { stableScreenshot } = require('../../scripts/browser.cjs');

const protocol = 'page.screenshot: Protocol error (Page.captureScreenshot): ';
const missed = new Error(protocol + 'Unable to capture screenshot\nCall log:\n  - fonts loaded');

function mockPage(...frames) {
  return {
    calls: 0,
    evaluate: async () => false,
    async screenshot() {
      const frame = frames[this.calls++];
      if (frame instanceof Error) throw frame;
      return Buffer.from(frame);
    },
  };
}

test('a missed capture resets the pair without adding attempts', async () => {
  const page = mockPage('a', missed, 'a', 'a');
  assert.deepEqual(await stableScreenshot(page), Buffer.from('a'));
  assert.equal(page.calls, 4);
});

test('capture exhaustion retains the protocol diagnostic and never accepts a lone frame', async () => {
  for (const page of [mockPage(missed, missed, missed, missed), mockPage('a', missed, 'a', 'b')]) {
    await assert.rejects(stableScreenshot(page), error =>
      error.cause === missed && /four attempts/.test(error.message));
    assert.equal(page.calls, 4);
  }
});

test('unrelated screenshot failures propagate immediately', async () => {
  for (const message of [protocol + 'Target closed', 'page.screenshot: Timeout 5000ms exceeded']) {
    const failure = new Error(message);
    const page = mockPage(failure, 'a', 'a');
    await assert.rejects(stableScreenshot(page), error => error === failure);
    assert.equal(page.calls, 1);
  }
});
