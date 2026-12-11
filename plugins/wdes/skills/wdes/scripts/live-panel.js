({ scan, emit, selector }) => {
  const host = document.createElement('div');
  host.setAttribute('data-wdes-live', '');
  const shadow = host.attachShadow({ mode: 'open' });
  // The template is static. All inspected text and incoming names use textContent.
  shadow.innerHTML = `
    <style>
      :host {
        all: initial !important; position: fixed !important; inset: 0 !important;
        display: block !important; pointer-events: none !important; z-index: 2147483647 !important;
        color-scheme: dark !important; contain: strict !important;
      }
      * { box-sizing: border-box }
      [hidden] { display: none !important }
      .outline {
        position: fixed; pointer-events: none; border: 2px solid #1ae1b4; background: #1ae1b417;
        box-shadow: 0 0 0 1px #073328a6; border-radius: 3px;
      }
      section {
        --ink: #f1f4f7; --quiet: #a8b3c3; --mint: #81ebcd; --line: #303741;
        pointer-events: auto; position: absolute; right: 12px; bottom: 12px;
        width: min(334px, 100% - 24px); max-height: calc(100% - 24px); overflow: auto;
        overscroll-behavior: contain; scrollbar-width: thin; background: #161b22;
        border: 1px solid #424954; border-radius: 15px; color: var(--ink);
        box-shadow: 0 16px 52px #03071354, 0 3px 10px #03071340;
        font: 13px/1.45 system-ui, sans-serif; text-align: left; letter-spacing: 0;
      }
      section.top { top: 12px; bottom: auto }
      header, .tools, .scope, .summary, .variants { display: flex; align-items: center; gap: 7px }
      header { padding: 9px 10px 9px 15px; font-weight: 700; font-size: 14px }
      header::before { content: ''; width: 8px; height: 8px; border-radius: 50%; background: var(--mint) }
      header span { font-weight: 500; color: var(--quiet) }
      button {
        font: inherit; font-weight: 550; line-height: 1.25; color: var(--ink); background: #252c36;
        border: 1px solid #404956; padding: 8px 11px; border-radius: 8px; cursor: pointer;
        overflow-wrap: anywhere; min-height: 34px;
      }
      button:hover { background: #333e4c }
      button:focus-visible { outline: 2px solid var(--mint); outline-offset: 2px }
      button:disabled { opacity: .45; cursor: default }
      button[aria-pressed=true], #choose:enabled { color: #092b23; background: var(--mint); border-color: var(--mint) }
      #toggle { margin-left: auto; padding: 2px 9px; background: transparent; border: 0; font-size: 18px }
      #toggle:hover { background: #303742 }
      section.compact { width: max-content; max-width: calc(100% - 24px) }
      section.picking :is(.scope, .preview, .issues) { display: none }
      .tools { padding: 0 14px 13px }
      .tools button { flex: 1 }
      #pick[aria-pressed=false] { background: #1c3935; color: var(--mint); border-color: #305d51 }
      .scope { justify-content: space-between; border-top: 1px solid var(--line); padding: 12px 15px }
      code { font: 12px/1.5 ui-monospace, Consolas, monospace; overflow-wrap: anywhere; color: var(--mint) }
      .scope code { max-height: 4.5em; overflow: auto }
      small { color: var(--quiet); font-size: 12px; white-space: nowrap; font-variant-numeric: tabular-nums }
      .preview { border-top: 1px solid var(--line); padding: 12px 15px }
      .variants { flex-wrap: wrap; margin-top: 9px }
      .summary { justify-content: space-between }
      .summary strong { font-weight: 600 }
      .issues { padding: 0 15px 13px }
      [data-findings] { max-height: min(32vh, 280px); overflow: auto; scrollbar-width: thin; margin-top: 5px }
      [data-findings]:empty { margin: 0 }
      [data-findings] button {
        display: block; width: 100%; text-align: left; border: 0; border-top: 1px solid var(--line);
        border-radius: 0; background: transparent; font-weight: 400; line-height: 1.45; padding: 10px 2px;
      }
      [data-findings] button:hover { background: #222a34 }
      [data-findings] button:focus-visible { outline-offset: -2px }
      [data-findings] code { display: block; color: #f3c488; margin-bottom: 3px }
      [role=status]:not(:empty) { display: block; color: var(--quiet); padding: 0 15px 13px }
    </style>
    <div class="outline" hidden></div>
    <section aria-label="WDES Live">
      <header>WDES <span>Live</span><button id="toggle" aria-label="Collapse" aria-expanded="true">−</button></header>
      <div id="body">
        <div class="tools">
          <button id="pick" aria-pressed="false">Pick</button>
          <button id="page">Page</button>
          <button id="rescan">Rescan</button>
        </div>
        <div class="scope"><code data-selection></code><small data-size></small></div>
        <div class="preview" hidden>
          <div class="summary"><strong>Preview</strong><button id="choose" disabled>Choose</button></div>
          <div class="variants"></div>
        </div>
        <div class="issues"><div class="summary"><strong id="count"></strong></div><div data-findings></div></div>
        <div role="status"></div>
      </div>
    </section>`;
  const get = query => shadow.querySelector(query);
  const panel = get('section');
  const outline = get('.outline');
  const toggle = get('#toggle');
  const pick = get('#pick');
  const status = get('[role=status]');
  const variants = get('.variants');
  const choose = get('#choose');
  const list = get('[data-findings]');
  const selection = get('[data-selection]');
  document.documentElement.append(host);

  let selected = null;
  let selectedKey = null;
  let hovered = null;
  let picking = false;
  let proposal = null;
  let preview = null;
  let lastFindings = '';
  let timer;
  let frame;

  function unique(query) {
    if (!query) return null;
    try {
      const nodes = document.querySelectorAll(query);
      return nodes.length === 1 && nodes[0] !== host ? nodes[0] : null;
    } catch {
      return null;
    }
  }

  function report(event) {
    Promise.resolve(emit(event)).catch(() => {
      status.textContent = 'Could not reach the WDES session.';
    });
  }

  function highlight() {
    const node = picking ? hovered : selected;
    outline.hidden = !node?.isConnected || panel.classList.contains('compact');
    if (outline.hidden) return;
    const { left, top, width, height } = node.getBoundingClientRect();
    Object.assign(outline.style, {
      left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px',
    });
  }

  function setPicking(active) {
    picking = active;
    hovered = null;
    panel.classList.toggle('picking', active);
    pick.setAttribute('aria-pressed', String(active));
    status.textContent = active ? 'Select an element on the page. Esc cancels.' : '';
    highlight();
  }

  function restore() {
    if (!preview) return;
    const { node, before, after, properties } = preview;
    preview = null;
    if (node.getAttribute('style') === after) {
      if (before === null) node.removeAttribute('style');
      else node.setAttribute('style', before);
    } else {
      // Preserve concurrent application edits. Revert only declarations we still own.
      const old = document.createElement('div').style;
      const applied = document.createElement('div').style;
      old.cssText = before || '';
      applied.cssText = after || '';
      for (const prop of properties) {
        if (node.style.getPropertyValue(prop) === applied.getPropertyValue(prop) &&
            node.style.getPropertyPriority(prop) === applied.getPropertyPriority(prop)) {
          node.style.setProperty(prop, old.getPropertyValue(prop), old.getPropertyPriority(prop));
        }
      }
    }
    choose.disabled = true;
    for (const button of variants.children) {
      button.setAttribute('aria-pressed', String(button === variants.firstChild));
    }
  }

  function clearVariants() {
    restore();
    proposal = null;
    variants.replaceChildren();
    get('.preview').hidden = true;
  }

  function isCurrent() {
    return selected?.isConnected && proposal && unique(selectedKey) === selected &&
      unique(proposal.selector) === selected;
  }

  function showVariant(variant, button) {
    restore();
    if (!isCurrent()) return refresh();
    status.textContent = '';
    if (variant) {
      const before = selected.getAttribute('style');
      for (const [property, value] of Object.entries(variant.styles)) {
        selected.style.setProperty(property, value, 'important');
      }
      preview = {
        node: selected, name: variant.name, properties: Object.keys(variant.styles),
        before, after: selected.getAttribute('style'),
      };
      for (const option of variants.children) option.setAttribute('aria-pressed', String(button === option));
      choose.disabled = false;
    }
    refresh();
  }

  function update(next) {
    if (!selected?.isConnected || !selected.style || !next?.variants?.length ||
        unique(selectedKey) !== selected || unique(next.selector) !== selected) return false;
    clearVariants();
    proposal = next;
    for (const variant of [null, ...proposal.variants]) {
      const button = document.createElement('button');
      button.textContent = variant?.name ?? 'Original';
      button.setAttribute('aria-pressed', String(!variant));
      button.onclick = () => showVariant(variant, button);
      variants.append(button);
    }
    get('.preview').hidden = false;
    choose.disabled = true;
    status.textContent = '';
    return true;
  }

  function renderFindings(items) {
    const signature = JSON.stringify(items);
    if (signature === lastFindings) return;
    lastFindings = signature;
    get('#count').textContent = items.length ? 'Findings · ' + items.length : 'No findings in live checks';
    list.replaceChildren();
    for (const item of items) {
      const button = document.createElement('button');
      const rule = document.createElement('code');
      rule.textContent = item.rule;
      button.append(rule, document.createTextNode(item.message));
      button.title = item.selector;
      button.onclick = () => {
        const target = unique(item.selector);
        if (!target) return refresh();
        target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        select(target);
        pick.focus({ preventScroll: true });
      };
      list.append(button);
    }
  }

  const resize = new ResizeObserver(schedule);
  function refresh() {
    clearTimeout(timer);
    timer = undefined;
    if (!host.isConnected) document.documentElement.append(host);
    if (selected && !selected.isConnected) {
      clearVariants();
      selected = unique(selectedKey);
      selectedKey = null;
      resize.disconnect();
      if (selected) resize.observe(selected);
      status.textContent = 'Page content changed. Pick again for new previews.';
    }
    if (proposal && !isCurrent()) clearVariants();
    let result;
    try {
      result = scan(selected);
    } catch (error) {
      clearVariants();
      resize.disconnect();
      selected = null;
      result = scan(null);
      status.textContent = error.message;
    }
    selection.textContent = result.selector || 'Page';
    get('[data-size]').textContent = result.width + ' × ' + result.height + ' px';
    renderFindings(result.findings);
    highlight();
    return result;
  }

  function schedule() {
    if (timer === undefined) timer = setTimeout(refresh, 150);
  }

  function select(node) {
    setPicking(false);
    clearVariants();
    resize.disconnect();
    selected = node;
    if (selected) resize.observe(selected);
    const result = refresh();
    selectedKey = result.selector;
    panel.classList.remove('top');
    if (selected) {
      const target = selected.getBoundingClientRect();
      const dock = panel.getBoundingClientRect();
      if (target.right > dock.left && target.bottom > dock.top && target.top > dock.height + 12) {
        panel.classList.add('top');
      }
    }
    report({ event: 'selected', ...result });
  }

  choose.onclick = () => {
    if (!isCurrent() || !preview) return refresh();
    choose.disabled = true;
    report({ event: 'choice', selector: proposal.selector, name: preview.name });
    status.textContent = 'Choice sent. Original restores the page.';
  };
  pick.onclick = () => setPicking(!picking);
  get('#page').onclick = () => select(null);
  get('#rescan').onclick = () => {
    refresh();
    if (!picking) status.textContent = 'Live checks refreshed.';
  };
  toggle.onclick = () => {
    const compact = panel.classList.toggle('compact');
    get('#body').hidden = compact;
    toggle.textContent = compact ? '+' : '−';
    toggle.setAttribute('aria-label', compact ? 'Expand' : 'Collapse');
    toggle.setAttribute('aria-expanded', String(!compact));
    setPicking(false);
    restore();
    refresh();
  };

  for (const name of ['click', 'pointerdown', 'mousedown', 'pointerup', 'mouseup']) {
    shadow.addEventListener(name, event => event.stopPropagation());
    window.addEventListener(name, event => {
      if (!picking || event.composedPath().includes(host)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const node = event.target;
      if (!(node instanceof Element)) return;
      if (name === 'click') select(node);
      // Disabled controls receive pointer events but may never dispatch a click.
      if (name === 'pointerup' && event.button === 0 && node.closest(':disabled')) {
        setTimeout(() => { if (picking && node.isConnected) select(node); }, 0);
      }
    }, true);
  }
  window.addEventListener('pointermove', event => {
    if (!picking) return;
    hovered = event.composedPath().includes(host) ? null : event.target;
    highlight();
  }, true);
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || (!picking && !preview)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (picking) setPicking(false);
    else {
      restore();
      status.textContent = '';
      refresh();
    }
  }, true);
  window.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(highlight);
  }, true);
  window.addEventListener('resize', schedule);
  new MutationObserver(records => {
    if (records.some(record => record.target !== host)) schedule();
  }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });

  select(unique(selector));
  if (selector && !selected) status.textContent = 'Select a unique element to inspect.';
  return { update, refresh };
}
