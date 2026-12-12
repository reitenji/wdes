(scope, add) => {
  const ignore = '[data-wdes-live], [hidden], [inert], [aria-hidden="true" i], [role="img"], ' +
    'script, style, template, noscript, svg, canvas, textarea, select, pre, code, sub, sup';
  const visible = node => !node.closest(ignore) &&
    node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const range = document.createRange();

  // Only inspect ordinary prose. Explicit breaks, multiple columns or hidden
  // runs make the last line ambiguous. Keep inline formatting inside a word.
  function checkEnding(p) {
    const style = getComputedStyle(p);
    if (p.isContentEditable || p.closest('button, label, [role="button" i], [role="heading" i]') ||
        style.writingMode !== 'horizontal-tb' || style.whiteSpace !== 'normal' ||
        style.columnWidth !== 'auto' || !['auto', '1'].includes(style.columnCount) ||
        style.display !== 'block' || style.webkitLineClamp !== 'none' || style.transform !== 'none' ||
        style.textOverflow === 'ellipsis' || p.getClientRects().length !== 1 ||
        (style.overflowY !== 'visible' && p.scrollHeight > p.clientHeight)) return;
    const initial = getComputedStyle(p, '::first-letter');
    if (initial.cssFloat !== 'none' || (initial.initialLetter && initial.initialLetter !== 'normal')) return;
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const runs = [];
    let text = '';
    let budget = 80;
    while (walker.nextNode()) {
      if (--budget < 0) return;
      const node = walker.currentNode;
      if (node.nodeType === Node.ELEMENT_NODE) {
        const child = getComputedStyle(node);
        if (!node.matches('a,b,cite,em,i,mark,s,small,span,strong,u') || !visible(node) ||
            child.display !== 'inline' || child.position !== 'static' ||
            child.whiteSpace !== 'normal' || child.verticalAlign !== 'baseline') return;
      } else {
        if (text.length + node.length > 2400) return;
        runs.push({ node, start: text.length });
        text += node.data;
      }
    }
    const words = text.match(/\S+/gu);
    if (!words || words.length < 4 || !/[\p{L}\p{N}]/u.test(words.at(-1))) return;

    // Measure two ranges, not every word. The entire last word must occupy a
    // short row below all prior text, even when it spans multiple text nodes.
    const end = text.trimEnd().length;
    const start = end - words.at(-1).length;
    const first = runs.findLast(run => run.start <= start);
    const last = runs.findLast(run => run.start < end);
    range.setStart(first.node, start - first.start);
    range.setEnd(last.node, end - last.start);
    const tail = range.getBoundingClientRect();
    const width = p.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    if (!tail.width || !tail.height || tail.width > width * 0.45) return;
    for (const rect of range.getClientRects()) {
      if (rect.width && rect.height && rect.height < tail.height * 0.8) return;
    }
    range.setStart(p, 0);
    range.setEnd(first.node, start - first.start);
    const rects = range.getClientRects();
    if (rects.length > 120) return;
    let top = Infinity;
    let bottom = -Infinity;
    let left = Infinity;
    let right = -Infinity;
    for (const rect of rects) {
      if (!rect.width || !rect.height) continue;
      const y = rect.top + rect.height / 2;
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      left = Math.min(left, rect.left);
      right = Math.max(right, rect.right);
    }
    if (!Number.isFinite(bottom) || bottom >= tail.top) return;
    // For two-line copy demand a nearly full first row and a much shorter
    // second row. Retain the longer prose thresholds for three or more rows.
    const twoLines = bottom - top < tail.height * 0.2 &&
      right - left >= width * 0.75 && right - left <= width + 1 && tail.width <= width * 0.3;
    const longer = bottom - top > tail.height * 0.6 && words.length >= 9 && text.trim().length >= 56;
    if (twoLines || longer) {
      add(p, 'UI-006', 'One word sits alone on the final line. Review the wrap or try text-wrap: pretty.');
    }
  }

  const root = scope === document ? document.body : scope;
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const checked = new Set();
  const paragraphs = new Set();
  let budget = 3600;
  while (budget-- && checked.size < 360 && walker.nextNode()) {
    const text = walker.currentNode;
    if (text.nodeType !== Node.TEXT_NODE) continue;
    const node = text.parentElement;
    if (!node || checked.has(node) || !/[\p{L}\p{N}]/u.test(text.substringData(0, 512)) || !visible(node)) continue;
    checked.add(node);
    const size = parseFloat(getComputedStyle(node).fontSize);
    if (size > 0 && size < 12) {
      range.setStart(text, 0);
      range.setEnd(text, Math.min(512, text.length));
      const box = range.getBoundingClientRect();
      const parent = node.getBoundingClientRect();
      if (box.width > 1 && box.height > 1 && parent.width > 1 && parent.height > 1) {
        add(node, 'UI-006', 'Small text (' + size + 'px). Review readability at this size.');
      }
    }
    const p = node.closest('p');
    if (p && root.contains(p) && paragraphs.size < 60 && !paragraphs.has(p)) {
      paragraphs.add(p);
      checkEnding(p);
    }
  }
}
