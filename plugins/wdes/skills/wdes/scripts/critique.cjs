// The reviewer supplies the roles. Never infer priority from page text or CSS class names.
function measureComposition({lead, support, repeat}) {
  const round = n => Math.round(n * 100) / 100;
  function box(node) {
    if (!node.checkVisibility({opacityProperty:true, visibilityProperty:true})) return null;
    const {left,top,right,bottom} = node.getBoundingClientRect();
    if (right <= left || bottom <= top) return null;
    return {left:round(left),top:round(top),right:round(right),bottom:round(bottom)};
  }
  function anchor(nodes) {
    if (nodes.length !== 1) return {state:'unresolved',matches:nodes.length};
    const rect = box(nodes[0]);
    if (!rect) return {state:'hidden'};
    const s = getComputedStyle(nodes[0]);
    return {state:'measured', ...rect, size:s.fontSize, weight:s.fontWeight, leading:s.lineHeight,
      color:s.color, background:s.backgroundColor};
  }
  const first = document.querySelectorAll(lead), next = document.querySelectorAll(support);
  const a = anchor(first), b = anchor(next);
  const result = {lead:a,support:b};
  if (a.state === 'measured' && b.state === 'measured') {
    if (first[0].contains(next[0]) || next[0].contains(first[0])) {
      result.unresolved = 'Choose separate elements without containment.';
    } else {
      result.pair = {
        gapX:round(Math.max(0, b.left-a.right, a.left-b.right)),
        gapY:round(Math.max(0, b.top-a.bottom, a.top-b.bottom)),
        leftDelta:round(b.left-a.left), rightDelta:round(b.right-a.right),
        supportPrecedesLead:!!(first[0].compareDocumentPosition(next[0]) & Node.DOCUMENT_POSITION_PRECEDING),
      };
    }
  }
  if (repeat) {
    const nodes = document.querySelectorAll(repeat);
    const sample = {matched:nodes.length,sampled:0,inside:0,verticalGaps:[],truncated:nodes.length>120};
    if (a.color && !/(?:, |\/ )0\)$/.test(a.color)) sample.leadColorFills = 0;
    const left = new Set(), right = new Set();
    let previous;
    for (let i=0; i<Math.min(120,nodes.length); i++) {
      const node = nodes[i], rect = box(node);
      if (!rect) continue;
      sample.sampled++;
      left.add(rect.left);
      right.add(rect.right);
      if (rect.left>=0 && rect.right<=innerWidth && rect.top>=0 && rect.bottom<=innerHeight)
        sample.inside++;
      if (sample.leadColorFills != null && getComputedStyle(node).backgroundColor === a.color)
        sample.leadColorFills++;
      if (previous && rect.top>=previous.bottom && rect.left<previous.right && rect.right>previous.left)
        sample.verticalGaps.push(round(rect.top-previous.bottom));
      previous = rect;
    }
    if (sample.sampled >= 2) sample.sharedEdge = left.size === 1 || right.size === 1;
    result.repeat = sample;
  }
  return result;
}

// Compare an explicitly chosen product example. A shared border is evidence
// about layout, not a verdict on whether a hover treatment belongs there.
function controlContext(el) {
  const rect = el.getBoundingClientRect(), edges = new Set();
  const bordered = (s, side) => {
    return parseFloat(s['border'+side+'Width']) > 0 && !/(?:, |\/ )0\)$/.test(s['border'+side+'Color']);
  };
  for (const other of [el.previousElementSibling,el.nextElementSibling]) {
    if (!other || !other.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
    const r = other.getBoundingClientRect();
    for (const [side,opposite,overlap] of [
      ['Left','Right',Math.min(rect.bottom,r.bottom)-Math.max(rect.top,r.top)],
      ['Right','Left',Math.min(rect.bottom,r.bottom)-Math.max(rect.top,r.top)],
      ['Top','Bottom',Math.min(rect.right,r.right)-Math.max(rect.left,r.left)],
      ['Bottom','Top',Math.min(rect.right,r.right)-Math.max(rect.left,r.left)],
    ]) {
      if (overlap > 0 && Math.abs(rect[side.toLowerCase()]-r[opposite.toLowerCase()]) <= 0.5 &&
          (bordered(getComputedStyle(el),side) || bordered(getComputedStyle(other),opposite))) edges.add(side.toLowerCase());
    }
  }
  const state = el.matches(':disabled,[aria-disabled=true]') ? 'disabled' :
    el.matches(':checked,[aria-checked=true],[aria-pressed=true],[aria-selected=true],[aria-current]:not([aria-current=false]):not([aria-current=""])') ?
      'selected' : 'rest';
  // A generated rule can sit in the gap. Its purpose must be checked visually.
  const lines = ['::before','::after'].filter(pseudo => {
    const s = getComputedStyle(el,pseudo);
    if (['none','normal'].includes(s.content) || s.display === 'none' ||
        s.visibility !== 'visible' || Number(s.opacity) === 0) return false;
    const w = parseFloat(s.width), h = parseFloat(s.height);
    return (w <= 2 && h > 2 && (bordered(s,'Left') || bordered(s,'Right'))) ||
           (h <= 2 && w > 2 && (bordered(s,'Top') || bordered(s,'Bottom')));
  });
  return {state,edges:[...edges],lines};
}

function changedKeys(a,b) {
  return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]);
}

async function sampleControl(page, selector, distinctFrom) {
  await page.mouse.move(-1,-1);
  const handle = await page.evaluateHandle(({selector,distinctFrom}) => {
    const nodes = document.querySelectorAll(selector);
    if (nodes.length !== 1) return null;
    const el = nodes[0];
    if (distinctFrom) {
      const lead = document.querySelector(distinctFrom);
      if (!lead || el.contains(lead) || lead.contains(el)) return null;
    }
    const still = new CSSStyleSheet();
    still.replaceSync('*,*::before,*::after {transition:none!important;animation:none!important}');
    document.adoptedStyleSheets = [...document.adoptedStyleSheets,still];
    return el;
  }, {selector,distinctFrom});
  const el = handle.asElement();
  if (!el) return null;
  const rest = await el.evaluate(readStyles,'rest');
  if (!rest) return null;
  const sample = {...await el.evaluate(controlContext),rest,hover:null};
  if (sample.state === 'disabled') return sample;
  const entry = await el.evaluateHandle(readStyles,'watch');
  const timeout = 2000;
  const deadline = performance.now() + timeout;
  let hover;
  try {
    // Watch transient masks per frame instead of spending the hover budget on
    // pointer retries. Leave scrolling and partial targets to Playwright.
    await page.waitForFunction(node => {
      const r = node.getBoundingClientRect();
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return true;
      return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }, el, {timeout});
    await el.hover({timeout: Math.max(1, Math.ceil(deadline - performance.now()))});
    // Chromium can update :hover after the pointer event. Share one budget.
    const remaining = Math.ceil(deadline - performance.now());
    if (remaining > 0) await page.waitForFunction(node=>node.matches(':hover'),el,{timeout:remaining});
    hover = await el.evaluate(readStyles,'hover');
  } catch { /* The control may be covered, detached or moving. */ }
  if (!hover) {
    hover = await entry.evaluate(state=>state.hover).catch(()=>null);
    sample.hoverNote = hover ? 'Measured on pointer entry only. Hover did not settle.' :
      `No hover sample within ${timeout/1000} seconds. Check for occlusion or movement.`;
  }
  if (hover) sample.hover = Object.fromEntries(changedKeys(rest,hover).map(k=>[k,hover[k] ?? 'absent']));
  return sample;
}

function compareControls(lead,peer) {
  if (!lead || !peer) return {state:'unresolved'};
  if (lead.state !== peer.state) return {state:'different state'};
  const rest = {};
  for (const key of changedKeys(lead.rest,peer.rest)) {
    rest[key] = {lead:lead.rest[key] ?? 'absent',peer:peer.rest[key] ?? 'absent'};
  }
  const summary = ({edges,lines,hover,hoverNote}) => ({edges,lines,hover,hoverNote});
  return {state:'compared',controlState:lead.state,rest,lead:summary(lead),peer:summary(peer)};
}

function comparisonNote(c) {
  if (c.state !== 'compared') return '<aside>Product example · ' + escape(c.state) +
    '. Choose separate, visible examples in the same state.</aside>';
  let html = '<h3>Product example · ' + escape(c.controlState) + '</h3>';
  const differences = Object.entries(c.rest);
  if (differences.length) {
    html += '<details><summary>Base style differences · ' + differences.length + ' (lead → example)</summary>';
    for (const [key,v] of differences) html += '<p>' + escape(key+' · '+v.lead+' → '+v.peer) + '</p>';
    html += '</details>';
  } else html += '<p>Sampled base styles match.</p>';
  for (const [name,s] of [['Lead',c.lead],['Example',c.peer]]) {
    const changes = s.hover ? Object.entries(s.hover).map(([k,v])=>k+' '+v).join(', ') || 'no sampled change' : 'unavailable';
    html += '<p><strong>' + name + '</strong> · bordered edges touching siblings · ' +
      (s.edges.join(', ') || 'none detected') +
      (s.lines.length ? ' · possible rule on ' + s.lines.join(', ') : '') + ' · hover · ' + escape(changes) +
      (s.hoverNote ? ' · ' + escape(s.hoverNote) : '') + '</p>';
  }
  return html + '<p>Mouse samples use reduced motion with transitions suppressed. Check the actual transition, focus and touch separately.</p>';
}

function designTrials({lead, support, pair, repeat, comparison}, intent) {
  if (!pair) return [];
  const trials = [];
  const trial = (lens,change,verify) => trials.push({lens,change,verify});
  if (comparison?.state === 'compared') {
    const {lead:target,peer,rest} = comparison;
    const key = ['font-size','font-weight','padding','background-color','border-radius','color','box-shadow','line-height','gap','font-family']
      .find(k=>rest[k]);
    if (key) trial('product pattern',
      'Try the existing variant first. Compare ' + key + ' (' + rest[key].lead + ' → ' + rest[key].peer + ') in the whole view.',
      'Keep a deliberate exception if it improves the task without competing with the primary action or hiding a state.');
    const extraSurface = target.hover && peer.hover && !target.hoverNote && !peer.hoverNote && Object.keys(target.hover).some(k=>
      /(?:^| )(background-color|box-shadow|border-radius|border-width|transform|translate|scale|rotate|opacity|visibility)$/.test(k) && !(k in peer.hover));
    if (extraSurface) {
      const boundary = target.edges.length || target.lines.length;
      trial(boundary ? 'shared edge' : 'hover',
        boundary ? 'Check whether the detected line separates items. Move across it beside a selection and try the example’s hover with a fixed boundary.' :
          'Compare the extra hover layer with the product example. Try the existing feedback on the same content.',
        'Keep the original if grouping remains clear and hover cannot be mistaken for selection. Recheck keyboard focus.');
    }
  }
  const stacked = support.top >= lead.bottom || lead.top >= support.bottom;
  if (intent === 'scan') {
    trial('composition', repeat?.sharedEdge ?
      'Keep the shared edge of the repeated elements. Try letting long descriptions wrap independently of that column.' :
      'If comparison requires backtracking, try a shared track for like values. Keep intentional group indents.',
      'Find an exception among ordinary entries, then repeat with a long label and a missing value.');
  } else if (intent === 'read') {
    trial('composition', stacked ?
      'Align the opening text with a meaningful edge of the lead. Preserve deliberate offsets in the artwork.' :
      'Try stacking the supporting text under the lead at the first awkward line break.',
      'Read through the transition at normal size and enlarged. Keep meaningful line endings and the subject in view.');
  } else {
    trial('composition', pair.supportPrecedesLead ?
      'Check the source order. If the support commits a choice, put the terms before it in both reading and focus order.' :
      'Group the chosen option, decisive condition and action on one axis. Keep alternatives available.',
      'Change the selection and confirm the consequence is clear before committing by keyboard.');
  }
  if (parseFloat(lead.size) < parseFloat(support.size) && Number(lead.weight) <= Number(support.weight)) {
    trial('hierarchy','If the support draws attention first, try its quieter text variant before increasing the lead size.',
      'Compare the first glance at both widths. Keep supporting text legible and protect urgent exceptions.');
  }
  if (lead.size === support.size && lead.weight === support.weight) {
    trial('typography', intent === 'read' ?
      'If the opening gets lost, try the existing title style on the lead while retaining the body measure.' :
      'If the two roles compete, try the existing emphasis weight on the lead only. Keep peer values equal.',
      'Compare with the original at the same width. Retain equal treatment if position or content already separates the roles.');
  }
  if (repeat?.sampled >= 2) {
    trial('repetition', intent === 'scan' ?
      'Keep a stable slot for changing states. Try removing one redundant frame or constant mark across the set.' :
      'Temporarily mute one recurring motif. Keep it where it identifies a section, affordance or change of state.',
      'Compare the first, middle and last instance. Restore the cue if grouping, recognition or selection becomes harder.');
    if (repeat.leadColorFills >= 2) {
      trial('color','If routine fills compete with the lead, try the existing neutral surface on those items only.',
        'Preserve intentional brand echoes, state labels and focus. Recheck rendered contrast in each affected theme.');
    }
    if (stacked && !pair.gapX && pair.gapY > 0 && repeat.verticalGaps.length && pair.gapY >= Math.max(...repeat.verticalGaps)) {
      trial('spacing','If the pair belongs together more closely than neighboring items, try the next smaller internal gap token.',
        'Compare ownership after wrapping. Preserve hit areas and the space that separates unrelated groups.');
    }
  }
  return trials;
}

function critiqueCard({viewport,measurements:m,trials,blockedRequests}) {
  let html = '<section><h2>' + sizeLabel(viewport) + '</h2>' + blockedNote(blockedRequests) +
    '<h3>Measurements</h3>';
  for (const [name,a] of [['Lead',m.lead],['Support',m.support]]) {
    const detail = a.state === 'measured' ?
      'Box (' + [a.left,a.top].join(', ') + ') to (' + [a.right,a.bottom].join(', ') +
      ') · size ' + a.size + ' · weight ' + a.weight + ' · line height ' + a.leading +
      ' · text ' + a.color + ' · background ' + a.background :
      a.state === 'hidden' ? 'No visible box' : a.matches + ' matches';
    html += '<p><strong>' + name + '</strong> · ' + escape(detail) + '</p>';
  }
  const p = m.pair, r = m.repeat;
  if (p) html += '<p>Horizontal gap ' + p.gapX + ' · vertical gap ' + p.gapY +
    ' · left and right edge shifts ' + p.leftDelta + ', ' + p.rightDelta +
    ' CSS px · ' + (p.supportPrecedesLead ? 'Support' : 'Lead') + ' first in the DOM</p>';
  if (r) {
    html += '<p>Repeated elements · ' + r.matched + ' matches · ' + r.sampled + ' measured · ' +
      r.inside + ' boxes fully inside viewport' +
      (r.sharedEdge == null ? '' : r.sharedEdge ? ' · shared left or right edge' : ' · no common left or right edge') +
      (r.leadColorFills == null ? '' : ' · ' + r.leadColorFills + ' fills matching lead text color') +
      (r.verticalGaps.length ? ' · consecutive vertical gaps ' + r.verticalGaps.join(', ') + ' CSS px' : '') + '</p>';
    if (r.truncated) html += '<aside>Only the first 120 matches inspected.</aside>';
  }
  if (m.comparison) html += comparisonNote(m.comparison);
  if (!p) return html + '<aside>' + escape(m.unresolved || 'Choose one rendered element per role.') + '</aside></section>';
  html += '<h3>Design trials</h3>';
  for (const t of trials) html += '<details><summary>' + escape(t.lens[0].toUpperCase()+t.lens.slice(1)) +
    ' · ' + escape(t.change) + '</summary><p><strong>Check</strong> · ' + escape(t.verify) + '</p></details>';
  return html + '</section>';
}

async function review(browser,{pages,viewports,checks}) {
  const runs = [];
  for (const viewport of viewports) {
    const {measurements,blockedRequests:blocked,lead} = await withPage(browser,pages[0],viewport,async page => {
      const measurements = await page.evaluate(measureComposition,checks);
      const lead = checks.peer && measurements.pair ? await sampleControl(page,checks.lead) : null;
      return {measurements,lead};
    });
    let blockedRequests = blocked;
    if (checks.peer && measurements.pair) {
      // Isolate the two pointer paths so a hover menu cannot pollute the other sample.
      const example = await withPage(browser,pages[1] || pages[0],viewport,async page => ({
        peer:await sampleControl(page,checks.peer,pages[1] ? null : checks.lead),
      }));
      blockedRequests += example.blockedRequests;
      measurements.comparison = compareControls(lead,example.peer);
    }
    runs.push({viewport,measurements,blockedRequests,trials:designTrials(measurements,checks.intent)});
  }
  const intro = '<p>Compare the intended lead with its supporting detail. Box geometry and computed styles cannot establish attention, exposure or contrast. Test each suggestion against the actual task before changing the design.</p>';
  return {title:'Visual critique · ' + checks.intent, result:{intent:checks.intent,runs},
    content:intro + runs.map(critiqueCard).join('')};
}
