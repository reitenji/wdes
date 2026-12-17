(element = null, typography, design = false) => {
  const limit = 100;
  const excluded = '[data-wdes-live], [hidden], [inert], [aria-hidden="true" i]';
  const scope = element ?? document;
  const findings = [];
  const selectors = new WeakMap();

  // Report structural selectors only. Labels, links and form contents stay in the page.
  function selectorFor(node) {
    if (selectors.has(node)) return selectors.get(node);
    let path = '';
    for (let current = node; current; current = current.parentElement) {
      const suffix = path ? ' > ' + path : '';
      if (current.id && current.id.length <= 128) {
        const id = '#' + CSS.escape(current.id);
        if (document.querySelectorAll(id).length === 1) {
          path = id + suffix;
          break;
        }
      }
      const tag = CSS.escape(current.localName);
      if (!current.parentElement) {
        path = tag + suffix;
        break;
      }
      let index = 1;
      for (let sibling = current.previousElementSibling; sibling; sibling = sibling.previousElementSibling) {
        if (sibling.localName === current.localName) index++;
      }
      path = tag + ':nth-of-type(' + index + ')' + suffix;
      if (path.length > 512) return null;
    }
    if (path.length > 512 || document.querySelector(path) !== node) return null;
    selectors.set(node, path);
    return path;
  }

  if (element && (element.getRootNode() !== document || element.closest('[data-wdes-live]'))) {
    throw new Error('Select an element in the main page.');
  }
  const selector = element ? selectorFor(element) : null;
  if (element && !selector) throw new Error('Select a shallower element or assign a unique ID.');
  const viewport = document.documentElement;
  const bounds = element?.getBoundingClientRect();
  const width = bounds ? Math.round(bounds.width) : viewport.clientWidth;
  const height = bounds ? Math.round(bounds.height) : window.innerHeight;

  function styleContext(node) {
    const computed = getComputedStyle(node);
    const styles = {};
    const metric = /^(?:normal|-?(?:\d+\.)?\d+(?:px|%)?)(?: (?:normal|-?(?:\d+\.)?\d+(?:px|%)?)){0,3}$/;
    const palette = /^(?:(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab)\(|color\((?:display-p3|srgb|srgb-linear|rec2020|a98-rgb|prophoto-rgb|xyz(?:-d50|-d65)?) )[-+\d.e%, /]+\)$/;
    for (const key of ['font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'background-color', 'border-radius', 'padding', 'gap']) {
      const value = computed.getPropertyValue(key);
      const pattern = key.endsWith('color') ? palette : metric;
      if (value.length <= 96 && pattern.test(value)) styles[key] = value;
    }
    return styles;
  }

  function complexLayout(node, style) {
    return style.columnWidth !== 'auto' || !['auto', '1'].includes(style.columnCount) ||
      style.writingMode !== 'horizontal-tb' || style.webkitLineClamp !== 'none' ||
      style.textOverflow === 'ellipsis' || style.transform !== 'none' ||
      (style.overflowX !== 'visible' && node.scrollWidth > node.clientWidth) ||
      (style.overflowY !== 'visible' && node.scrollHeight > node.clientHeight);
  }

  // A raised number can share most of its vertical extent with a much larger
  // word. Match the smaller fragment to that row, even with different centers.
  function sameRow(row, y, height) {
    const distance = Math.abs(row.y - y);
    if (distance <= 3) return true;
    const smaller = Math.min(row.height, height);
    return smaller > 0 && distance <= (row.height + height) / 2 - .65 * smaller;
  }

  // Only the selection gets per-grapheme measurements. Keep the cheaper line
  // count on its own for long passages and layouts without a single measure.
  function lineProfile(centers, initial) {
    const style = getComputedStyle(element);
    if (!Intl.Segmenter || centers.length > 80 || element.closest(excluded) || element.isContentEditable ||
        !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
        !['block', 'inline-block', 'flow-root', 'list-item', 'inline'].includes(style.display) ||
        element.getClientRects().length !== 1 || complexLayout(element, style)) return;
    const content = bounds.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) -
      parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
    if (!(content > 0)) return;

    // Segment adjacent text runs together so an inline tag cannot split a
    // combining sequence. Only the numeric result leaves the page.
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    const runs = [];
    let text = '';
    let budget = 100;
    while (walker.nextNode()) {
      if (--budget < 0) return;
      const node = walker.currentNode;
      if (node.nodeType === Node.ELEMENT_NODE) {
        const child = getComputedStyle(node);
        if (node.matches(excluded) || !node.matches('a,b,br,cite,em,i,mark,s,small,span,strong,u,wbr') ||
            !node.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
            !(child.display === 'inline' || (child.display === 'block' && node.matches('em,span,strong'))) ||
            child.cssFloat !== 'none' || child.position !== 'static' || complexLayout(node, child)) return;
      } else if (node.length) {
        if (text.length + node.length > 2400) return;
        runs.push({ node, start: text.length });
        text += node.data;
      }
    }
    const rows = centers.map(row => ({ ...row, count: 0, left: Infinity, right: -Infinity }));
    const range = document.createRange();
    const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    let run = 0;
    for (const { index, segment } of segmenter.segment(text)) {
      while (runs[run + 1]?.start <= index) run++;
      range.setStart(runs[run].node, index - runs[run].start);
      const end = index + segment.length;
      while (runs[run + 1]?.start < end) run++;
      range.setEnd(runs[run].node, end - runs[run].start);
      let current;
      for (const box of range.getClientRects()) {
        // Chromium may return two zero-width fragments at a soft wrap.
        if (box.width < 0.1 || !box.height) continue;
        if (initial && box.top === initial.top && box.height === initial.height &&
            box.left >= initial.left - 0.1 && box.right <= initial.right + 0.1) continue;
        const y = box.top + box.height / 2;
        const row = rows.find(item => sameRow(item, y, box.height));
        if (!row || (current && current !== row)) return;
        if (!current) row.count++;
        current = row;
        row.left = Math.min(row.left, box.left);
        row.right = Math.max(row.right, box.right);
      }
    }
    if (rows.some(row => !row.count)) return;
    return {
      characters: rows.map(row => row.count),
      widths: rows.map(row => Math.round(row.right - row.left)),
      fill: rows.map(row => Math.round(100 * (row.right - row.left) / content)),
    };
  }

  function add(node, rule, message) {
    if (findings.length >= limit) return;
    const target = selectorFor(node);
    if (target) findings.push({ rule, selector: target, message });
  }

  function hasLabel(node) {
    return node.getAttribute('aria-label')?.trim() || node.getAttribute('title')?.trim();
  }

  function hasContent(node) {
    return node.textContent.trim() || node.getAttribute('alt')?.trim() ||
      Array.from(node.querySelectorAll('img[alt]')).some(img => img.alt.trim());
  }

  // These are name cues. Full accessible-name computation belongs to the browser audit.
  function hasNameCue(node) {
    if (hasLabel(node)) return true;
    const refs = node.getAttribute('aria-labelledby')?.trim().split(/\s+/) ?? [];
    if (refs.some(id => {
      const label = document.getElementById(id);
      return label && (hasLabel(label) || hasContent(label));
    })) return true;
    if (node.labels && Array.from(node.labels).some(hasContent)) return true;
    if (node.matches('input')) {
      if (node.type === 'submit' || node.type === 'reset') return true;
      if (node.type === 'button') return Boolean(node.value.trim());
      return node.type === 'image' && Boolean(node.alt.trim());
    }
    if (node.matches('select, textarea, [role="textbox"], [role="searchbox"], [role="combobox"]')) {
      return false;
    }
    return hasContent(node);
  }

  function visible(node) {
    return !node.closest(excluded) &&
      node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  }

  function hasLabelTarget(node) {
    if (!node.matches('input[type="radio" i], input[type="checkbox" i]')) return false;
    return Array.from(node.labels).some(label => {
      if (!visible(label) || getComputedStyle(label).pointerEvents === 'none') return false;
      if (Array.from(label.querySelectorAll(controls)).some(other => other !== node)) return false;
      // A wrapped inline label may have a large bounding box but only thin clickable lines.
      return Array.from(label.getClientRects()).some(box => box.width >= 24 && box.height >= 24);
    });
  }

  function inspect(node) {
    if (!visible(node)) return;
    if (node.matches('img:not([alt]):not([role="presentation" i], [role="none" i])')) {
      add(node, 'A11Y-011', 'Image has no alt attribute. Check whether it conveys information or is decorative.');
    }
    if (!node.matches(controls)) return;
    if (!hasNameCue(node)) {
      add(node, 'A11Y-002', 'No accessible name cue found. Check the computed name in the accessibility tree.');
    }
    if (node.matches(':disabled, [aria-disabled="true" i]') || getComputedStyle(node).pointerEvents === 'none') return;
    const box = node.getBoundingClientRect();
    if ((box.width < 24 || box.height < 24) && !hasLabelTarget(node)) {
      add(node, 'A11Y-007', 'Target is under 24 × 24 CSS px. Check spacing and other applicable exceptions.');
    }
  }

  const controls = [
    'button', 'a[href]', 'input:not([type="hidden" i])', 'select', 'textarea', 'summary',
    '[role="button"]', '[role="link"]', '[role="switch"]', '[role="checkbox"]', '[role="radio"]',
    '[role="tab"]', '[role="menuitem"]', '[role="slider"]', '[role="textbox"]',
    '[role="searchbox"]', '[role="combobox"]',
  ].join(', ');
  const candidates = 'img:not([alt]), ' + controls;
  if (!element && (document.scrollingElement ?? viewport).scrollWidth > width + 1) {
    add(viewport, 'RWD-003', 'Page overflows horizontally. Review clipping and intentional scrolling regions.');
  }
  if (element?.matches(candidates)) inspect(element);
  for (const node of scope.querySelectorAll(candidates)) {
    if (findings.length >= limit) break;
    inspect(node);
  }
  const result = { selector, width, height, findings };
  if (typography) {
    result.advice = [];
    typography(scope, (node, rule, message) => {
      const target = selectorFor(node);
      if (target && result.advice.length < 20) result.advice.push({ rule, selector: target, message });
    });
  }
  if (element) {
    result.styles = styleContext(element);
    if (design) {
      // Bound the sample and expose geometry, never page copy, URLs or input values.
      const describe = node => {
        const box = node.getBoundingClientRect();
        return { tag: node.localName, display: getComputedStyle(node).display,
          width: Math.round(box.width), height: Math.round(box.height), styles: styleContext(node) };
      };
      const parts = [];
      const whole = element === document.body || element === document.documentElement;
      const partLimit = whole ? 64 : 12;
      const queue = [{ node: element, path: '', depth: 0 }];
      while (queue.length && parts.length < partLimit) {
        const { node, path, depth } = queue.shift();
        for (let i = 0; i < Math.min(node.children.length, 24) && parts.length < partLimit; i++) {
          const child = node.children[i];
          if (!(child instanceof HTMLElement) || child.matches(excluded) ||
              !/^[a-z][a-z0-9-]{0,39}$/.test(child.localName) ||
              !child.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
          const step = child.localName + ':nth-child(' + (i + 1) + ')';
          const key = path ? path + ' > ' + step : step;
          parts.push({ path: key, ...describe(child) });
          if (depth < (whole ? 7 : 2)) queue.push({ node: child, path: key, depth: depth + 1 });
        }
      }
      const neighbors = [element.previousElementSibling, element.nextElementSibling]
        .filter(node => node && !node.matches(excluded) && node.checkVisibility()).map(describe);
      result.context = { viewport: [viewport.clientWidth, innerHeight], target: describe(element),
        parent: element.parentElement && describe(element.parentElement), neighbors, parts };
    }
    result.position = { left: Math.round(bounds.left), top: Math.round(bounds.top) };
    const visibleWidth = Math.max(0, Math.min(bounds.right, viewport.clientWidth) - Math.max(0, bounds.left));
    const visibleHeight = Math.max(0, Math.min(bounds.bottom, innerHeight) - Math.max(0, bounds.top));
    result.inViewport = width && height && element.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      ? Math.round(100 * visibleWidth * visibleHeight / (bounds.width * bounds.height)) : 0;

    // Count rendered line positions without retaining text. Skip complex containers
    // where a single line count would be misleading or expensive to measure.
    if (element.matches('h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,button,label,span,a,[role=heading]') &&
        getComputedStyle(element).writingMode === 'horizontal-tb') {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      const rows = [];
      // Inline runs in a tilted headline share a baseline in local coordinates.
      // For 2D transforms the center of a fragment's bounding box is still the
      // transformed center. A common translation has no effect on row grouping.
      let local;
      for (let node = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.transform === 'none' && style.rotate === 'none' && style.scale === 'none') continue;
        let matrix = new DOMMatrix();
        if (style.rotate !== 'none') {
          if (!/^-?[\d.]+deg$/.test(style.rotate)) return result;
          matrix.rotateSelf(parseFloat(style.rotate));
        }
        if (style.scale !== 'none') {
          const [x, y = x, z] = style.scale.split(' ').map(Number);
          if (z !== undefined) return result;
          matrix.scaleSelf(x, y);
        }
        if (style.transform !== 'none') matrix.multiplySelf(new DOMMatrix(style.transform));
        if (!matrix.is2D) return result;
        local = (local || new DOMMatrix()).multiplySelf(matrix.inverse());
        if (!Number.isFinite(local.d)) return result;
      }
      const first = getComputedStyle(element, '::first-letter');
      const dropCap = first.cssFloat !== 'none' || (first.initialLetter && first.initialLetter !== 'normal');
      let initial;
      let count = 0;
      while (walker.nextNode() && ++count <= 100) {
        if (!walker.currentNode.textContent.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        for (const box of range.getClientRects()) {
          if (!box.width || !box.height) continue;
          // Chromium gives a floated or sunken ::first-letter its own fragment,
          // including any combining marks and adjacent punctuation.
          if (dropCap && !initial) initial = box;
          else {
            const y = box.top + box.height / 2;
            rows.push({ y: local ? local.b * (box.left + box.width / 2) + local.d * y : y,
              height: local ? 0 : box.height });
          }
        }
      }
      if (count <= 100 && rows.length) {
        rows.sort((a, b) => a.y - b.y);
        const centers = [];
        for (const row of rows) {
          const previous = centers.at(-1);
          if (!previous || !sameRow(previous, row.y, row.height)) centers.push(row);
          else if (previous.height < row.height) centers[centers.length - 1] = row;
        }
        result.lines = centers.length;
        const profile = local ? null : lineProfile(centers, initial);
        if (profile) result.lineProfile = profile;
      }
    }
  }
  return result;
}
