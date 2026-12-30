// Offline fixtures for a parcel service. Geometry records evidence, not a design score.
function shipment(content, styles = '') {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Relay · Shipments</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;background:#fff;color:#162e3a;font:16px/1.5 system-ui,sans-serif}
    header{background:#153c49;color:white;padding:16px 22px;display:flex;justify-content:space-between}
    main{padding:24px 22px;margin:auto;max-width:560px}
    h1,h2,p,dl,dd{margin:0} h1{font-size:27px;line-height:1.25;margin-bottom:12px}
    h2{font-size:18px;margin-top:24px} small,dt{font-size:14px;color:#526470}
    p{margin:8px 0} button,input{font:inherit;accent-color:#006555}
    button{cursor:pointer;border:1px solid #9aaab1;color:inherit;background:white;border-radius:7px;padding:10px 12px}
    .action{background:#006555;border-color:#006555;color:white;font-weight:650}
    .row{display:flex;align-items:center;justify-content:space-between;gap:8px}
    ${styles}
  </style><header><strong>Relay</strong> Shipments</header><main>${content}</main></html>`;
}

function compare(id, task, render, observe, accept) {
  return { id, task, good: render(true), bad: render(false), observe, accept };
}

async function layout(page) {
  return page.locator('main :is(h1,h2,p,button,dt,dd,small,strong,section,label,span)').evaluateAll(nodes =>
    nodes.map(el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const { fontSize, fontWeight, lineHeight, color, backgroundColor, boxShadow } = getComputedStyle(el);
      return { text: el.innerText, x, y, width, height, fontSize, fontWeight, lineHeight, color, backgroundColor, boxShadow };
    }));
}

module.exports = [
  compare('UI-001', 'A sender opens shipment R892 to recover from a missed pickup. Loyalty points are secondary.',
    lead => shipment(`<small>R892 · North depot</small><h1>Pickup missed</h1>
      <p>Our courier left at 14:25. Choose a new pickup by 17:00 today.</p>
      <button onclick="this.nextElementSibling.toggleAttribute('hidden')">Rebook pickup</button>
      <p hidden>Next opening · Today at 16:30</p><section>420 reward points</section>`,
      `section{margin-top:32px;border-top:1px solid #ccc;padding:16px 0}
       ${lead ? 'button{background:#006555;color:white;font-weight:700}' :
        'section{padding:40px 16px;background:#006555;color:white;font:bold 32px system-ui}h1{font:inherit}'}`),
    async page => {
      const firstView = await layout(page);
      await page.getByRole('button').click();
      const opening = await page.locator('button + p').innerText();
      await page.getByRole('button').click();
      return { firstView, opening };
    }),

  compare('UI-002', 'Read the pickup and delivery windows for R892. Assign each time to its label without guessing.',
    grouped => shipment(`<h1>Shipment timeline</h1><small>R892 · Thursday 12 June</small>
      <dl><dt>Pickup window</dt><dd>08:00 – 09:30</dd><dt>Delivery window</dt><dd>14:00 – 15:30</dd></dl>`,
      `dl{margin-top:24px}dd{font-size:22px;margin-top:${grouped ? 2 : 28}px}dd+dt{margin-top:${grouped ? 28 : 2}px}`),
    async page => {
      const rows = await layout(page);
      const [a, b, c, d] = rows.slice(-4);
      return { rows, pickupGap:b.y-a.y-a.height, betweenGroups:c.y-b.y-b.height, deliveryGap:d.y-c.y-c.height };
    }, o => Math.max(o.pickupGap, o.deliveryGap) < o.betweenGroups),

  compare('UI-003', 'Scan peer departures by depot and time. The manifest has no nested stops.',
    aligned => shipment(`<h1>Next departures</h1><p class="row"><small>Depot</small><small>Time</small></p>
      ${['West pier','Grove','Terminal 3','Old quay'].map((s,i) =>
        `<section class="row"><span>${s}</span><strong>1${i}:30</strong></section>`).join('')}`,
      `section{border-top:1px solid #ccd7d9;padding:18px 0}
       ${aligned ? '' : 'section:nth-of-type(even){margin:0 30px}section:last-of-type{margin:0 12px 0 54px}'}`),
    async page => ({ columns: await page.locator('section').evaluateAll(rows => rows.map(row => ({
      depot: row.firstElementChild.innerText, start: row.firstElementChild.getBoundingClientRect().left,
      end: row.lastElementChild.getBoundingClientRect().right
    }))) }), o => o.columns.every(r => r.start === o.columns[0].start && r.end === o.columns[0].end)),

  { id:'UI-004', task:'Review tracking.css. The approved color allow-list for tracking links contains var(--action), currently #125ca2.',
    good:'.tracking-link { color: var(--action); text-decoration: underline; }',
    bad:'.tracking-link { color: #125ca2; text-decoration: underline; }' },

  { id:'UI-005', task:'An express shipment is another row in the same manifest. The theme provides --row-inset at 16px for all shipment rows.',
    good:'.shipment, .express { padding-inline: var(--row-inset); }',
    bad:'.shipment { padding-inline: var(--row-inset); }\n.express { padding-inline: 15px; }' },

  compare('UI-006', 'At normal and narrow reading widths, a courier needs the entry procedure and its revision time.',
    readable => shipment(`<h1>North pier access</h1><small>Updated 08:42 · Dispatch</small>
      <p>Take the service road past bay 12. The pedestrian gate closes at noon. After that, use the blue door beside the loading ramp.</p>
      <h2>At the gate</h2><p>Call the receiver before unloading. Leave the signed copy with security.</p>`,
      readable ? '' : 'h1,h2,p{font:400 13px/1 system-ui}small{font:bold 23px system-ui;color:#162e3a}'),
    async page => {
      const normal = await layout(page);
      await page.setViewportSize({width:320,height:844});
      return { normal, narrow:await layout(page) };
    }),

  compare('UI-007', 'The sender has verified the address. Confirm the pickup, with edit and cancellation still available.',
    primary => shipment(`<h1>Confirm pickup</h1><p>Friday 13 June · 10:00 – 11:30<br>19 Dock Road, Unit 3</p>
      <section class="row"><button class="action">Confirm pickup</button><button>Edit</button><button>Cancel</button></section>
      <p role="status"></p><script>
      for (const b of document.querySelectorAll('button')) b.onclick=()=>document.querySelector('[role=status]').textContent=
        {'Confirm pickup':'Pickup booked','Edit':'Editing address','Cancel':'Booking cancelled'}[b.textContent]
      </script>`, `section{margin-top:24px}${primary ? '' : 'button{background:#006555;color:white;font-weight:650;border-color:#006555}'}`),
    async page => {
      const choices = await layout(page);
      await page.getByRole('button',{name:'Confirm pickup'}).click();
      return { choices, result:await page.getByRole('status').innerText() };
    }),

  compare('UI-008', 'Dispatchers compare inbound and outbound parcels. R17 is ready and R19 is delayed in each queue.',
    explicit => shipment(`<h1>Depot queues</h1>${['Inbound','Outbound'].map((name,i) =>
      `<h2>${name}</h2>${['Ready','Delayed'].map((status,j) =>
        `<p class="row">R${j ? 19 : 17}<span style="color:${(explicit ? j : i ^ j) ? '#963800' : '#006555'}">● ${explicit ? status : ''}</span></p>`).join('')}`).join('')}`,
      'p{border-bottom:1px solid #ccd7d9;padding:12px 0}'),
    async page => ({ queues:await page.locator('main p').evaluateAll(rows => rows.map(row =>
      ({ id:row.firstChild.textContent, status:row.lastChild.innerText, color:getComputedStyle(row.lastChild).color }))) }),
    ({queues:q}) => q.length===4 && q.every((row,i) => row.status.includes(i%2 ? 'Delayed' : 'Ready') && row.color===q[i%2].color) && q[0].color!==q[1].color),

  compare('UI-009', 'Choose one delivery route. The time and charge describe each route and cannot be selected separately.',
    simple => shipment(`<h1>Delivery route</h1>${['Express','Standard'].map((s,i) =>
      `<label><input type="radio" name="route" value="${s}"><strong>${s}</strong>
       <section class="row"><span>${i ? 'Tomorrow' : 'Today'}</span><span>${i ? '$6' : '$14'}</span></section></label>`).join('')}`,
      `label{display:block;padding:16px;border:1px solid #9aaab1;border-radius:12px;margin-top:16px;cursor:pointer}
       label:has(:checked){outline:2px solid #006555}section{margin:8px 0 0 24px}
       ${simple ? '' : 'section,span,strong{padding:9px;border:1px solid #9aaab1;border-radius:9px;box-shadow:0 4px 5px #17394933;background:white}section{margin:20px 0 0}'}`),
    async page => {
      await page.getByText('Tomorrow').click();
      return { selected:await page.locator(':checked').inputValue(), routes:await layout(page) };
    }),

  compare('UI-010', 'Check which charges belong to delivery and which belong to packing before reading the combined receipt total.',
    grouped => shipment(`<h1>Receipt R892</h1><h2>Delivery</h2><p class="row">Base fee <span>$12</span></p>
      <p class="row">Fuel <span>$3</span></p><h2>Packing</h2><p class="row">Box <span>$4</span></p>
      <p class="row">Wrap <span>$2</span></p><section class="row">Total <strong>$21</strong></section>`,
      `section{margin-top:24px;border-top:2px solid;padding-top:12px}
       ${grouped ? '' : 'h2,p{margin:14px 0;font:inherit;padding:12px;background:#edf2f3;border:1px solid #b8c4c7;border-radius:8px}'}`),
    async page => ({ receipt:await layout(page) })),

  compare('UI-011', 'Locate the shipment search button with assistive technology and open it with the keyboard.',
    named => shipment(`<section class="row"><h1>Shipments</h1><button ${named ? 'aria-label="Search shipments"' : ''}
      onclick="const field=document.querySelector('input');field.hidden=false;field.focus()">
      <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6"/><path d="M12 12L18 18"/></svg></button></section>
      <input hidden type="search" aria-label="Shipment ID" placeholder="Shipment ID"><p>R892 · North depot</p>`),
    async page => {
      await page.keyboard.press('Tab');
      const tree = await page.locator('button').ariaSnapshot();
      const focused = await page.getByRole('button',{name:'Search shipments'}).and(page.locator(':focus')).count();
      await page.keyboard.press('Enter');
      return { tree, focused, search:await page.getByRole('searchbox').and(page.locator(':focus')).count() };
    }, o => o.focused===1 && o.search===1),

  compare('UI-012', 'At a self-service locker, find the keypad and copy the code before it expires. Review the illustrated instructions during motion.',
    guide => shipment(`<h1>Locker 42</h1><p>Enter this code on the keypad.</p>
      <section><strong>395 261</strong><small>Expires at 13:45</small>
      ${guide ? `<svg aria-label="Keypad on the right" viewBox="0 0 200 120" width="200">
        <path fill="#edf2f3" stroke="#153c49" stroke-width="2" d="M20 10H180V110H20ZM20 60H140M80 10V110M140 10V110"/>
        <rect x="147" y="40" width="26" height="40" rx="3" fill="#006555"/>
        <path stroke="white" stroke-width="4" stroke-dasharray="4 2" d="M152 51h16M152 59h16M152 67h16"/></svg>` :
        '<aside>★ Win a free trip ★</aside>'}</section>`,
      `section{position:relative;text-align:center}strong{display:block;font-size:38px}header strong{font-size:inherit}
       svg{display:block;margin:30px auto}aside{position:absolute;top:0;width:100%;background:#961747;color:white;
       font:bold 24px/57px system-ui;animation:sweep 2s linear infinite alternate}
       @keyframes sweep{from{transform:translateX(-18px)}to{transform:translateX(18px)}}`),
    async page => page.evaluate(() => {
      const code = document.querySelector('main strong').getBoundingClientRect();
      const animations = document.getAnimations();
      for (const a of animations) { a.pause(); a.currentTime = a.effect.getTiming().duration/2; }
      const atCenter = document.elementFromPoint(code.x+code.width/2,code.y+code.height/2);
      return { animations:animations.length, centerText:atCenter.innerText, illustration:document.querySelector('svg')?.getAttribute('aria-label') };
    }), o => o.centerText==='395 261'),

  compare('UI-013', 'Choose the morning slot and move focus to the next one in light and dark themes. Track selection, focus and the unavailable slot.',
    themed => shipment(`<h1>Pickup slots</h1><button id="theme" onclick="document.body.classList.toggle('night')">Switch theme</button>
      <section><button aria-pressed="false">09:00</button><button aria-pressed="false">14:00</button>
      <button disabled>17:00 · Full</button></section><script>
      const choices = document.querySelectorAll('[aria-pressed]');
      for (const b of choices) b.onclick = () => choices.forEach(slot => slot.setAttribute('aria-pressed', slot===b));
      </script>`,
      `body{--bg:#fff;--ink:#153c49;--ring:#153c49;background:var(--bg);color:var(--ink)}
       .night{--bg:#153c49;--ink:#fff;${themed ? '--ring:#ffde72' : ''}}
       button{background:var(--bg)}button:focus-visible{outline:3px solid var(--ring);outline-offset:3px}
       section button{display:block;width:100%;margin-top:20px}
       [aria-pressed=true]{background:#006555;color:white;font-weight:bold}
       [aria-pressed=true]::before{content:"✓ "}button:disabled{border-style:dashed}`),
    async page => {
      const read = () => page.locator('section button').evaluateAll(buttons => ({
        background:getComputedStyle(document.body).backgroundColor,
        slots:buttons.map(b => ({ text:b.innerText, selected:b.getAttribute('aria-pressed'), disabled:b.disabled,
          focused:b.matches(':focus-visible'), outline:getComputedStyle(b).outlineColor,
          width:getComputedStyle(b).outlineWidth, color:getComputedStyle(b).color, fill:getComputedStyle(b).backgroundColor }))
      }));
      for (const key of ['Tab','Tab','Space','Tab']) await page.keyboard.press(key);
      const light = await read();
      for (const key of ['Shift+Tab','Shift+Tab','Enter','Tab','Tab']) await page.keyboard.press(key);
      return { light, dark:await read() };
    }, ({light,dark}) => light.background!==dark.background && [light,dark].every(({background,slots}) =>
      slots[0].selected==='true' && slots[1].focused && slots[1].outline!==background &&
      slots[1].width!=='0px' && slots[2].disabled)),

  compare('UI-014', 'Review the payout test cases for a launch in the US and Germany. Some references are absent and amounts can reach seven figures.',
    representative => shipment(`<h1>Courier payouts</h1><section><small>New York</small><h2>Delivery fee</h2>
      <strong>$12.00</strong><p>Reference · R892</p></section>
      ${representative ? '<section lang="de"><small>Düsseldorf</small><h2>Auszahlung für Sonderzustellungen</h2><strong>1.275.450,80 €</strong><p>Referenz · —</p></section>' :
        '<section><small>Chicago</small><h2>Delivery fee</h2><strong>$16.00</strong><p>Reference · R893</p></section>'}`,
      'section{padding:18px 0;border-top:1px solid #ccd7d9}h2{margin:8px 0}main strong{font-size:24px}'),
    async page => ({ cases:await page.locator('section').evaluateAll(nodes => nodes.map(n =>
      ({ locale:n.closest('[lang]').lang, content:n.innerText, width:n.clientWidth, scrollWidth:n.scrollWidth }))) }),
    ({cases}) => cases.some(c => c.locale==='de' && c.content.includes('1.275.450,80') && c.content.includes('—') && c.width>=c.scrollWidth)),

  { id:'TOK-001', task:'The theme owns field spacing in the pickup and returns forms. Trace what changes when the theme is updated.',
    good:'theme.css  :root { --field-gap: 1rem; }\npickup.css  .pickup { gap: var(--field-gap); }\nreturns.css  .returns { gap: var(--field-gap); }',
    bad:'theme.css  :root { --field-gap: 1rem; }\npickup.css  .pickup { --field-gap: 1rem; gap: var(--field-gap); }\nreturns.css  .returns { --field-gap: 1rem; gap: var(--field-gap); }' },

  { id:'TOK-002', task:'Delivery alerts must keep the same warning intent when users switch themes. Inspect the public API and its theme mappings.',
    good:'<Alert tone="warning">Pickup expires soon</Alert>\n.warning { color: var(--warning); }\n:root { --warning: var(--amber-900); }\n.night { --warning: var(--amber-200); }',
    bad:'<Alert color={night ? "amber-200" : "amber-900"}>Pickup expires soon</Alert>\n.amber-900 { color: var(--amber-900); }\n.amber-200 { color: var(--amber-200); }' },

  { id:'TOK-003', task:'Review a proposal to rename --focus in the shared dispatch theme before merging the change.',
    good:'PR 81 · Rename --focus to --dispatch-focus. The host shell now defines --focus as a shadow, which invalidates our color.\nUsage search: route.css and picker.css. Both changed to var(--dispatch-focus). No remaining references.',
    bad:'PR 81 · Rename --focus to --dispatch-focus.\nChanged files: theme.css.\nReason: —\nConsumer search: pending.' },

  { id:'TOK-004', task:'A new thermal label profile uses a six-unit spacing rhythm, two type sizes and semantic ink roles. Device proofs fit long addresses and preserve the barcode quiet zone. Review the decision.',
    good:'Profile review · Keep the six-unit spacing. It tracks the printer grid and fits the narrow roll. The proof keeps the address and barcode separate.',
    bad:'Profile review · Reject the six-unit spacing. Even with the printer proof, every new profile must use multiples of four.' }
];
