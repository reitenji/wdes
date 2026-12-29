'use strict';

// Runs in the page. A focus ring alone should not reset an updated fill.
// Only return flags and distances. No selectors or declarations cross into
// the saved stylesheet. Unknown CSS keeps the conservative state guard.
function authoredPaint(selectors) {
  const flags = { hover:1, focus:2, 'focus-visible':4, 'focus-within':8, active:16 };
  const elements = selectors.map(selector=>document.querySelector(selector));
  const masks = elements.map(el=>el ? 0 : 31);
  const owners = elements.map(()=>new Set());
  const visited = new Set();
  let remaining = 6000;
  function inspect(rules) {
    if (!rules || visited.has(rules)) return;
    visited.add(rules);
    for (const rule of rules) {
      if (--remaining < 0) throw Error('Large style tree');
      if (rule.styleSheet) inspect(rule.styleSheet.cssRules);
      if (rule.cssRules?.length) inspect(rule.cssRules);
      if (!rule.style || !rule.selectorText ||
          ![...rule.style].some(k=>k.startsWith('--') || /^(?:color|-webkit-text-fill-color|border-.+-color)$/.test(k) ||
            k.startsWith('background') || k==='all' || k==='filter' || k==='opacity')) continue;
      let bits = 0;
      const subject = rule.selectorText.replace(/:(hover|focus-visible|focus-within|focus|active)(?![\w-])/gi,
        (_, state)=>{ bits |= flags[state.toLowerCase()]; return ':where(*)'; });
      if (!bits) continue;
      // Replacing a negated state with a wildcard can hide the rule entirely.
      if (/:not\(|:has\(|&/i.test(subject)) throw Error('Ambiguous state selector');
      for (let i=0;i<elements.length;i++) {
        const el = elements[i];
        if (!el?.closest(subject)) continue;
        masks[i] |= bits;
        if (!(bits & 8)) continue;
        // Record only distances. Never write the site's selectors into the patch.
        // Match ordinary groups branch by branch. Functional selectors may
        // contain their own commas and stay intact for the browser to parse.
        const groups = /[("'\\\[]/.test(rule.selectorText) ? [rule.selectorText] : rule.selectorText.split(',');
        const focused = groups.filter(group=>/:focus-within(?![\w-])/i.test(group)).join(',');
        if (!focused) continue;
        let level = 0;
        for (let a=el.parentElement; a; a=a.parentElement) level++;
        if (level>32) continue;
        for (let depth=0; depth<=level; depth++) {
          const owner = ':where(:root' + ' > *'.repeat(level-depth) + ')';
          const scoped = focused.replace(/:focus-within(?![\w-])/gi, owner);
          if (el.closest(scoped)) owners[i].add(depth);
        }
      }
    }
  }
  try {
    for (const sheet of [...document.styleSheets, ...document.adoptedStyleSheets]) {
      if (!sheet.disabled && !sheet.ownerNode?.matches('style[data-wdes-refine],style[data-wdes-patch]'))
        inspect(sheet.cssRules);
    }
    return masks.map((bits,i)=>owners[i].size ? {bits, within:[...owners[i]]} : bits);
  } catch { return selectors.map(()=>31); }
}

// Never replace selection, validation, checked or disabled colors. Protect
// nested labels and icons whenever the owning control enters those states.
function paintGuard(...masks) {
  const states = [':disabled','[aria-disabled=true]','[aria-pressed=true]','[aria-selected=true]',
    '[aria-checked=true]','[aria-invalid=true]',':checked',':is(input,textarea,select):invalid'];
  let flags = 0;
  const within = new Set();
  for (const mask of masks) {
    const bits = mask?.bits ?? mask;
    const valid = Number.isInteger(bits) && bits>=0 && bits<=31 ? bits : 31;
    flags |= valid;
    if (!(valid & 8)) continue;
    // A blanket :focus-within * would match everything beneath html on every Tab.
    const depths = mask?.within;
    if (Array.isArray(depths) && depths.length && depths.length<=33 &&
        depths.every(d=>Number.isInteger(d) && d>=0 && d<=32)) {
      for (const d of depths) within.add(':focus-within' + ' > *'.repeat(d));
    } else {
      within.add(':focus-within');
      within.add(':focus-within:not(html,body) > *');
    }
  }
  if (flags & 1) states.push(':is(button,a[href],input,select,textarea,summary,[role=button],[tabindex]):hover');
  if (flags & 2) states.push(':focus');
  if (flags & 4) states.push(':focus-visible');
  if (flags & 16) states.push(':is(button,a[href],input,select,textarea,summary,[role=button],[tabindex]):active');
  const state = ':is('+states.join(',')+')';
  return ':not('+state+','+state+' *'+(within.size ? ','+[...within].join(',') : '')+(flags & 1 ? ',:hover' : '')+(flags & 16 ? ',:active' : '')+')';
}

if (module.parent) module.exports = { authoredPaint, paintGuard };
