// Defaults use semantic roles. Named selector groups replace the defaults.
// Capture the resting view before moving the pointer or focus.
const DEFAULTS = [
  ['button','button,[role="button"],input[type="submit"],input[type="button"]'],
  ['link','a[href]'], ['title','h1'], ['subtitle','h2'], ['heading','h3'], ['body','p'],
  ['label','label'], ['field','input:not([type]),input[type="text"],input[type="email"],input[type="search"]'],
  ['select','select'], ['textarea','textarea'],
].map(([name,selector])=>({name,selector}));

function readStyles(node) {
  if (!node.isConnected || !node.checkVisibility({opacityProperty:true,visibilityProperty:true})) return null;
  const rect = node.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const style = getComputedStyle(node);
  const keys = [
    'font-family','font-size','font-weight','line-height','letter-spacing','color','background-color',
    'padding','margin-block','gap','border-radius','border-width','border-color',
    'outline-style','outline-width','outline-color',
  ];
  const values = Object.fromEntries(keys.map(key=>[key,style.getPropertyValue(key)]));
  // Inactive border and outline colors often just repeat the text color.
  if (style.outlineStyle === 'none') values['outline-color'] = 'none';
  if (style.borderWidth === '0px') values['border-color'] = 'none';
  return values;
}

async function collect(page, groups) {
  const {targets,truncated} = await page.evaluate(({ groups, custom }) => {
    const still = new CSSStyleSheet();
    still.replaceSync('* { transition: none !important; animation: none !important }');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets,still];
    const targets = [], seen = new Set();
    function locationOf(node) {
      const parts = [];
      // Use structural paths so identifiers containing customer data stay local.
      while (node && node !== document.documentElement) {
        let index = 1;
        for(let n = node.previousElementSibling;n;n=n.previousElementSibling)
          if(n.localName === node.localName) index++;
        parts.unshift(CSS.escape(node.localName) + ':nth-of-type(' + index + ')');
        node = node.parentElement;
      }
      return 'html > ' + parts.join(' > ');
    }
    for (const {name,selector} of groups) {
      for (const node of document.querySelectorAll(selector)) {
        if (seen.has(node) || !node.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
        const rect = node.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        seen.add(node);
        if (targets.length >= 120) return {targets,truncated:true};
        const variant = node.getAttribute('data-wdes-group');
        targets.push({
          group:!custom && /^[\w-]{1,48}$/.test(variant || '') ? name + '/' + variant : name,
          selector:locationOf(node),
          disabled:node.matches(':disabled,[aria-disabled="true"]'),
          button:node.matches('button,[role="button"],input[type="submit"],input[type="button"]'),
        });
      }
    }
    return {targets,truncated:false};
  }, {groups:groups.length ? groups : DEFAULTS, custom:!!groups.length});

  const samples = [];
  let skipped = 0;
  const capture = async (el,target,state) => {
    const styles = await el.evaluate(readStyles);
    if (styles) samples.push({group:target.group,selector:target.selector,state,styles});
    else skipped++;
  };
  const buttons = [];
  for (const target of targets) {
    const el = await page.$(target.selector);
    if (!el) { skipped++; continue }
    await capture(el,target,target.disabled ? 'disabled' : 'rest');
    if (target.button && !target.disabled) buttons.push({el,target});
    else await el.dispose();
  }
  for(const {el,target} of buttons.slice(0,12)) {
    try {
      await el.hover({timeout:750});
      await capture(el,target,'hover');
    } catch { skipped++ }
    try {
      await page.mouse.move(-1,-1);
      await el.focus();
      if (await el.evaluate(node=>node.matches(':focus'))) await capture(el,target,'focus');
      else skipped++;
    } catch { skipped++ }
    await el.dispose();
  }
  return {samples,skipped,truncated:truncated || buttons.length > 12};
}

// Count distinct pages per value, so a repeated card cannot overwhelm other pages.
function compareRoles(pages) {
  const cohorts = new Map(), findings = [];
  for(const page of pages) for(const sample of page.samples) {
    const key = sample.group + ':' + sample.state;
    if (!cohorts.has(key)) cohorts.set(key,[]);
    cohorts.get(key).push({...sample,page:page.page});
  }
  let shared = 0;
  for(const entries of cohorts.values()){
    const coverage = new Set(entries.map(s=>s.page)).size;
    if (coverage < 2) continue;
    shared++;
    const {group,state,styles} = entries[0];
    for (const key of Object.keys(styles)) {
      const alternatives = new Map();
      for(const {page,selector,styles} of entries){
        const value = styles[key];
        if (!alternatives.has(value)) alternatives.set(value, {value,locations:new Map()});
        const found = alternatives.get(value);
        if (!found.locations.has(page)) found.locations.set(page,selector);
      }
      // If every page has exactly the same options, there is no cross-page drift.
      if([...alternatives.values()].every(v=>v.locations.size === coverage)) continue;
      const ranked = [...alternatives.values()].sort((a,b)=>b.locations.size-a.locations.size);
      const options = ranked.map(({value,locations})=>({
        value, examples:[...locations].map(([page,selector])=>({page,selector})),
      }));
      const tie = ranked[0].locations.size === ranked[1].locations.size;
      findings.push({group,state,property:key,reference:options[0].value,
        basis:tie?'first-observed':'most-pages',options});
    }
  }
  return {shared,findings};
}

function consistencyCard(run) {
  let html = '<section><h2>' + sizeLabel(run.viewport) + '</h2>' +
    '<p class="status">' + run.shared + ' shared role and state pairs · ' +
    run.findings.length + ' property differences</p>';
  for(const p of run.pages) {
    html += '<p>Page ' + p.page + ' · ' + escape(p.label) + ' · ' + p.count + ' samples</p>';
    if (p.truncated || p.skipped) html += '<aside>Partial coverage. ' + p.skipped +
      ' states unavailable.' + (p.truncated?' Sampling limit reached.':'') + '</aside>';
    html += blockedNote(p.blockedRequests);
  }
  if(!run.shared) html += '<aside>No shared role at this size. Check group selectors and page states.</aside>';
  for(const finding of run.findings) {
    const note = finding.basis === 'first-observed' ? 'Review the first reference (equal page counts)' :
      'Consider the most common value across pages';
    html += '<details><summary>' + escape(finding.group) + ' · ' + escape(finding.state) +
      ' · ' + escape(finding.property) + '</summary><p>' + note + ' · <code>' +
      escape(finding.reference) + '</code></p>';
    for(const option of finding.options) {
      html += '<p><strong>' + escape(option.value) + '</strong></p>';
      for(const example of option.examples)
        html += '<p>Page ' + example.page + ' · <code>' + escape(example.selector) + '</code></p>';
    }
    html += '</details>';
  }
  return html + '</section>';
}

async function review(browser,{pages,viewports,checks}) {
  const runs = [];
  for(const viewport of viewports){
    const observed = [];
    for(const [index,url] of pages.entries()){
      const parsed = new URL(url);
      const label = parsed.protocol === 'file:' ? path.relative(process.cwd(),fileURLToPath(url)) : parsed.pathname;
      const measures = await withPage(browser,url,viewport,page=>collect(page,checks.groups));
      observed.push({page:index+1,label,...measures});
    }
    runs.push({viewport,...compareRoles(observed),
      pages:observed.map(({samples,...meta})=>({...meta,count:samples.length}))});
  }
  const intro = '<p>Compare the same role and state within each viewport. Check component variants before adopting a reference. Locations show one example per page and value.</p>';
  return {title:'Cross-page consistency', result:{runs},content:intro + runs.map(consistencyCard).join('')};
}
