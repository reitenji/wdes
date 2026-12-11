(element = null, typography) => {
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
    for (const key of ['font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'background-color', 'padding', 'gap']) {
      const value = computed.getPropertyValue(key);
      const pattern = key.endsWith('color') ? palette : metric;
      if (value.length <= 96 && pattern.test(value)) styles[key] = value;
    }
    return styles;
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

  function inspect(node) {
    if (node.closest(excluded) ||
        !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    if (node.matches('img:not([alt]):not([role="presentation" i], [role="none" i])')) {
      add(node, 'A11Y-011', 'Image has no alt attribute. Check whether it conveys information or is decorative.');
    }
    if (!node.matches(controls)) return;
    if (!hasNameCue(node)) {
      add(node, 'A11Y-002', 'No accessible name cue found. Check the computed name in the accessibility tree.');
    }
    if (node.matches(':disabled, [aria-disabled="true" i]') || getComputedStyle(node).pointerEvents === 'none') return;
    const box = node.getBoundingClientRect();
    if (box.width < 24 || box.height < 24) {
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
      const first = getComputedStyle(element, '::first-letter');
      const dropCap = first.cssFloat !== 'none' || (first.initialLetter && first.initialLetter !== 'normal');
      let count = 0;
      while (walker.nextNode() && ++count <= 100) {
        if (!walker.currentNode.textContent.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        // A floating or sunken initial can sit between two text baselines.
        if (!rows.length && dropCap) {
          const text = walker.currentNode.textContent;
          const start = text.search(/\S/u);
          range.setStart(walker.currentNode, start + (text.codePointAt(start) > 65535 ? 2 : 1));
        }
        for (const box of range.getClientRects()) {
          if (box.width && box.height) rows.push(box.top + box.height / 2);
        }
      }
      if (count <= 100 && rows.length) {
        rows.sort((a, b) => a - b);
        result.lines = rows.filter((y, i) => !i || y - rows[i-1] > 3).length;
      }
    }
  }
  return result;
}
