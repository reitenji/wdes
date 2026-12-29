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

  async function addition(choice, page) {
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
    const guards = typeof paintGuard === 'function' ? { authoredPaint, paintGuard } : require('./paint.cjs');
    const masks = rules.some(rule => Object.keys(rule.styles).some(k => k.endsWith('color')))
      ? await page.evaluate(guards.authoredPaint, rules.map(rule => rule.selector)) : [];
    const css = rules.map((rule, i) => {
      const layout = [], paint = [];
      for (const [k, v] of Object.entries(rule.styles)) {
        (k.endsWith('color') ? paint : layout).push('  ' + k + ': ' + v + ' !important;');
      }
      // Keep the product's focus, selection, error and disabled states.
      const rest = paint.length ? guards.paintGuard(masks?.[i]) : '';
      const block = (selector, list) => [selector + ' {', ...list, '}'].join('\n');
      return [layout.length && block(rule.selector, layout), paint.length && block(rule.selector + rest, paint)]
        .filter(Boolean).join('\n');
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

  // Replay the static edit in a separate document. The review tab must never
  // mount project markup or run its scripts. The source still has to match the
  // captured bytes after this check and at the instant of the write.
  async function checkEdit(browser, patch) {
    const context = await browser.newContext({
      offline: true, javaScriptEnabled: false, reducedMotion: 'reduce', serviceWorkers: 'block',
      acceptDownloads: false,
    });
    try {
      function inside(projectFile) {
        const relative = path.relative(root, projectFile);
        return !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep);
      }
      await context.route('**/*', route => {
        const req = route.request();
        if (req.isNavigationRequest() && req.url() === config.url && !req.frame().parentFrame()) {
          return route.fulfill({contentType:'text/html; charset=utf-8',body:patch.text});
        }
        if (['image','font','stylesheet'].includes(req.resourceType()) && req.url().startsWith('file:///')) {
          try {
            const local = fileURLToPath(req.url());
            if (inside(local) && inside(fs.realpathSync(local)) && fs.statSync(local).isFile()) return route.continue();
          } catch { /* No external resources. */ }
        }
        return route.abort();
      });
      const test = await context.newPage();
      test.setDefaultTimeout(5000);
      await test.goto(config.url);
      await test.evaluate(() => {
        const stable = new CSSStyleSheet();
        stable.replaceSync('*{transition:none!important;animation:none!important}');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, stable];
      });
      const sheet = await test.evaluateHandle(marker => document.querySelector('style[data-wdes-patch="' + marker + '"]'),patch.marker);
      const sizes = [[320,700],[390,844],[768,1024],[1280,800]];
      let changed = false;
      for (const [width,height,colorScheme] of sizes.flatMap(([w,h])=>[[w,h,'light'],[w,h,'dark']])) {
        await test.emulateMedia({colorScheme});
        await test.setViewportSize({width,height});
        const result = await sheet.evaluate(async (style, rules) => {
          if (!style?.sheet?.cssRules.length) return 'UI-004 blocked stylesheet';
          const nodes = rules.map(rule => document.querySelector(rule.selector));
          if (nodes.some(n => !n)) return 'GOV-002 missing target';
          for (const [i, rule] of rules.entries()) {
            for (const [key,value] of Object.entries(rule.styles)) {
              const token = /^var\(\s*(--[a-zA-Z0-9_-]+)\s*\)$/i.exec(value.trim());
              if (token && !CSS.supports(key, getComputedStyle(nodes[i]).getPropertyValue(token[1]).trim())) {
                return 'UI-004 missing or invalid project token';
              }
            }
          }
          const scope = [nodes[0],...nodes[0].querySelectorAll('*')].filter(n =>
            n instanceof HTMLElement && !n.matches('script,style,template,noscript'));
          if (scope.length > 1000) return 'GOV-002 select a smaller component';
          function luminance(color) {
            const values = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(color);
            let channels = values && values.slice(1).map(Number);
            if (!channels) {
              if (!/^(?:oklch|oklab|lch|lab|color)\(/.test(color) || color.includes('/')) return null;
              const ctx = new OffscreenCanvas(1,1).getContext('2d');
              if (!ctx) return null;
              ctx.fillStyle='transparent'; ctx.fillStyle=color; ctx.fillRect(0,0,1,1);
              const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;
              if (a!==255) return null;
              channels=[r,g,b];
            }
            return channels.reduce((sum,c,i)=>sum+[.2126,.7152,.0722][i]*
              (c<10.315 ? c/3294.6 : ((c/255+.055)/1.055)**2.4),0);
          }
          function inspect(el) {
            if (!el.checkVisibility({opacityProperty:true,visibilityProperty:true})) return {};
            const s = getComputedStyle(el), rect = el.getBoundingClientRect();
            const clipped = (axis, outer, inner) => /clip|hidden/.test(axis) && outer > inner + 1;
            const box = {
              visible: rect.width > 0 && rect.height > 0,
              clip: clipped(s.overflowX,el.scrollWidth,el.clientWidth) || clipped(s.overflowY,el.scrollHeight,el.clientHeight),
              small: el.matches('button,input,select,textarea,[role=button]') && (rect.width<24 || rect.height<24),
            };
            if (![...el.childNodes].some(n=>n.nodeType===3 && n.data.trim()) && !el.matches('input,textarea,select')) return box;
            box.size = parseFloat(s.fontSize);
            box.foreground = s.color;
            box.background = s.backgroundColor;
            if (s.webkitTextFillColor !== s.color) return box;
            const fg = luminance(s.color);
            let bg = null;
            for (let a=el;a;a=a.parentElement) {
              const layer = getComputedStyle(a);
              if (layer.opacity!=='1' || layer.filter!=='none' || layer.mixBlendMode!=='normal' ||
                  layer.backdropFilter!=='none' || layer.maskImage!=='none') return box;
              if (bg!==null) continue;
              if (layer.backgroundImage!=='none') return box;
              bg = luminance(layer.backgroundColor);
              if (bg===null && layer.backgroundColor!=='rgba(0, 0, 0, 0)') return box;
              if (!a.parentElement && bg===null && /^(normal|light)$/.test(layer.colorScheme)) bg=1;
            }
            if (fg!==null && bg!==null) {
              box.ratio = (Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05);
              box.low = box.ratio < (parseFloat(s.fontSize)>=24 ? 3 : 4.5);
            }
            return box;
          }
          function overflow() {
            const clipped = [], target = nodes[0].getBoundingClientRect();
            // A control may fit its own box while a parent cuts it off.
            for (let parent = nodes[0].parentElement; parent; parent = parent.parentElement) {
              const css = getComputedStyle(parent), rect = parent.getBoundingClientRect();
              // Scroll dimensions miss content pushed beyond the start edge.
              const axis = (mode, overflow, start, end) => /hidden|clip/.test(mode)
                ? [overflow, Math.max(0, Math.round(start)), Math.max(0, Math.round(end))] : [0,0,0];
              clipped.push(
                ...axis(css.overflowX, parent.scrollWidth-parent.clientWidth, rect.left-target.left, target.right-rect.right),
                ...axis(css.overflowY, parent.scrollHeight-parent.clientHeight, rect.top-target.top, target.bottom-rect.bottom),
              );
            }
            return { page: Math.max(0, document.documentElement.scrollWidth - innerWidth), clipped };
          }
          async function sample(disabled) {
            style.sheet.disabled = disabled;
            await document.fonts.ready;
            const values = nodes.map((node,i) => {
              if (!node.checkVisibility({opacityProperty:true,visibilityProperty:true})) return null;
              const computed = getComputedStyle(node);
              return Object.keys(rules[i].styles).map(k=>computed.getPropertyValue(k));
            });
            const boxes = scope.map(inspect);
            const normal = overflow();
            const stress = new CSSStyleSheet();
            stress.replaceSync('html{font-size:200%!important}');
            const original = document.adoptedStyleSheets.slice();
            document.adoptedStyleSheets = [...original,stress];
            try { return {nodes:boxes,normal,values,zoom:overflow(),large:scope.map(inspect)}; }
            finally { document.adoptedStyleSheets = original; }
          }
          const before = await sample(true), after = await sample(false);
          for (const size of ['normal', 'zoom']) {
            if (after[size].page > before[size].page) return 'RWD-003 horizontal overflow';
            if (after[size].clipped.some((value, i) => value > before[size].clipped[i])) return 'RWD-003 ancestor clipping';
          }
          for (const [i,current] of after.nodes.entries()) {
            const original = before.nodes[i];
            if (original.visible && !current.visible || before.large[i].visible && !after.large[i].visible) return 'RWD-006 hidden content';
            if (current.clip && !original.clip || after.large[i].clip && !before.large[i].clip) return 'RWD-003 clipping';
            if (current.small && !original.small) return 'A11Y-007 target size';
            if (current.size < Math.min(12, original.size)) return 'UI-006 reduced legibility';
            if (current.low && (!original.low || current.ratio < original.ratio)) return 'A11Y-003 text contrast';
            if (current.size && !current.ratio && (original.ratio ||
                original.foreground!==current.foreground || original.background!==current.background))
              return 'A11Y-003 unresolved contrast';
          }
          return JSON.stringify(before.values) !== JSON.stringify(after.values);
        }, patch.rules);
        if (typeof result === 'string') throw Error(result + ' at ' + width + 'px (' + colorScheme + '). Source unchanged.');
        changed ||= result;
      }
      if (!changed) throw Error('UI-004 no effective change on the visible target. Source unchanged.');
    } finally { await context.close(); }
  }

  async function review(page, choice) {
    let tab;
    const close = () => tab?.close().catch(() => {});
    try {
      unchanged();
      const patch = choice.event === 'undo' ? removal() : await addition(choice, page);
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
        button:disabled{cursor:default;opacity:.65}
        </style><strong>WDES &nbsp; / &nbsp; Live</strong><h1>Review source edit</h1>
        <p></p><pre></pre><button id="save"></button><button id="vote" hidden></button><button id="cancel">Cancel</button>
        <p role="status"></p>`);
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
          const buttons = document.querySelectorAll('button');
          for (const button of buttons) {
            button.onclick = event => {
              if (!event.isTrusted || button.disabled) return;
              for (const control of buttons) control.disabled = true;
              if (button.id === 'save' && !patch.remove) {
                get('[role="status"]').textContent = 'Checking the edit before saving…';
              }
              resolve(button.id);
            };
          }
        });
      }, { patch, source, key });
      if (page.isClosed() || !sameTarget(page.url(), new URL(config.url))) throw Error('Live page changed. Reopen Live.');
      if (action === 'save') {
        unchanged();
        if (!patch.remove) await checkEdit(page.context().browser(), patch);
        if (page.isClosed() || tab.isClosed() || !sameTarget(page.url(), new URL(config.url))) {
          throw Error('Live page changed during review.');
        }
        return commit(patch);
      }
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
