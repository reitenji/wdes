// Keep the native tests in separate browser contexts on one headless process.
const { chromium } = require('playwright');
const { execFileSync, spawn } = require('node:child_process');
const { once } = require('node:events');
const { copyFileSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

async function check(out, base, cli, manifest) {
  const server = await chromium.launchServer({
    host: '127.0.0.1', headless: true, executablePath: process.env.WDES_CHROMIUM,
  });
  const env = {
    ...process.env,
    WDES_TEST_WS: server.wsEndpoint(),
    NODE_OPTIONS: `--require="${__filename.replaceAll('\\', '/')}"`,
  };
  async function run(command, ...args) {
    const child = spawn(command, args, { env, stdio: 'inherit' });
    const [code, signal] = await once(child, 'exit');
    if (code !== 0) throw new Error(`${command} failed (${signal || code})`);
  }
  try {
    const release = ['--release', '--locked', '--manifest-path', manifest];
    // Keep hover and focus probes sequential on the shared headless process.
    await run('cargo', 'test', ...release, '--tests', '--', '--ignored', '--test-threads=1');
    await run('cargo', 'run', ...release, '--example', 'benchmark', '--', '--out', join(out, 'benchmark'));
    await run(process.execPath, 'scripts/check-standards.cjs', join(out, 'standards'), cli);
    for (const page of ['examples/departures.html', 'benchmarks/fixture/settings.html']) {
      const name = page.split('/').pop();
      writeFileSync(join(out, 'base-' + name), execFileSync('git', ['show', base + ':' + page]));
      copyFileSync(page, join(out, name));
      for (const size of ['390x844', '1280x800']) {
        const report = join(out, name + '-' + size);
        await run(cli, 'visual', '--project', out, '--reference', 'base-' + name,
          '--page', name, '--viewport', size, '--tolerance', '1', '--out', report);
        const { changedPixels } = JSON.parse(readFileSync(join(report, 'result.json')));
        if (!Number.isSafeInteger(changedPixels)) throw new Error('Missing visual result');
        if (changedPixels) console.warn('Review visual change:', join(report, 'index.html'));
      }
    }
  } finally {
    await server.close();
  }
}

if (require.main === module) {
  check(...process.argv.slice(2)).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
} else {
  // Preloaded only in test subprocesses. A lost connection fails the run without relaunching.
  chromium.launch = () => chromium.connect(process.env.WDES_TEST_WS);
}
