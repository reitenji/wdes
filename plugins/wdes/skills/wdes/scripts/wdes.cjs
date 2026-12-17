'use strict';

// Read-only Live entry point for a skills-only install. Reuse the same browser
// session and assistant protocol as the native runner, without a Rust build.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');

const usage = `node scripts/wdes.cjs doctor
node scripts/wdes.cjs live (--demo [--lang en|tr] | --url <project.html or loopback URL>)
  [--selector <css>] [--focus design|typeset|layout|wrap|colorize] [--once]
node scripts/wdes.cjs live-poll --session <code> [--assistant <label>] [--view | --reply]
Run from a trusted project. Live previews are read-only. Use wdes-native for reviewed file edits.`;

function target(source) {
  const error = 'Use a project-relative HTML file or local development server without credentials.';
  if (!source || path.isAbsolute(source)) throw Error(error);
  if (URL.canParse(source)) {
    const url = new URL(source);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) throw Error(error);
    return url.href;
  }
  const file = fs.realpathSync(source);
  const relative = path.relative(fs.realpathSync('.'), file);
  if (relative.startsWith('..' + path.sep) || path.isAbsolute(relative) ||
      !/\.html?$/i.test(file) || !fs.statSync(file).isFile()) throw Error(error);
  return pathToFileURL(file).href;
}

function browserTools() {
  let playwright;
  for (const name of ['playwright', '@playwright/test', 'playwright-core']) {
    try { playwright = require.resolve(name, { paths: [process.cwd(), __dirname] }); break; }
    catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
  }
  const chrome = process.platform === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
    : process.platform === 'win32'
    ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
        .filter(Boolean).map(dir => path.join(dir, 'Google/Chrome/Application/chrome.exe'))
    : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const { chromium } = playwright ? require(playwright) : {};
  const candidates = process.env.WDES_CHROMIUM ? [process.env.WDES_CHROMIUM] : [...chrome, chromium?.executablePath()];
  const executable = candidates.find(file => {
    if (!file || !path.isAbsolute(file)) return false;
    try { fs.accessSync(file, fs.constants.X_OK); return fs.statSync(file).isFile(); }
    catch { return false; }
  });
  const next = !playwright ? 'Install Playwright in a separate tools folder and point NODE_PATH to its node_modules.'
    : !executable ? 'Set WDES_CHROMIUM to the absolute path of Chrome or install Chromium with Playwright.'
    : 'Try live --demo or live --url with a trusted local page.';
  return { chromium, executable, next };
}

async function run() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === '--help' || args.includes('--help')) return console.log(usage);
  const string = { type: 'string' }, flag = { type: 'boolean' };
  if (command === 'doctor' && !args.length) {
    const { chromium, executable, next } = browserTools();
    console.log(JSON.stringify({ preview: path.join(__dirname, '../assets/preview.html'),
      playwright: !!chromium, browser: executable || null, live: !!chromium && !!executable, next }));
    return;
  }
  if (command === 'live-poll') {
    const { values: { session, assistant = 'agent', view, reply } } = parseArgs({ args, options: {
      session: string, assistant: string, view: flag, reply: flag,
    } });
    if (!session || !/^[a-zA-Z0-9]{20}$/.test(session)) throw Error('Invalid Live session code.');
    if (!['codex', 'claude', 'cursor', 'gemini', 'agent'].includes(assistant)) throw Error('Unknown assistant.');
    if (view && reply) throw Error('Use --view or --reply separately.');
    return require('./live-agent.cjs').poll(session, assistant, reply ? 'reply' : view ? 'view' : 'poll');
  }
  if (command !== 'live') throw Error(usage);
  const { values } = parseArgs({ args, options: {
    demo: flag, url: string, lang: string, selector: string, focus: string, once: flag,
  } });
  const { demo, url, lang, once = false, focus = once ? 'typeset' : 'design' } = values;
  if (!!demo === (url !== undefined) || (lang !== undefined && (!demo || !['tr', 'en'].includes(lang))) ||
      !['design', 'typeset', 'layout', 'wrap', 'colorize'].includes(focus)) throw Error(usage);
  const selector = values.selector ?? (demo ? (focus === 'wrap' ? '.deck' : '#headline') : undefined);
  if ((selector !== undefined && !selector.trim()) || (!selector && once && focus === 'design')) {
    throw Error('Supply a unique --selector for the element.');
  }
  const page = demo ? null : target(url);
  const { chromium, executable, next } = browserTools();
  if (!chromium || !executable) throw Error(next + ' The offline preview still works. Run doctor for its path.');
  const session = randomBytes(10).toString('hex');
  const dir = path.join(os.tmpdir(), 'wdes-live-' + session);
  fs.mkdirSync(dir, { mode: 0o700 });
  const cleanup = () => fs.rmSync(dir, { recursive: true, force: true });
  process.once('exit', cleanup);
  try {
    const sample = path.join(dir, 'live.html');
    if (demo) {
      const source = fs.readFileSync(path.join(__dirname, '../assets/live.html'), 'utf8');
      fs.writeFileSync(sample, lang === 'tr' ? source.replace('<html lang="en">', '<html lang="tr">') : source);
    }
    const script = name => fs.readFileSync(path.join(__dirname, 'live-' + name + '.js'), 'utf8');
    await require('./live.cjs').runBrowser({
      url: page || pathToFileURL(sample).href, selector, focus, once, session,
      variants: path.join(dir, 'variants.json'), scan: script('scan'), typography: script('type'),
      panel: script('panel'), options: script('options'),
    }, chromium, executable);
  } finally {
    process.off('exit', cleanup);
    cleanup();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 2; });
