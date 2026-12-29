({ session, scan, emit, selector, options, focus = 'typeset', editing, preferences = {} }) => {
  const host = document.createElement('div');
  host.setAttribute('data-wdes-live', '');
  const shadow = host.attachShadow({ mode: 'open' });
  // The template is static. Inspected content never becomes HTML.
  shadow.innerHTML = `
    <style>
      :host {
        all: initial !important; position: fixed !important; inset: 0 !important;
        display: block !important; pointer-events: none !important; z-index: 2147483647 !important;
        color-scheme: dark !important; contain: strict !important;
      }
      * { box-sizing:border-box }
      [hidden] { display:none !important }
      .outline { position:fixed; pointer-events:none; border:2px solid #516bff; border-radius:3px;
        box-shadow:0 0 0 1px #fff9; background:#526dff08 }
      section {
        --ink:#f7f7fa; --quiet:#b3b5c0; --blue:#b0c5ff; --line:#ffffff1c;
        pointer-events:auto; position:absolute; right:16px; bottom:16px;
        width:min(354px, 100% - 32px); max-height:calc(100% - 32px); overflow:auto;
        overscroll-behavior:contain; scrollbar-width:thin; background:#191a1f;
        border:1px solid #ffffff24; border-radius:19px; color:var(--ink);
        box-shadow:0 18px 46px -10px #15162260,0 4px 14px #161a2421,0 0 0 1px #08090d55;
        font:13px/1.42 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;
        text-align:left; letter-spacing:0;
      }
      section.top { top:16px; bottom:auto }
      button { appearance:none; display:inline-flex; align-items:center; justify-content:center;
        border:1px solid transparent; padding:0 8px; border-radius:8px; min-height:32px;
        background:transparent; color:inherit; font:inherit; font-weight:550; cursor:pointer; gap:6px }
      button:hover { background:#ffffff12 }
      button:focus-visible { outline:2px solid #bed0ff; outline-offset:2px }
      button:disabled { opacity:.5; cursor:default }
      fieldset { border:0; min-width:0; padding:0; margin:0 }
      fieldset:disabled #brief { background:#202127; color:var(--quiet); cursor:wait; border-color:var(--line) }
      fieldset:disabled button,fieldset:disabled summary { cursor:wait }
      fieldset:disabled #pending { border-left:3px solid var(--blue) }
      .working #assistant { opacity:1; cursor:wait; display:inline-flex }
      .working #assistant:before { width:10px; height:10px; border:2px solid currentColor;
        border-right-color:transparent; background:none }
      @media (prefers-reduced-motion:no-preference) {
        .working #assistant:before { animation:wait 1s linear infinite }
        @keyframes wait { to { transform:rotate(1turn) } }
      }
      svg { display:block; width:16px; height:16px; fill:none; stroke:currentColor; stroke-linecap:round;
        stroke-linejoin:round; stroke-width:1.7; flex-shrink:0 }
      header,.scope,.action,.tabs,.summary { display:flex; align-items:center; gap:7px }
      header { padding:10px 10px 10px 15px; font-weight:730; letter-spacing:-.025em; font-size:14px }
      header .mark { width:23px; height:21px; color:var(--blue); stroke-width:3.1 }
      header span { display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:500;
        letter-spacing:0; color:#c4c6ce; margin-right:auto; padding-right:6px }
      header span:before { content:""; border-radius:50%; background:#70deb0; width:6px; height:6px }
      header button { width:31px; height:32px; color:#cbd0db; padding:0; flex-shrink:0 }
      #assistant { width:auto; padding:0 7px; margin-right:auto; font-size:12px; color:var(--blue); background:#29324a }
      #assistant:before { content:""; width:6px; height:6px; border-radius:50%; background:currentColor }
      #assistant[data-state=online] { background:#203931; color:#94ebbf }
      #assistant[data-state=busy] { background:#413421; color:#ffda97 }
      #connect { border-top:1px solid var(--line); padding:12px 15px; color:var(--quiet) }
      #connect div + div { display:flex; gap:6px; margin-top:8px }
      #connect-prompt,#implementation { flex:1; min-width:0; border:1px solid #494b55; border-radius:7px; padding:6px;
        color:var(--ink); background:#101115; font:12px/1.4 ui-monospace,monospace; resize:none }
      #implementation { width:100%; margin-top:6px }
      #copy { background:#34363f }
      #pick { color:var(--blue); background:#93acff1a }
      #pick:hover,#pick[aria-pressed=true] { color:#121934; background:var(--blue) }
      #toggle { font-size:18px; line-height:1; font-weight:400 }
      .compact { width:max-content; max-width:calc(100% - 32px) }
      .compact header button:not(#toggle),.picking #body > :not([role=status]) { display:none }
      .scope { border-top:1px solid var(--line); padding:13px 16px 12px; font-weight:600 }
      [data-selection] { overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
      small { font:12px/1.35 ui-monospace,Consolas,monospace; color:var(--quiet); white-space:nowrap; margin-left:auto }
      .preview { padding:0 14px 13px }
      #parent,#whole { min-height:28px; color:var(--blue); font-size:12px; padding:0 4px }
      #pending { padding:8px 10px; background:#242e43; color:var(--ink); border-radius:8px;
        margin-bottom:8px; overflow-wrap:anywhere; max-height:6em; overflow:auto }
      .request { display:flex; align-items:center; gap:6px; margin:6px 0 11px }
      #brief { width:100%; display:block; resize:vertical; background:#101115; color:var(--ink); font:inherit;
        padding:9px; border-radius:9px; border:1px solid #494b55; min-height:54px }
      #critique { border-color:#494b55; min-height:38px }
      #generate { flex:1 }
      #tools { margin-right:auto; color:var(--quiet); font-size:12px; padding:0 4px }
      #conversation { overflow-wrap:anywhere; white-space:pre-wrap; line-height:1.5 }
      #conversation p { margin:0 0 10px }
      #conversation .question { color:var(--quiet); font-size:12px }
      #conversation details { color:var(--quiet); font-size:12px; margin-bottom:8px }
      #conversation summary { cursor:pointer; padding:5px 0; color:var(--blue) }
      #conversation strong { color:var(--blue); display:block; margin-bottom:3px; font-size:12px }
      .preview.guided .tabs,.preview.guided .variants:not(.custom),
      .preview.guided .action:has(#original:disabled):has(#previous[hidden]):has(#resume[hidden]) { display:none }
      .variants:has(button:only-child) { grid-template-columns:1fr }
      .variants.custom button { justify-content:center; min-height:42px; padding:9px 6px }
      #brief::placeholder { color:var(--quiet) }
      #brief:focus-visible { outline:2px solid var(--blue); outline-offset:1px }
      #generate { background:#30416a; color:#e6edff; min-height:40px; padding:0 11px }
      #generate:hover { background:#425487 }
      .tabs { flex-wrap:wrap }
      .tabs button { min-width:42px }
      .tabs:has([data-focus=custom]:not([hidden])) button { flex-basis:29% }
      .tabs { background:#0f1014; border-radius:10px; padding:3px; gap:2px }
      .tabs button { flex:1; border-radius:7px; color:var(--quiet); font-size:12px; min-height:30px; padding:0 4px }
      .tabs [aria-pressed=true] { background:#34363f; color:white; box-shadow:0 1px 4px #0005 }
      .variants { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:7px; margin:11px 0 12px }
      .variants.two { grid-template-columns:repeat(2,minmax(0,1fr)) }
      .variants button { display:flex; flex-direction:column; justify-content:flex-start; gap:3px;
        background:#25262e; font-size:12px; padding:6px 4px 9px; border-radius:11px;
        border:1px solid #ffffff14; overflow-wrap:anywhere; line-height:1.25 }
      .variants button:hover { border-color:#9eaccc }
      .variants [aria-pressed=true] { border-color:var(--blue); color:#dfe7ff; background:#2c3450 }
      .sample { height:45px; display:flex; align-items:center; justify-content:center; font-size:27px }
      .sample i { display:block; width:31px; height:31px; border-radius:50%; border:1px solid #ffffff4f }
      .sample i+i { margin-left:-12px }
      .sample em { background:currentColor; border-radius:2px; width:10px; opacity:.85 }
      .sample.breaks { flex-direction:column; align-items:flex-start; gap:4px; width:50px }
      .sample.breaks em { height:4px }
      .action button { flex:1; min-height:36px; border-radius:9px }
      #original { border-color:#ffffff2b; color:#dcdee8 }
      #choose,#handoff { background:var(--blue); color:#141a2b; font-weight:650 }
      :is(#choose,#handoff):enabled:hover { background:#c2d2ff }
      .issues { padding:0 15px; border-top:1px solid var(--line) }
      .summary { padding:11px 0; font-size:12px; color:var(--quiet) }
      #count { font-weight:500; display:flex; align-items:center; gap:7px }
      #count:before { content:""; width:7px; height:7px; border-radius:50%; background:#70deb0 }
      #count.flag:before { background:#f5ba6c }
      #metrics { color:#cacdd9; font-variant-numeric:tabular-nums; margin-left:auto }
      #profile { color:var(--quiet); font-size:12px; font-variant-numeric:tabular-nums; padding-bottom:10px }
      #profile summary { color:var(--blue); cursor:pointer; line-height:24px }
      #profile summary:focus-visible { outline:2px solid var(--blue); outline-offset:2px }
      #profile ol { margin:5px 0 0; padding:0 4px 0 0; list-style:none; max-height:130px; overflow:auto }
      #profile li { display:grid; grid-template-columns:1.7em 1fr auto; align-items:center; gap:7px; line-height:22px }
      #profile i { display:block; height:5px; border-radius:1px; background:var(--blue) }
      [data-findings] { max-height:min(26vh,224px); overflow:auto; scrollbar-width:thin }
      [data-findings] button { display:block; width:100%; text-align:left; font-weight:400;
        border-radius:0; border-top:1px solid var(--line); padding:10px 2px }
      [data-findings] button:focus-visible { outline-offset:-2px }
      code { display:block; color:#f0bd79; margin-bottom:3px }
      [role=status]:not(:empty) { display:block; padding:0 15px 13px; color:var(--quiet) }
      #start { background:var(--blue); color:#161926; margin:0 14px 14px; width:calc(100% - 28px); min-height:38px }
      @media (max-height:680px) {
        section { max-height:52vh }
      }
      @media (max-width:400px) {
        header { gap:3px; padding-left:10px }
        header:has(#assistant:not([hidden])) .mark { display:none }
      }
      @media (max-width:360px) {
        section { right:6px; bottom:6px; width:calc(100% - 12px) }
        .preview { padding:0 10px 10px }
        .tabs button { font-size:11px; padding:0 2px }
        #metrics { font-size:11px }
      }
      @media (prefers-reduced-motion:no-preference) {
        button { transition:background-color .14s,border-color .14s }
      }
      .bar { width:min(570px, 100% - 20px); right:auto; left:50%; transform:translateX(-50%);
        border-radius:15px; max-height:calc(100% - 24px); bottom:18px; background:#17191f }
      .bar header { padding:6px 9px; gap:5px }
      .bar header [data-selection] { color:#e3eaff; margin-right:auto; max-width:110px; font-weight:600 }
      .bar header [data-selection]:before { display:none }
      .bar #assistant { margin:0 }
      .bar header :is(#tools,#parent,#whole) { width:auto; margin:0; padding:0 5px; min-height:32px }
      .bar .scope,.bar #start,.bar #critique,.bar.guidance .issues,.bar.guidance #rescan,.bar.guidance #page,
      .bar.compact [data-selection],.bar.guidance .variants,.bar.guidance #profile { display:none }
      .bar.compact { width:max-content; left:auto!important; right:12px; bottom:12px;
        top:auto!important; transform:none!important }
      .bar .preview { padding:0 8px 7px }
      .bar .request { background:#0c0e13; padding:4px; border:1px solid #373943; border-radius:10px;
        margin:0; display:flex; gap:3px; align-items:center }
      .bar .request:focus-within { border-color:#9eb9ff }
      .bar #brief { font-size:14px; flex:1; min-width:0; min-height:36px; height:36px; max-height:86px;
        border:0; padding:8px; resize:none; background:transparent; outline:none }
      .bar select { font:inherit; font-weight:550; color:#e1e4ee; background:#252933;
        border:0; border-radius:6px; min-height:34px; cursor:pointer; padding:0 3px }
      .bar select:disabled { opacity:.55; cursor:wait }
      .bar #generate { background:#b4caff; color:#101526; font-size:21px; flex:none;
        width:40px; min-height:36px; border-radius:7px }
      .bar .request #brief::placeholder { text-overflow:ellipsis; white-space:nowrap }
      .bar #conversation { font-size:13px; max-height:9em; overflow:auto; padding:0 7px }
      .bar #conversation strong { display:none }
      .bar .action { gap:4px; margin-top:7px; flex-wrap:wrap }
      .bar [role=status]:not(:empty) { padding:0 12px 7px }
      .bar .action button { min-height:34px; padding:4px 7px; flex:auto }
      .bar .action #back,.bar .action #forward { font-size:17px; flex:0 0 34px }
      .bar #name { padding:0 5px; font-size:12px; text-align:center; overflow-wrap:anywhere; flex:1 1 100px }
      .bar .tabs { margin:8px 0 }
      .bar.guidance .variants.custom { display:none }
      .bar.working .request { opacity:.65 }
      .bar.working #pending { margin-bottom:4px }
      dialog { border:0; padding:10px 16px 14px; width:100%; height:100%; max-width:none;
        max-height:none; color:#e2e6f4; background:#0e1015; pointer-events:auto;
        font:13px/1.35 system-ui,sans-serif; overscroll-behavior:contain }
      dialog::backdrop { background:transparent }
      dialog[open] { display:flex; flex-direction:column; gap:10px; align-items:center }
      dialog nav { display:flex; align-items:center; gap:4px; width:100% }
      dialog nav b { font-weight:600; margin-right:auto }
      dialog nav button[aria-pressed=true] { background:#303644 }
      dialog .stage { display:flex; justify-content:center; flex:1; width:100%; min-height:0 }
      dialog iframe { border:0; background:white; color-scheme:light; border-radius:8px; width:100%; height:100% }
      dialog.phone iframe { width:min(100%,390px) }
      dialog section,dialog section.bar { position:static; max-height:46%; transform:none; flex:none }
      dialog :is(#pick,#parent,#whole,#page,#rescan,#undo,.issues) { display:none }
      dialog .bar header [data-selection] { max-width:180px }
      dialog .bar #conversation { max-height:min(9em,18vh) }
      dialog .bar #conversation p { margin-bottom:6px }
      @media(max-width:610px), (max-height:600px) {
        .bar .preview:has(#handoff:not([hidden])) #conversation { display:none }
        dialog section.bar:has(#handoff:not([hidden])) { max-height:60% }
      }
      @media(max-width:610px) {
        dialog { padding:5px 6px 8px; gap:6px }
        dialog section.bar { width:100% }
        .bar { bottom:8px; max-height:58vh; width:calc(100% - 12px) }
        .bar header { flex-wrap:wrap; gap:4px; padding:5px 7px }
        .bar .mark,.bar header [data-selection] { display:none }
        .bar header #assistant { margin-right:auto }
        .bar .request { flex-wrap:wrap }
        .bar #brief { flex:1 1 100%; font-size:16px }
        .bar #direction { flex:1 }
        .bar #generate { width:54px }
        .bar .action #name { flex-basis:calc(100% - 84px) }
        .bar .action button { min-height:38px }
      }
    </style>
    <div class="outline" hidden></div>
    <dialog aria-label="Concept preview">
      <nav aria-label="Preview width"><b>Concept · Layout only</b>
        <button id="fit" aria-pressed="true">Fit</button><button id="phone" aria-pressed="false">Phone</button>
      </nav>
      <div class="stage"></div>
    </dialog>
    <section aria-label="WDES Live">
      <header>
        <svg class="mark" viewBox="0 0 26 22" aria-hidden="true"><path d="M2 4l5 14L13 4l5 14 6-14"/></svg>
        WDES <span id="live">Live</span>
        <button id="assistant" aria-expanded="false" aria-controls="connect" hidden>Connect AI</button>
        <button id="pick" title="Pick an element" aria-label="Pick" aria-pressed="false"><svg viewBox="0 0 20 20"><path d="M8 3H4a1 1 0 0 0-1 1v4m10-5h3a1 1 0 0 1 1 1v4M3 12v4a1 1 0 0 0 1 1h4M9 9l9 3.5-4 1.5-1.5 4Z"/></svg></button>
        <button id="page" title="Inspect the whole page" aria-label="Page"><svg viewBox="0 0 20 20"><rect x="2" y="3" width="16" height="14" rx="2"/><path d="M2 7h16M6 7v10"/></svg></button>
        <button id="rescan" title="Rescan" aria-label="Rescan"><svg viewBox="0 0 20 20"><path d="M17 8a7 7 0 1 0-1 6m1-11v5h-5"/></svg></button>
        <button id="toggle" aria-label="Collapse" aria-expanded="true">−</button>
      </header>
      <div id="body">
        <fieldset id="controls">
        <div id="connect" hidden>
          <div id="connection-note" aria-live="polite"></div>
          <div><textarea id="connect-prompt" aria-label="Assistant connection prompt" readonly rows="2"></textarea>
            <button id="copy">Copy</button></div>
        </div>
        <div class="scope"><span data-selection></span><button id="parent" title="Select the containing element" hidden>Parent</button><button id="whole" hidden>Whole page</button><small data-size></small></div>
        <button id="start">Pick an element to compare styles</button>
        <div class="preview" hidden>
          <div id="conversation" aria-live="polite"></div>
          <div id="pending" aria-live="polite" hidden></div>
          <textarea id="brief" rows="2" maxlength="640" autocomplete="off" aria-label="Message for your design assistant" placeholder="What would you like to change?"></textarea>
          <div class="request">
            <select id="direction" aria-label="Design direction" hidden>
              <option value="auto">Freeform</option><option value="critique">Critique</option>
              <option value="concept">Concept</option><option value="layout">Layout</option>
              <option value="simplify">Simplify</option>
              <option value="bolder">Bolder</option><option value="quieter">Quieter</option>
              <option value="type">Typography</option><option value="color">Color</option>
            </select>
            <select id="amount" aria-label="Number of designs" hidden>
              <option value="1">×1</option><option value="2">×2</option><option value="3" selected>×3</option>
            </select>
            <button id="tools" hidden aria-pressed="false">Tools</button>
            <button id="critique" hidden>Critique</button>
            <button id="generate">Generate</button>
          </div>
          <div class="tabs" role="group" aria-label="Preview focus">
            <button data-focus="design">Design</button>
            <button data-focus="typeset">Type</button>
            <button data-focus="wrap">Wrap</button>
            <button data-focus="layout">Layout</button>
            <button data-focus="colorize">Color</button>
            <button data-focus="custom" hidden>Custom</button>
          </div>
          <div class="variants"></div>
          <div class="action">
            <button id="resume" hidden>Show design</button>
            <button id="back" hidden aria-label="Previous design">←</button>
            <span id="name" hidden></span>
            <button id="forward" hidden aria-label="Next design">→</button>
            <button id="previous" hidden>Previous</button>
            <button id="original"><svg viewBox="0 0 20 20"><path d="M6 3L2 7l4 4M2 7h9a5 5 0 0 1 0 10H8"/></svg>Original</button>
            <button id="choose" disabled><svg viewBox="0 0 20 20"><path d="M3 10l4 4L17 4"/></svg>Choose</button>
            <button id="handoff" hidden>Copy request</button>
          </div>
          <textarea id="implementation" aria-label="Implementation request" readonly hidden rows="3"></textarea>
        </div>
        <div class="issues"><div class="summary"><strong id="count"></strong><span id="metrics"></span></div>
          <details id="profile" hidden><summary>Line widths</summary><ol></ol></details>
          <div data-findings></div>
        </div>
        <button id="undo" hidden>Undo last source edit</button>
        </fieldset>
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
  const handoff = get('#handoff');
  const implementation = get('#implementation');
  if (editing) {
    choose.lastChild.textContent = 'Review';
    get('#undo').hidden = false;
    get('#undo').onclick = () => report({ event: 'undo' });
  }
  const list = get('[data-findings]');
  const selection = get('[data-selection]');
  const original = get('#original');
  const resume = get('#resume');
  const tabs = get('.tabs');
  const custom = get('[data-focus="custom"]');
  const start = get('#start');
  const brief = get('#brief');
  const assistant = get('#assistant');
  const connect = get('#connect');
  const prompt = get('#connect-prompt');
  const conversation = get('#conversation');
  const pending = get('#pending');
  const previous = get('#previous');
  const tools = get('#tools');
  const generateButton = get('#generate');
  const direction = get('#direction');
  const amount = get('#amount');
  const bar = !!session && focus === 'design';
  const history = [];
  const controls = get('#controls');
  const dialog = get('dialog');
  const stage = get('.stage');
  const fit = get('#fit');
  const phone = get('#phone');
  function sizeConcept(narrow) {
    dialog.classList.toggle('phone', narrow);
    fit.setAttribute('aria-pressed', String(!narrow));
    phone.setAttribute('aria-pressed', String(narrow));
  }
  fit.onclick = () => sizeConcept(false);
  phone.onclick = () => sizeConcept(true);
  dialog.oncancel = event => {
    event.preventDefault();
    if (!controls.disabled) showVariant(null);
  };
  let activeFrame = null;
  function showConcept(variant) {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', '');
    frame.referrerPolicy = 'no-referrer';
    frame.title = variant.name;
    frame.srcdoc = variant.srcdoc;
    activeFrame = frame;
    stage.replaceChildren(frame);
    dialog.append(panel);
    dialog.showModal();
    choose.lastChild.textContent = 'Choose';
  }
  function lockControls(locked) {
    panel.classList.toggle('working', locked);
    controls.disabled = locked;
    for (const details of controls.querySelectorAll('details')) details.inert = locked;
    controls.setAttribute('aria-busy', String(locked));
    tools.disabled = locked;
    fit.disabled = phone.disabled = stage.inert = locked;
    for (const button of [assistant, pick, get('#page'), get('#rescan')]) button.disabled = locked;
    if (locked && picking) setPicking(false);
  }
  let preview = null;
  let prior = null;
  let request = null;
  function guided(enabled) {
    panel.classList.toggle('guidance', enabled);
    get('.preview').classList.toggle('guided', enabled);
    tools.setAttribute('aria-pressed', String(!enabled));
    tools.textContent = enabled ? 'Tools' : 'Hide tools';
  }
  tools.onclick = () => guided(!get('.preview').classList.contains('guided'));
  function renderThread() {
    conversation.replaceChildren();
    const earlier = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Earlier feedback';
    earlier.append(summary);
    if (history.length > 1) conversation.append(earlier);
    for (const turn of history) {
      const target = turn === history.at(-1) ? conversation : earlier;
      if (turn.brief) {
        const question = document.createElement('p');
        question.className = 'question';
        question.textContent = turn.brief;
        target.append(question);
      }
      if (!turn.message) continue;
      const label = document.createElement('strong');
      label.textContent = turn.intent === 'critique' ? 'Feedback' : 'Design notes';
      const answer = document.createElement('p');
      answer.textContent = turn.message;
      target.append(label, answer);
    }
  }
  function connection(label) {
    const state = label === 'Connect AI' ? 'offline' : label === 'Working' ? 'busy' : 'online';
    assistant.textContent = label;
    assistant.dataset.state = state;
    lockControls(state === 'busy' && !!request);
    assistant.title = state === 'offline' ? 'Connect your current AI assistant' :
      state === 'busy' ? 'Request delivered. Waiting for a design.' : label + ' is listening';
    if (request && state === 'busy') {
      status.textContent = request.intent === 'critique' ? 'Reviewing your selection…' : 'Preparing your design…';
    } else if (request && state === 'offline') {
      status.textContent = 'Connect AI to resume this request.';
    }
    get('#connection-note').textContent = state === 'offline'
      ? 'Paste this into your current AI chat with WDES in this project. No API key needed.'
      : assistant.title + '. Use this prompt to resume if interrupted.';
    brief.placeholder = preview ? 'What should stay? What should change?' : 'What would you like to change?';
  }
  if (session) {
    get('#critique').hidden = false;
    tools.hidden = false;
    get('#live').hidden = true;
    assistant.hidden = false;
    prompt.value = '$wdes live connect ' + session;
    connection('Connect AI');
    assistant.onclick = () => {
      connect.hidden = !connect.hidden;
      assistant.setAttribute('aria-expanded', String(!connect.hidden));
      get('#copy').textContent = 'Copy';
    };
    get('#copy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(prompt.value);
        get('#copy').textContent = 'Copied';
      } catch {
        prompt.focus();
        prompt.select();
        get('#connection-note').textContent = 'Copy the selected prompt and paste it into your AI chat.';
      }
    };
  }
  const parent = get('#parent');
  const whole = get('#whole');
  const autoDesign = focus === 'design';
  if (bar) {
    panel.classList.add('bar');
    get('.mark').nextSibling.textContent = '';
    pick.after(selection, parent, whole);
    toggle.before(tools);
    direction.before(brief);
    direction.hidden = amount.hidden = false;
    direction.onchange = () => {
      amount.hidden = direction.value === 'critique';
      generateButton.setAttribute('aria-label', amount.hidden ? 'Critique' : 'Generate');
    };
    generateButton.textContent = '→';
    generateButton.setAttribute('aria-label', 'Generate');
    brief.oninput = () => {
      brief.style.height = '36px';
      brief.style.height = Math.min(86, brief.scrollHeight) + 'px';
    };
  }
  let supplied = null;
  let mode = focus;
  let initialSize = 0;
  const roles = {
    h1: 'Heading 1', h2: 'Heading 2', h3: 'Heading 3', h4: 'Heading 4',
    p: 'Paragraph', button: 'Button', a: 'Link', img: 'Image', input: 'Input',
    nav: 'Navigation', div: 'Container', header: 'Header', span: 'Text', main: 'Main content',
    body: 'Whole page', li: 'List item',
  };
  document.documentElement.append(host);

  let selected = null;
  let selectedKey = null;
  let hovered = null;
  let picking = false;
  let proposal = null;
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
    if (dialog.open) { outline.hidden = true; return; }
    if (bar) placeBar();
    const node = picking ? hovered : selected;
    outline.hidden = !node?.isConnected || panel.classList.contains('compact');
    if (outline.hidden) return;
    const { left, top, width, height } = node.getBoundingClientRect();
    Object.assign(outline.style, {
      left: left + 'px', top: top + 'px', width: width + 'px', height: height + 'px',
    });
  }

  function placeBar() {
    const box = selected?.getBoundingClientRect();
    const height = panel.offsetHeight;
    const near = selected && selected !== document.body && !picking && innerWidth > 610 &&
      box.top < innerHeight && box.bottom > 0 && (box.bottom + height + 24 < innerHeight || box.top > height + 24);
    const half = panel.offsetWidth / 2 + 12;
    panel.style.left = near ? Math.max(half, Math.min(innerWidth - half, box.left + box.width / 2)) + 'px' : '';
    panel.style.top = near ? (box.bottom + height + 24 < innerHeight ? box.bottom + 10 : box.top - height - 10) + 'px' : '';
    panel.style.bottom = near ? 'auto' : '';
  }

  function setPicking(active) {
    picking = active;
    hovered = null;
    panel.classList.toggle('picking', active);
    pick.setAttribute('aria-pressed', String(active));
    status.textContent = active ? 'Select an element on the page. Esc cancels.' : '';
    highlight();
  }

  function restoreNode({ node, before, after, properties }) {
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
  }

  function clearHandoff() {
    handoff.hidden = implementation.hidden = true;
    implementation.value = '';
    choose.hidden = false;
  }

  function restore() {
    clearHandoff();
    resume.hidden = true;
    original.hidden = false;
    if (!preview) return;
    if (dialog.open) {
      dialog.close();
      activeFrame = null;
      stage.replaceChildren();
      shadow.append(panel);
      choose.lastChild.textContent = editing ? 'Review' : 'Choose';
    }
    for (const change of preview.changes) restoreNode(change);
    preview = null;
    if (!bar) generateButton.textContent = 'Generate';
    get('#name').hidden = get('#back').hidden = get('#forward').hidden = true;
    brief.placeholder = 'What would you like to change?';
    original.disabled = true;
    choose.disabled = true;
    for (const button of variants.children) button.setAttribute('aria-pressed', 'false');
  }

  function clearVariants() {
    restore();
    sizeConcept(false);
    proposal = null;
    supplied = null;
    request = null;
    prior = null;
    previous.hidden = true;
    history.length = 0;
    lockControls(false);
    conversation.replaceChildren();
    pending.hidden = true;
    guided(!!session && autoDesign);
    brief.value = '';
    direction.value = 'auto';
    if (bar) {
      direction.onchange();
      brief.oninput();
    }
    custom.hidden = true;
    variants.replaceChildren();
    get('.preview').hidden = true;
  }

  function bindParts(parts) {
    const elements = new Map();
    for (const { path } of parts) elements.set(path, selected.querySelector(':scope > ' + path));
    return elements;
  }

  function sameParts(elements) {
    for (const [path, node] of elements) {
      if (!node || selected.querySelector(':scope > ' + path) !== node) return false;
    }
    return true;
  }

  function isCurrent() {
    return selected?.isConnected && proposal && unique(selectedKey) === selected &&
      unique(proposal.selector) === selected && sameParts(proposal.elements);
  }

  // A bottom dock can hide the very lines a user is comparing on a phone.
  // Only adjust the page in response to a preview or opening the profile.
  function revealPreview() {
    if (dialog.open || !selected?.isConnected || panel.classList.contains('compact')) return;
    const target = selected.getBoundingClientRect();
    const dock = panel.getBoundingClientRect();
    if (target.right <= dock.left || target.left >= dock.right ||
        target.bottom <= dock.top || target.top >= dock.bottom) return;
    const top = panel.classList.contains('top');
    const delta = top ? target.top - dock.bottom - 12 :
      Math.min(target.top - 12, target.bottom - dock.top + 12);
    if (top || delta > 0) window.scrollBy({ top: delta, behavior: 'instant' });
  }

  get('#profile').ontoggle = event => {
    if (event.target.open) revealPreview();
  };

  function showVariant(variant, button) {
    const last = preview?.name;
    restore();
    if (!isCurrent()) return refresh();
    status.textContent = '';
    if (variant) {
      if (variant.concept) showConcept(variant);
      const changes = variant.concept ? [] : [variant, ...(variant.parts || [])].map(({ path, styles }) => {
        const node = path ? proposal.elements.get(path) : selected;
        const before = node.getAttribute('style');
        for (const [property, value] of Object.entries(styles)) node.style.setProperty(property, value, 'important');
        return { node, before, after: node.getAttribute('style'), properties: Object.keys(styles) };
      });
      preview = { name: variant.name, changes };
      original.disabled = false;
      if (session) {
        if (!bar) generateButton.textContent = 'Refine';
        brief.placeholder = 'What should stay? What should change?';
      }
      for (const option of variants.children) option.setAttribute('aria-pressed', String(button === option));
      if (bar && mode !== 'custom' && !panel.classList.contains('guidance')) {
        const box = selected.getBoundingClientRect();
        if (Math.max(box.top, innerHeight - box.bottom) <= panel.offsetHeight + 24) {
          guided(true);
          original.focus({ preventScroll: true });
        }
      }
      if (bar && (mode === 'custom' || panel.classList.contains('guidance'))) {
        const index = proposal.variants.indexOf(variant);
        const total = proposal.variants.length;
        get('#name').hidden = false;
        get('#name').textContent = (total > 1 ? (index + 1) + '/' + total + ' · ' : '') + variant.name;
        get('#back').hidden = get('#forward').hidden = total === 1;
        if (mode === 'custom') amount.value = '1';
      }
      choose.disabled = false;
    } else if (bar && last && (mode === 'custom' || panel.classList.contains('guidance'))) {
      original.hidden = true;
      resume.hidden = false;
      resume.onclick = () => variants.children[proposal.variants.findIndex(v => v.name === last)]?.click();
    }
    refresh();
    if (variant) revealPreview();
  }

  function thumbnail(variant) {
    const sample = document.createElement('span');
    sample.className = 'sample';
    sample.setAttribute('aria-hidden', 'true');
    const s = variant.styles;
    const computed = getComputedStyle(selected);
    if (s.color || s['background-color']) {
      for (const color of [s['background-color'] || computed.backgroundColor, s.color || computed.color]) {
        const swatch = document.createElement('i');
        swatch.style.backgroundColor = color;
        sample.append(swatch);
      }
    } else if (mode === 'wrap') {
      sample.classList.add('breaks');
      const widths = { auto: [100, 90, 27], pretty: [91, 74, 52], balance: [78, 75, 72] };
      for (const width of widths[s['text-wrap-style']]) {
        const row = document.createElement('em');
        row.style.width = width + '%';
        sample.append(row);
      }
    } else if (variant.parts && !s['grid-template-columns']) {
      sample.classList.add('breaks');
      const first = variant.parts[0].styles;
      sample.style.gap = Math.min(6, (parseFloat(first['padding-block']) || 12) / 3) + 'px';
      for (const width of (first['font-size'] ? [95, 70, 50] : [100, 100, 100])) {
        const line = document.createElement('em');
        line.style.width = width + '%';
        if (first['border-width']) line.style.height = '2px';
        if (first['font-size'] && !sample.childElementCount) line.style.height = '8px';
        if (first['background-color'] && sample.childElementCount === 2) line.style.backgroundColor = first['background-color'];
        sample.append(line);
      }
    } else if (mode === 'layout' || s.gap || s.padding || s['grid-template-columns']) {
      const spacing = parseFloat(s.gap || s['padding-inline'] || s.padding || s.margin) || 8;
      sample.style.gap = Math.min(12, 1 + spacing / 3) + 'px';
      for (const height of [19, 27, 22]) {
        const column = document.createElement('em');
        column.style.height = height + 'px';
        sample.append(column);
      }
    } else {
      sample.textContent = 'Aa';
      sample.style.fontFamily = computed.fontFamily;
      sample.style.fontWeight = s['font-weight'] || computed.fontWeight;
      sample.style.fontStyle = s['font-style'] || computed.fontStyle;
      const size = parseFloat(s['font-size']) || initialSize;
      sample.style.fontSize = Math.min(34, Math.max(21, 27 * size / initialSize)) + 'px';
      sample.style.letterSpacing = (parseFloat(s['letter-spacing'] || computed.letterSpacing) || 0) *
        (s['letter-spacing']?.endsWith('em') ? 27 : 27 / initialSize) + 'px';
    }
    return sample;
  }

  function present(nextMode) {
    if (!selected?.isConnected || !selected.style || unique(selectedKey) !== selected) return false;
    restore();
    const context = nextMode === 'design' ? scan(selected, true).context : undefined;
    const next = nextMode === 'custom' ? supplied : options(selected, nextMode, selectedKey, context);
    if (!next?.variants?.length) return false;
    mode = nextMode;
    const votes = item => preferences[mode + ':' + item.name.toLowerCase()] || 0;
    if (mode !== 'custom') {
      focus = mode;
      next.variants.sort((a, b) => votes(b) - votes(a));
    }
    next.elements ??= bindParts(next.variants.flatMap(item => item.parts || []));
    if (!sameParts(next.elements)) {
      status.textContent = 'Page content changed. Generate again.';
      return false;
    }
    proposal = next;
    original.disabled = true;
    variants.replaceChildren();
    variants.classList.toggle('custom', mode === 'custom');
    variants.classList.toggle('two', proposal.variants.length !== 3);
    for (const tab of tabs.children) tab.setAttribute('aria-pressed', String(tab.dataset.focus === mode));
    for (const variant of proposal.variants) {
      const button = document.createElement('button');
      if (!variant.concept && (mode !== 'custom' || !next.message)) button.append(thumbnail(variant));
      button.append(document.createTextNode(variant.name));
      button.setAttribute('aria-pressed', 'false');
      button.title = variant.concept ? 'Preview a separate layout' : [variant, ...(variant.parts || [])].map(({ path, styles }) =>
        (path ? path + ' · ' : '') + Object.entries(styles).map(([key, value]) => key + ' ' + value).join(' · ')
      ).join('\n');
      if (mode !== 'custom' && votes(variant)) button.title += ' · Project votes ' + votes(variant);
      button.onclick = () => showVariant(variant, button);
      variants.append(button);
    }
    get('.preview').hidden = false;
    choose.disabled = true;
    status.textContent = '';
    refresh();
    return true;
  }

  function update(next) {
    if (!next?.variants || !selected || unique(next.selector) !== selected ||
        unique(selectedKey) !== selected) return false;
    if (next.requestId !== request?.id || (request && !sameParts(request.elements))) return false;
    const parts = next.variants.flatMap(item => item.parts || []);
    if (parts.some(part => !request?.elements.has(part.path))) return false;
    const turn = request;
    if (turn?.intent === 'critique' && (!next.message || next.variants.length)) return false;
    request = null;
    lockControls(false);
    pending.hidden = true;
    status.textContent = '';
    if (turn && (turn.brief || next.message)) {
      history.push({ intent: turn.intent, brief: turn.brief, message: next.message || '' });
      if (history.length > 5) history.shift();
      renderThread();
    }
    if (!next.variants.length) return true;
    // Keep the last set of alternatives across single-option refinements.
    if (turn?.intent === 'refine' && next.variants.length === 1) next.directions = turn.directions;
    next.elements = bindParts(parts);
    supplied = next;
    custom.hidden = false;
    if (turn?.intent === 'refine' && preview && preview === turn.base) {
      prior = { proposal, mode, name: preview.name };
      previous.hidden = false;
      present('custom');
      variants.firstElementChild.click();
      return true;
    }
    if (preview) {
      guided(false);
      status.textContent = 'Agent designs ready in Custom. Current preview kept.';
      return true;
    }
    if (!present('custom')) return false;
    if (bar || (next.message && next.variants.length === 1 && turn?.brief && !turn.base)) {
      variants.firstElementChild.click();
    }
    return true;
  }

  for (const tab of tabs.children) tab.onclick = () => present(tab.dataset.focus);
  function cycle(step) {
    if (!isCurrent() || !preview || controls.disabled) return;
    const index = proposal.variants.findIndex(item => item.name === preview.name);
    const count = variants.children.length;
    variants.children[(index + step + count) % count].click();
  }
  get('#back').onclick = () => cycle(-1);
  get('#forward').onclick = () => cycle(1);
  previous.onclick = () => {
    if (!prior || !isCurrent()) return;
    const target = prior;
    prior = preview && { proposal, mode, name: preview.name };
    previous.hidden = !prior;
    if (target.mode === 'custom') supplied = target.proposal;
    if (!present(target.mode)) return;
    const index = proposal.variants.findIndex(item => item.name === target.name);
    variants.children[index]?.click();
  };
  function designInput(option) {
    // The compiled frame can contain large private images. Send only the named source.
    return option?.concept ? { name: option.name, concept: option.concept } : option;
  }
  function generate(intent = preview ? 'refine' : 'design') {
    if (controls.disabled) return;
    if ((!proposal || (intent === 'design' && !supplied)) && !present('design')) return;
    if (!isCurrent()) return refresh();
    const option = preview && proposal.variants.find(item => item.name === preview.name);
    const current = designInput(option);
    const directions = current && mode === 'custom' && proposal.requestId &&
      (proposal.variants.length > 1 ? {
        requestId: proposal.requestId, selected: proposal.variants.indexOf(option) + 1,
        variants: proposal.variants.map(designInput),
      } : proposal.directions);
    const result = scan(selected, true);
    const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
    clearHandoff();
    const text = brief.value.trim().slice(0, 640);
    if (bar && direction.value === 'critique') intent = 'critique';
    if (session && !history.length && !preview && !supplied) guided(true);
    request = { id, intent, brief: text, base: preview, directions, elements: bindParts(result.context.parts) };
    pending.hidden = !session;
    pending.textContent = text || (intent === 'critique' ? 'Review this selection' :
      intent === 'refine' ? 'Improve ' + current.name : 'Design for ' + selection.textContent.toLowerCase());
    report({ event: 'generate', requestId: id, intent, brief: text, history: history.slice(),
      ...(bar && { direction: direction.value, count: intent === 'critique' ? 0 : Number(amount.value) }),
      ...(current && { current }), ...(directions && { directions }), ...result });
    if (session) brief.value = '';
    if (bar) {
      brief.oninput();
      direction.value = 'auto';
      direction.onchange();
    }
    status.textContent = !session ? 'Local designs ready.' : assistant.dataset.state === 'offline'
      ? 'Connect AI to continue this request.' : text || 'Request sent.';
    if (assistant.dataset.state === 'online') lockControls(true);
  }
  generateButton.onclick = () => generate();
  get('#critique').onclick = () => generate('critique');
  brief.onkeydown = event => {
    event.stopPropagation();
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      generate();
    }
  };
  parent.onclick = () => {
    if (selected?.parentElement) select(selected.parentElement);
  };
  whole.onclick = () => {
    select(document.body);
    if (!autoDesign) generate();
  };
  original.onclick = () => showVariant(null);
  start.onclick = () => setPicking(true);
  variants.onkeydown = event => {
    if (!['ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const all = [...variants.children];
    const index = all.indexOf(event.target) + (event.key === 'ArrowRight' ? 1 : -1);
    const button = all[(index + all.length) % all.length];
    button.focus();
    button.click();
  };

  function renderFindings(items) {
    const signature = JSON.stringify(items);
    if (signature === lastFindings) return;
    lastFindings = signature;
    get('#count').textContent = items.length ? 'Review · ' + items.length : 'No issues flagged';
    get('#count').classList.toggle('flag', items.length > 0);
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
  if (bar) new ResizeObserver(placeBar).observe(panel);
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
    if (proposal && !isCurrent()) {
      clearVariants();
      status.textContent = 'Page content changed. Pick again for new previews.';
    }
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
    selection.textContent = selected ? roles[selected.localName] || selected.localName : 'Page';
    selection.title = result.selector || '';
    start.hidden = !!proposal;
    parent.hidden = !selected?.parentElement || selected === document.body;
    whole.hidden = !session || selected === document.body;
    const styles = result.styles || {};
    const lines = result.lines ? result.lines + (result.lines === 1 ? ' line' : ' lines') : '';
    get('#metrics').textContent = [styles['font-size'], styles['font-weight'], lines].filter(Boolean).join(' · ');
    const profile = result.lineProfile;
    get('#profile').hidden = !profile;
    const rows = get('#profile ol');
    rows.replaceChildren();
    profile?.characters.forEach((characters, index) => {
      const row = document.createElement('li');
      const bar = document.createElement('i');
      bar.style.width = Math.min(100, profile.fill[index]) + '%';
      row.append(String(index + 1), bar, characters + ' chars · ' + profile.widths[index] + ' px · ' + profile.fill[index] + '%');
      rows.append(row);
    });
    get('[data-size]').textContent = result.width + ' × ' + result.height + ' px';
    renderFindings([...result.findings, ...(result.advice || []).map(item =>
      ({ ...item, rule: item.rule + ' · Suggestion' }))]);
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
    if (selected && selectedKey) {
      initialSize = parseFloat(result.styles?.['font-size']) || 16;
      if (!autoDesign || bar) present(autoDesign ? 'design' : focus);
    }
    panel.classList.remove('top');
    if (selected && !bar) {
      const target = selected.getBoundingClientRect();
      const dock = panel.getBoundingClientRect();
      if (target.right > dock.left && target.bottom > dock.top && target.top > dock.height + 12) {
        panel.classList.add('top');
      }
    }
    report({ event: 'selected', ...result });
    if (autoDesign && selectedKey && !bar) generate();
    if (bar && selectedKey) brief.focus({ preventScroll: true });
  }

  choose.onclick = () => {
    if (!isCurrent() || !preview) return refresh();
    choose.disabled = true;
    const choice = { event: 'choice', selector: editing ? selectedKey : proposal.selector, name: preview.name };
    if (mode !== 'custom') choice.focus = mode;
    const item = proposal.variants.find(item => item.name === preview.name);
    if (item.concept) choice.concept = true;
    else if (editing || mode !== 'custom' || proposal.requestId) choice.styles = item.styles;
    if (item.parts) choice.parts = item.parts;
    if (proposal.requestId) choice.requestId = proposal.requestId;
    report(choice);
    if (editing && !item.concept) {
      status.textContent = 'Confirm in the WDES review tab.';
    } else if (choice.requestId) {
      // Keep inspected content, assistant prose and the connection code out of the prompt.
      const number = proposal.variants.indexOf(item) + 1;
      implementation.value = /^tr(-|$)/i.test(document.documentElement.lang)
        ? 'WDES Live’da seçtiğim ' + number + '. tasarımı mevcut bileşenlere uygula (istek ' + choice.requestId + '). İşlevleri koru, telefonda ve masaüstünde doğrula. Seçimi bulamıyorsan tekrar seçmemi iste.'
        : 'Implement my WDES Live choice, design ' + number + ' (request ' + choice.requestId + '), in the existing components. Preserve behavior and verify on phone and desktop. If you cannot find the choice, ask me to select it again.';
      choose.hidden = true;
      handoff.hidden = false;
      handoff.focus({ preventScroll: true });
      status.textContent = 'Files unchanged. To apply, paste the request in the same AI chat.';
    } else status.textContent = 'Choice sent to the session. Source files unchanged.';
  };
  handoff.onclick = async () => {
    const text = implementation.value;
    try {
      await navigator.clipboard.writeText(text);
      if (implementation.value !== text) return;
      implementation.hidden = true;
      status.textContent = 'Copied. Paste the request in the same AI chat to apply this design.';
    } catch {
      if (implementation.value !== text) return;
      implementation.hidden = false;
      implementation.focus();
      implementation.select();
      status.textContent = 'Copy the selected text and paste it in the same AI chat.';
    }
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
    if (!controls.disabled) setPicking(false);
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
    if (controls.disabled) return;
    if (event.key !== 'Escape' || (!picking && !preview)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (picking) setPicking(false);
    else showVariant(null);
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
  if (bar && !selector) setPicking(true);
  if (selector && !selected) status.textContent = 'Select a unique element to inspect.';
  function reviewed(message, scores) {
    status.textContent = message;
    choose.disabled = !preview;
    if (scores) preferences = scores;
  }
  function conceptFrame() {
    if (!dialog.open || activeFrame?.parentNode !== stage || activeFrame.getAttribute('sandbox') !== '') return null;
    return activeFrame;
  }
  return { update, refresh, reviewed, connection, conceptFrame };
}
