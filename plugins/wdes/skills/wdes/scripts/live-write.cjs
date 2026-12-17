'use strict';

// The inspected document can propose a change. It never receives a filesystem
// binding, a reference to the review context or the user's approval event.
function createLiveEditor(config, parseVariants, sameTarget) {
  const fs = require('node:fs');
  const path = require('node:path');
  const { fileURLToPath } = require('node:url');
  const { createHash, randomUUID } = require('node:crypto');
  const hash = value => createHash('sha256').update(value).digest('hex');
  const source = config.writeFile;
  const file = path.resolve(source);
  const root = process.cwd();
  if (path.isAbsolute(source) || /[:\r\n]/.test(source) || source.split(/[\\/]/).includes('..') ||
      !/\.html?$/i.test(file) || path.resolve(fileURLToPath(config.url)) !== file) {
    throw Error('Select a project-relative HTML file.');
  }

  function read() {
    let current = root;
    for (const part of path.relative(root, file).split(path.sep)) {
      current = path.join(current, part);
      if (fs.lstatSync(current).isSymbolicLink()) throw Error('Live cannot edit through a link.');
    }
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 4194304 ||
        path.relative(root, fs.realpathSync.native(file)) !== path.relative(root, file)) {
      throw Error('Select a regular unlinked HTML file under 4 MiB.');
    }
    const bytes = fs.readFileSync(file);
    const text = bytes.toString();
    if (text.includes('\0') || !Buffer.from(text).equals(bytes)) throw Error('Save the file as UTF-8 first.');
    return { text, mode: stat.mode & 0o777, ino: stat.ino };
  }

  let snapshot = read();
  function capture() { snapshot = read(); }
  function unchanged() {
    const now = read();
    if (now.text !== snapshot.text || now.mode !== snapshot.mode || now.ino !== snapshot.ino) {
      throw Error('Source changed during review. Select the element again.');
    }
  }
  function commit(patch) {
    unchanged();
    const temp = path.join(path.dirname(file), '.wdes-' + randomUUID() + '.tmp');
    const fd = fs.openSync(temp, 'wx', snapshot.mode);
    try {
      try {
        fs.writeFileSync(fd, patch.text);
        fs.fchmodSync(fd, snapshot.mode);
        fs.fsyncSync(fd);
      } finally { fs.closeSync(fd); }
      unchanged();
      fs.renameSync(temp, file);
    } finally { fs.rmSync(temp, { force: true }); }
    capture();
    return { event: patch.remove ? 'undone' : 'applied', file: source };
  }

  function removal() {
    const html = snapshot.text;
    const at = html.lastIndexOf('\n<style data-wdes-patch="');
    const match = at >= 0 && /^\n<style data-wdes-patch="([a-f0-9]{64})\.([a-f0-9]{64})">\n([^<]{1,8192})\n<\/style>\n/.exec(html.slice(at));
    if (!match) throw Error('No intact Live edit found.');
    const text = html.slice(0, at) + html.slice(at + match[0].length);
    if (hash(text) !== match[1] || hash(match[3]) !== match[2]) {
      throw Error('Source changed since the last Live edit. Undo refused.');
    }
    return { text, remove: true, css: match[3] };
  }

  function addition(choice) {
    if (choice.concept) throw Error('Concepts are preview-only.');
    const { selector, variants: [variant] } = parseVariants(JSON.stringify({
      selector: choice.selector, variants: [{ name: 'Preview', styles: choice.styles, parts: choice.parts }],
    }));
    // Match only the structural paths produced by live-scan, never a custom selector.
    if (!/^(?:html|#[a-zA-Z_][a-zA-Z0-9_-]*)(?: > [a-z][a-z0-9-]*:nth-of-type\([1-9]\d*\))*$/.test(selector)) {
      throw Error('Assign the selected element a simple unique ID to edit it.');
    }
    const rules = [variant, ...(variant.parts || [])].map(({path, styles}) => ({
      selector: path ? selector + ' > ' + path : selector, styles,
    }));
    const css = rules.map(rule => {
      const declarations = Object.entries(rule.styles).map(([k,v]) => '  ' + k + ': ' + v + ' !important;');
      return [rule.selector + ' {', ...declarations, '}'].join('\n');
    }).join('\n');
    if (css.length > 8192) throw Error('Reduce the design to fit the 8 KiB undo limit.');
    const html = snapshot.text;
    const marker = hash(html) + '.' + hash(css);
    const block = '\n<style data-wdes-patch="' + marker + '">\n' + css + '\n</style>\n';
    const at = /<\/head\s*>/i.exec(html)?.index ?? /<\/body\s*>/i.exec(html)?.index ?? html.length;
    const text = html.slice(0, at) + block + html.slice(at);
    if (Buffer.byteLength(text) > 4194304) throw Error('Live edits must fit in 4 MiB.');
    return { text, rules, marker, css };
  }

  async function review(page, choice) {
    let tab;
    const close = () => tab?.close().catch(() => {});
    try {
      unchanged();
      const patch = choice.event === 'undo' ? removal() : addition(choice);
      const key = !patch.remove && /^(typeset|layout|wrap|colorize)$/.test(choice.focus) &&
        /^[A-Za-z]{1,20}$/.test(choice.name) ? choice.focus + ':' + choice.name.toLowerCase() : '';
      tab = await page.context().browser().newPage();
      page.once('close', close);
      await tab.route('**/*', route => route.abort());
      await tab.setContent(`<!doctype html><title>WDES · Review change</title>
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <style>
        body{background:#17181e;color:#f6f6fb;font:16px/1.5 system-ui;margin:10vh auto;padding:20px;max-width:680px}
        h1{font-size:clamp(26px,5vw,40px);letter-spacing:-.035em;margin:10px 0}
        p{color:#bbc6da;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;
        background:#242631;color:#a9efd0;border-radius:12px;padding:20px}pre.remove{color:#ffb7aa}
        button{cursor:pointer;font:inherit;padding:10px 20px;border:1px solid #484c59;border-radius:10px;
        margin:6px 6px 0 0;background:transparent;color:inherit}#save{background:#adbeff;color:#17181e;font-weight:600}
        </style><strong>WDES &nbsp; / &nbsp; Live</strong><h1>Review source edit</h1>
        <p></p><pre></pre><button id="save"></button><button id="vote" hidden></button><button id="cancel">Cancel</button>`);
      await tab.bringToFront();
      const action = await tab.evaluate(({ patch, source, key }) => {
        const get = selector => document.querySelector(selector);
        if (!patch.remove) {
          // Never mount project markup in the trusted review document.
          const doc = new DOMParser().parseFromString(patch.text, 'text/html');
          const sheet = doc.querySelector('style[data-wdes-patch="' + patch.marker + '"]');
          const applicable = patch.rules.every(({ selector, styles }) => {
            const target = doc.querySelectorAll(selector);
            return target.length === 1 && Object.entries(styles).every(([k,v]) =>
              CSS.supports(k,v) && !target[0].style.getPropertyPriority(k));
          });
          if (!applicable || !sheet || sheet.textContent.trim() !== patch.css) {
            throw Error('Check the static HTML target, inline priorities and supported CSS.');
          }
        }
        get('p').textContent = source + (patch.remove ? ' · Remove the last Live style block' : ' · Add one reversible style block');
        get('pre').textContent = patch.css.split('\n').map(line => (patch.remove ? '− ' : '+ ') + line).join('\n');
        if (patch.remove) get('pre').className = 'remove';
        get('#save').textContent = patch.remove ? 'Undo edit' : 'Apply to file';
        if (key) {
          get('#vote').hidden = false;
          get('#vote').textContent = 'Remember only · ' + key;
        }
        return new Promise(resolve => {
          for (const button of document.querySelectorAll('button')) {
            button.onclick = event => { if (event.isTrusted) resolve(button.id); };
          }
        });
      }, { patch, source, key });
      if (page.isClosed() || !sameTarget(page.url(), new URL(config.url))) throw Error('Live page changed. Reopen Live.');
      if (action === 'save') return commit(patch);
      if (action === 'vote' && key) {
        const result = require('node:child_process').execFileSync(config.binary, ['preferences', '--vote', key],
          { encoding: 'utf8', windowsHide: true });
        config.preferences = JSON.parse(result).votes;
        return { event: 'remembered', key, message: 'Project preference saved. Source unchanged.' };
      }
      return { event: 'cancelled', message: 'No changes made.' };
    } catch (error) {
      if (tab?.isClosed()) return { event: 'cancelled', message: 'No changes made.' };
      return { event: 'rejected', message: error.message.split('\n')[0].replace(/^page.evaluate: Error: /, '') };
    } finally {
      if (tab) page.off('close', close);
      await close();
    }
  }
  return { capture, review, undo: () => commit(removal()) };
}
if (module.parent) module.exports = createLiveEditor;
