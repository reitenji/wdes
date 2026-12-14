'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');

async function run() {
  const browser = await chromium.launch({executablePath:process.env.WDES_CHROMIUM || undefined});
  try {
    const page = await browser.newPage({colorScheme:'light'});
    await page.goto(pathToFileURL(process.argv[2]).href);
    const color = () => page.locator('p').evaluate(el=>getComputedStyle(el).color);
    const corrected = 'rgb(118, 118, 118)';
    assert.equal(await color(), corrected);
    for (const [selector,attribute] of [['html','data-wdes-theme'],['main','data-theme'],['body','class']]) {
      const target = page.locator(selector);
      await target.evaluate((el,key)=>el.setAttribute(key,'dark'),attribute);
      assert.equal(await color(), 'rgb(245, 244, 238)', attribute);
      await target.evaluate((el,key)=>el.removeAttribute(key),attribute);
      assert.equal(await color(), corrected);
    }
    await page.emulateMedia({colorScheme:'dark'});
    assert.equal(await color(), 'rgb(153, 153, 153)');
  } finally {
    await browser.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});
