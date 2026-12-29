'use strict';

// Portable tools for a skills-only install. Only the native runner can edit source files.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { parseArgs } = require('node:util');
const { browserTools, runBrowser } = require('./live.cjs');

const usage = `node scripts/wdes.cjs doctor
node scripts/wdes.cjs direction (--brief <task> | --pattern <id> | --list)
node scripts/wdes.cjs refine --page <project.html> --out <new-directory> [--action <css>] [--brief <task>]
node scripts/wdes.cjs live (--demo [--lang en|tr] | --url <project.html or loopback URL>)
  [--selector <css>] [--focus design|typeset|layout|wrap|colorize] [--image assets/photo.jpg] [--once]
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

async function run() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === '--help' || args.includes('--help')) return console.log(usage);
  const string = { type: 'string' }, flag = { type: 'boolean' };
  if (command === 'direction') {
    const { values } = parseArgs({ args, options: { brief: string, pattern: string, list: flag } });
    const { brief, pattern, list } = values;
    const patterns = require('../references/design/patterns.json');
    if (Object.keys(values).length !== 1 ||
        (brief !== undefined && (!brief.trim() || brief.length > 1024)) ||
        (pattern !== undefined && !patterns.some(p => p.id === pattern))) throw Error(usage);
    const results = list ? patterns.map(({ id, intent }) => ({ id, intent })) :
      require('./direction.cjs').referenceSearch(patterns, brief || '', pattern);
    console.log(JSON.stringify(results, null, 2));
    return;
  }
  if (command === 'refine') {
    const { values: { page, out, action, brief = '' } } = parseArgs({ args, options: {
      page: string, out: string, action: string, brief: string,
    } });
    if (!out?.trim() || !page || URL.canParse(page) || brief.length > 1024 ||
        (action !== undefined && (!action.trim() || action.length > 512))) throw Error(usage);
    const url = target(page);
    const { chromium, executable, next } = browserTools();
    if (!chromium || !executable) throw Error(next);
    const dir = path.resolve(out);
    fs.mkdirSync(dir, { mode: 0o700 });
    const config = { url, out: dir, sector: brief, audience: '', identity: 'auto',
      motion: 'auto', votes: {}, action };
    return require('./refine.cjs').main(config, { chromium, executable, send(result) {
      // Match native preview reports. Cross-load verification data stays in memory.
      delete result.verifyDetails;
      result.applied = false;
      const report = path.join(dir, 'report.json');
      fs.writeFileSync(report, JSON.stringify(result, null, 2), { flag: 'wx' });
      console.log(JSON.stringify({ applied: false, eligible: result.eligible,
        selected: result.selected.id, report, preview: path.join(dir, 'index.html') }));
    } });
  }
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
    image: { type: 'string', multiple: true },
  } });
  const { demo, url, lang, once = false, focus = once ? 'typeset' : 'design' } = values;
  if (!!demo === (url !== undefined) || (once && values.image) || (lang !== undefined && (!demo || !['tr', 'en'].includes(lang))) ||
      !['design', 'typeset', 'layout', 'wrap', 'colorize'].includes(focus)) throw Error(usage);
  const selector = values.selector ?? (demo ? (focus === 'wrap' ? '.deck' : '#headline') : undefined);
  if ((selector !== undefined && !selector.trim()) || (!selector && once && focus === 'design')) {
    throw Error('Supply a unique --selector for the element.');
  }
  const page = demo ? null : target(url);
  const { chromium, executable, next } = browserTools();
  if (!chromium || !executable) throw Error(next + '\nThe offline preview still works. Run doctor for its path.');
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
    await runBrowser({
      url: page || pathToFileURL(sample).href, selector, focus, once, session, images: values.image,
      variants: path.join(dir, 'variants.json'), scan: script('scan'), typography: script('type'),
      panel: script('panel'), options: script('options'),
    }, chromium, executable);
  } finally {
    process.off('exit', cleanup);
    cleanup();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 2; });
