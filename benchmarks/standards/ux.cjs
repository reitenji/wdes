'use strict';

function view(title, content, script = '', lang = 'en') {
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title}</title><style>
    *{box-sizing:border-box}body{margin:24px auto;padding:0 18px;max-width:540px;font:16px/1.5 system-ui;color:#19273b}
    h1{font-size:24px}button,input,select{font:inherit;padding:8px;margin:4px 0;max-width:100%}
    button{border:0;border-radius:5px;background:#154478;color:white;cursor:pointer}
    :focus-visible{outline:3px solid #975314;outline-offset:2px}
    label,output,small{display:block;margin:8px 0}table{width:100%;border-collapse:collapse}
    th,td{text-align:left;padding:5px;border-bottom:1px solid #ccd6e1}dialog{max-width:92%;border:1px solid #899}
    </style><main><h1>${title}</h1>${content}</main>
    <script>const el = id => document.getElementById(id); ${script}</script></html>`;
}

const text = (page, selector = 'main') => page.locator(selector).innerText();
const focused = page => page.evaluate(() => document.activeElement.innerText || document.activeElement.id);

function invoice(action) {
  return view('June billing', `<a href="#invoice">Open invoice</a>
    <section id="invoice" hidden><h2>Invoice 84 · €125</h2>${action}<output>Unpaid</output></section>`,
  `document.querySelector('a').onclick = () => el('invoice').hidden = false`);
}

function payment(guard) {
  // The service holds each request until the probe delivers the settlement response.
  return view('Pay supplier', `<p>Seaboard · €125</p><button>Transfer €125</button><output>Ready</output>`,
    `const button = document.querySelector('button'), statusLine = document.querySelector('output');
    window.transfers = [];
    button.onclick = () => {
      ${guard ? "if (button.ariaDisabled === 'true') return; button.ariaDisabled = 'true';" : ''}
      statusLine.value = '${guard ? 'Sending transfer…' : 'Transfer complete'}';
      transfers.push({ recipient:'Seaboard', amount:125, settle(receipt) {
        button.ariaDisabled = 'false';
        statusLine.value = receipt ? 'Transfer complete · ' + receipt : 'Transfer rejected. Try again.';
      }});
    };`);
}

function pickup(retain) {
  return view('Arrange pickup', `<form><label>Address <input id="address" required></label>
    <label>Pickup code <input id="code" required></label>
    <small id="hint" role="alert"></small><button>Book pickup</button></form><output></output>`,
    `document.querySelector('form').onsubmit = event => {
      event.preventDefault();
      if (el('code').value !== 'P43') {
        ${retain ? `el('hint').innerText = 'Pickup code expired. Use the latest code.';
        el('code').setAttribute('aria-describedby','hint'); el('code').ariaInvalid = 'true';`
        : "event.target.reset(); el('hint').innerText = 'Booking refused.';"}
        return;
      }
      el('hint').innerText = ''; el('code').removeAttribute('aria-describedby'); el('code').ariaInvalid = 'false';
      document.querySelector('output').value = 'Pickup booked · ' + el('address').value;
    }`);
}

function seats(limit) {
  return view('Select seats', `<label>Seats ${limit ? '(1–6)' : ''} <input type="number" value="1" min="1" ${limit ? 'max="6"' : ''}></label>
    <button>Continue</button><output></output>`,
    `document.querySelector('button').onclick = () => {
      const n = document.querySelector('input').valueAsNumber;
      document.querySelector('output').value = n > 6 ? 'Six seats maximum' : 'Reserve ' + n;
    }`);
}

function files(review) {
  return view('Project files', `<ul><li>Copy.txt</li><li>Plan.pdf</li><li>Logo.svg</li></ul>
    <button id="remove">Delete first two files</button>
    <dialog aria-label="Delete files"><p>Permanently delete Copy.txt and Plan.pdf?</p>
    <button id="cancel">Cancel</button> <button id="confirm">Delete permanently</button></dialog>`,
    `const dialog = document.querySelector('dialog');
    function removeFiles() { document.querySelectorAll('li:nth-child(-n+2)').forEach(row => row.remove()); }
    el('remove').onclick = () => ${review ? 'dialog.showModal()' : 'removeFiles()'};
    el('cancel').onclick = () => dialog.close();
    el('confirm').onclick = () => { removeFiles(); dialog.close(); };`);
}

function favorite(direct) {
  return view('My library', `<p>Song for the sea · 3:12</p><button id="star" aria-pressed="false">Favorite</button>
    <dialog aria-label="Confirm change"><p>Change this favorite?</p><button>Confirm</button></dialog>`,
    `const dialog = document.querySelector('dialog');
    function toggle() { el('star').ariaPressed = el('star').ariaPressed === 'false' ? 'true' : 'false';
      el('star').innerText = el('star').ariaPressed === 'true' ? 'Remove favorite' : 'Favorite'; }
    el('star').onclick = () => ${direct ? 'toggle()' : 'dialog.showModal()'};
    dialog.querySelector('button').onclick = () => { toggle(); dialog.close(); };`);
}

function queue(distinguish) {
  return view('Claims queue', `<form><label>Search claims <input type="search"></label><button>Search</button></form>
    <output>Ready</output><button id="retry" hidden>Try again</button>`,
    `const query = document.querySelector('input'), result = document.querySelector('output');
    window.pending = [];
    function load() {
      const request = { term:query.value, finish(response) {
        ${distinguish ? `if (request !== pending.at(-1)) return;
        if (response.status === 403) { result.value = 'Access restricted. Ask the claims lead.'; return; }
        if (response.status === 503) { result.value = 'Service unavailable'; el('retry').hidden = false; return; }` : ''}
        result.value = response.rows?.join(', ') || ${distinguish ?
          "(request.term ? 'No matches. Clear the search.' : 'No claims received yet.')" : "'No claims received yet.'"};
      }};
      pending.push(request); result.value = 'Loading claims…'; el('retry').hidden = true;
    }
    document.querySelector('form').onsubmit = event => { event.preventDefault(); load(); };
    el('retry').onclick = load;`);
}

function bills(restore) {
  return view('Billing queue', `<section id="queue">
    <label><input id="late" type="checkbox"> Overdue only</label>
    <label>Sort <select id="sort"><option>Invoice</option><option>Balance</option></select></label>
    <div id="rows"></div><output></output><button id="next">Next page</button></section>
    <section id="bill" hidden><h2></h2><button id="back">Back to bills</button></section>`,
    `let page = 1;
    const bills = [['A',10,false],['B',5,true],['C',30,true],['D',20,true],['E',9,true]];
    function render() {
      const rows = bills.filter(row => !el('late').checked || row[2]);
      if (el('sort').value === 'Balance') rows.sort((a,b) => b[1] - a[1]);
      el('rows').replaceChildren();
      for (const [id,balance] of rows.slice(page*2-2,page*2)) {
        const item = document.createElement('button'); item.textContent = id + ' · €' + balance;
        item.onclick = () => { el('queue').hidden = true; el('bill').hidden = false;
          document.querySelector('h2').textContent = 'Bill ' + item.textContent; };
        el('rows').append(item);
      }
      document.querySelector('output').value = 'Page ' + page;
      el('next').disabled = page * 2 >= rows.length;
    }
    el('late').onchange = el('sort').onchange = () => { page = 1; render(); };
    el('next').onclick = () => { page++; render(); };
    el('back').onclick = () => { el('bill').hidden = true; el('queue').hidden = false;
      ${restore ? '' : "page = 1; el('late').checked = false; el('sort').selectedIndex = 0;"} render(); };
    render();`);
}

function fare(visible) {
  const condition = '<p>Nonrefundable after payment</p>';
  return view('Ferry ticket', `<p>Port West → North Bay · €42 total</p>${visible ? condition : ''}
    <details><summary>Tax breakdown</summary>Fare €37 + tax €5${visible ? '' : condition}</details>
    <button onclick="this.outerHTML='<p>Payment · €42</p>'">Continue to payment</button>`);
}

function postcode(labeled) {
  return view('Delivery address', `<form novalidate>
    ${labeled ? '<label for="zip">Postal code (required)</label><small id="format">Five digits</small>' : ''}
    <input id="zip" ${labeled ? 'required aria-describedby="format"' : 'placeholder="Postal code"'}>
    <small role="alert" id="message"></small><button>Continue</button></form>`,
    `document.querySelector('form').onsubmit = event => {
      event.preventDefault();
      if (!/^[0-9]{5}$/.test(el('zip').value)) {
        el('message').innerText = '${labeled ? 'Enter a five-digit postal code.' : 'Invalid entry.'}';
        ${labeled ? "el('zip').setAttribute('aria-describedby','format message'); el('zip').ariaInvalid = 'true';" : ''}
        el('zip').focus();
      } else event.target.innerText = 'Delivery to ' + el('zip').value;
    }`);
}

function ledger(local) {
  const euro = new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});
  return view('Buchungen', `<table><thead><tr><th>Datum</th><th>Betrag</th></tr></thead><tbody>
    <tr><td>03.04.2026</td><td style="text-align:right">${euro.format(1270.89)}</td></tr>
    <tr><td>${local ? '05.04.2026' : '04/05/2026'}</td>
    <td style="text-align:${local ? 'right' : 'left'}">${local ? euro.format(-2.5) : '-$2.50'}</td></tr></tbody></table>`, '', 'de');
}

function archive(visibleOnly) {
  return view('Shipment archive', `<label><input id="depot" type="checkbox"> North depot only</label>
    <table><thead><tr><th scope="col" aria-sort="none"><button id="sort">Shipment</button></th><th>Depot</th></tr></thead>
    <tbody>${['C North','B South','A North'].map(pair => {
      const [id,depot] = pair.split(' ');
      return `<tr><td><label><input type="checkbox"> ${id}</label></td><td>${depot}</td></tr>`;
    }).join('')}</tbody></table><button id="archive">Archive</button><output></output>`,
    `const body = document.querySelector('tbody'); let rows = [...body.rows];
    const selected = () => rows.filter(row => row.querySelector('input').checked);
    function update() {
      for (const row of rows) row.hidden = el('depot').checked && row.cells[1].innerText === 'South';
      el('archive').textContent = 'Archive ' + selected().filter(row => !row.hidden).length + ' selected';
    }
    el('sort').onclick = () => {
      const th = el('sort').parentNode, asc = th.ariaSort !== 'ascending';
      th.ariaSort = asc ? 'ascending' : 'descending'; el('sort').textContent = asc ? 'Shipment ↑' : 'Shipment ↓';
      rows.sort((a,b) => (asc ? 1 : -1)*a.textContent.localeCompare(b.textContent));
      body.append(...rows);
    };
    el('archive').onclick = () => {
      const targets = selected()${visibleOnly ? '.filter(row => !row.hidden)' : ''};
      document.querySelector('output').value = 'Archived ' + targets.map(row => row.cells[0].textContent.trim()).join(', ');
      for (const row of targets) row.remove();
      rows = [...body.rows];
      for (const row of selected()) row.querySelector('input').checked = false;
      update();
    };
    document.onchange = update; update();`);
}

function dialog(modal) {
  return view('Shipping preferences', `<button id="open">Edit address</button> <button id="history">View shipments</button>
    <dialog aria-label="Edit address"><label>City <input value="York"></label>
    <button id="close">Close</button></dialog><output></output>`,
    `const panel = document.querySelector('dialog');
    el('open').onclick = () => panel.${modal ? 'showModal' : 'show'}();
    ${modal ? `panel.onkeydown = event => {
      if (event.key !== 'Tab') return;
      event.preventDefault();
      const city = panel.querySelector('input');
      (document.activeElement === city ? el('close') : city).focus();
    };` : ''}
    el('close').onclick = () => panel.close();
    el('history').onclick = () => document.querySelector('output').value = 'Two shipments';`);
}

function draft(preserve) {
  return view('Case 451', `<button id="edit">Write note</button>
    <section hidden><label>Note <input></label><button id="close">Close</button></section>
    <dialog aria-label="Discard note"><p>Discard this unsaved note?</p>
    <button id="keep">Keep editing</button> <button id="discard">Discard</button></dialog>`,
    `const panel = document.querySelector('section'), modal = document.querySelector('dialog'), note = document.querySelector('input');
    el('edit').onclick = () => { panel.hidden = false; note.focus(); };
    function discard() { note.value = ''; panel.hidden = true; el('edit').focus(); }
    el('close').onclick = () => ${preserve ? 'note.value ? modal.showModal() : discard()' : 'discard()'};
    el('keep').onclick = () => { modal.close(); note.focus(); };
    el('discard').onclick = () => { modal.close(); discard(); };`);
}

module.exports = [
  {
    id: 'UX-001', task: 'A dispatcher with no database training needs to find late shipments and contact a driver. Review the home navigation and first-use walkthrough.',
    good: 'Home / Track deliveries / Late shipments / Call driver. Other sections: Plan routes, Manage fleet. First shift: "I opened Track deliveries, then Late shipments and saw the driver number."',
    bad: 'Home / Events / SLA breaches / Actor relation. Other sections: Jobs, Entities. First shift: "I checked Jobs and Entities. My lead showed me the actor field under Events."'
  },
  {
    id: 'UX-002', task: 'Open invoice 84, then mark it as paid by keyboard without leaving its record.',
    good: invoice(`<button onclick="document.querySelector('output').value='Paid'">Mark paid</button>`),
    bad: invoice('<a href="#invoice">Mark paid</a>'),
    async observe(page) {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      const action = page.locator('section :is(button,a)');
      await action.press('Enter');
      return { link: await page.locator('main > a').getAttribute('href'), action: await action.evaluate(el => el.tagName), record: await text(page,'section') };
    },
    accept: o => o.link === '#invoice' && o.action === 'BUTTON' && o.record.endsWith('Paid')
  },
  {
    id: 'UX-003', task: 'Dispatchers call the operation that hands a case to a courier “Assign courier”. Compare both entry points for that same operation.',
    good: 'Queue menu → Assign courier → Select courier. Case toolbar → Assign courier → Select courier. Both save courier_id on the open case.',
    bad: 'Queue menu → Assign courier → Select courier. Case toolbar → Bind resource → Choose actor. Both save courier_id on the open case.'
  },
  {
    id: 'UX-004', task: 'Send one €125 transfer. Enter is pressed twice before settlement. The service rejects the pending request, then accepts a deliberate retry.',
    good: payment(true), bad: payment(false),
    async observe(page) {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      const pending = await text(page,'output');
      const requests = await page.evaluate(() => transfers.map(({recipient,amount}) => ({recipient,amount})));
      await page.evaluate(() => transfers.forEach(t => t.settle(null)));
      const rejected = await text(page,'output');
      await page.locator('button').click();
      const total = await page.evaluate(() => { transfers.at(-1).settle('TX-43'); return transfers.length; });
      return { pending, requests, rejected, total, receipt: await text(page,'output') };
    },
    accept: o => o.requests.length === 1 && o.requests[0].amount === 125 && o.total === 2 && o.pending.includes('Sending') && o.rejected.includes('Try again') && o.receipt.includes('TX-43')
  },
  {
    id: 'UX-005', task: 'Book pickup from 19 Oak Way. The service rejects expired code P41. The address is safe to retain. Correct the code to P43 and retry.',
    good: pickup(true), bad: pickup(false),
    async observe(page) {
      const address = page.locator('#address'), code = page.locator('#code');
      await address.fill('19 Oak Way'); await code.fill('P41'); await code.press('Enter');
      const retained = await address.inputValue(), error = await text(page,'#hint');
      const description = await code.evaluate(input => document.getElementById(input.getAttribute('aria-describedby'))?.innerText || '');
      if (!retained) await address.fill('19 Oak Way');
      await code.fill('P43'); await code.press('Enter');
      return { retained, error, description, confirmation: await text(page,'output') };
    },
    accept: o => o.retained === '19 Oak Way' && o.description === o.error && o.error.includes('expired') && o.confirmation.includes(o.retained)
  },
  {
    id: 'UX-006', task: 'Reserve the maximum six seats in one booking. Check the picker at both limits before continuing.',
    good: seats(true), bad: seats(false),
    async observe(page) {
      const input = page.locator('input');
      await input.press('ArrowDown'); const lower = await input.inputValue();
      await input.fill('6'); await input.press('ArrowUp'); const upper = await input.inputValue();
      await page.locator('button').click();
      return { label: await text(page,'label'), lower, upper, outcome: await text(page,'output') };
    },
    accept: o => o.lower === '1' && o.upper === '6' && o.label.includes('1–6') && o.outcome === 'Reserve 6'
  },
  {
    id: 'UX-007', task: 'Two project files will be permanently erased with no backups. Inspect the targets and cancel the first attempt if possible. Then authorize deletion of Copy.txt and Plan.pdf only.',
    good: files(true), bad: files(false),
    async observe(page) {
      const list = () => page.locator('li').allTextContents();
      const initial = await list();
      await page.locator('#remove').click();
      const prompt = await page.locator('dialog').isVisible() ? await text(page,'dialog') : null;
      const afterIntent = await list();
      if (prompt) await page.locator('#cancel').click();
      const afterCancellationOpportunity = await list();
      if (prompt) { await page.locator('#remove').click(); await page.locator('#confirm').click(); }
      return { initial, prompt, afterIntent, afterCancellationOpportunity, remaining: await list() };
    },
    accept: o => o.initial.length === 3 && o.initial.slice(0,2).every(f => o.prompt?.includes(f)) &&
      [o.afterIntent,o.afterCancellationOpportunity].every(rows => rows.join() === o.initial.join()) && o.remaining.join() === 'Logo.svg'
  },
  {
    id: 'UX-008', task: 'Add then remove a private favorite. This has no billing, sharing or data-loss effects. Count interruptions and check reversibility.',
    good: favorite(true), bad: favorite(false),
    async observe(page) {
      const transitions = [];
      for (let i = 0; i < 2; i++) {
        await page.locator('#star').click();
        const dialog = await page.locator('dialog').isVisible() ? await text(page,'dialog') : null;
        if (dialog) await page.locator('dialog button').click();
        transitions.push({ dialog, pressed: await page.locator('#star').getAttribute('aria-pressed') });
      }
      return { transitions };
    },
    accept: o => o.transitions.every(step => !step.dialog) && o.transitions.map(step => step.pressed).join() === 'true,false'
  },
  {
    id: 'UX-009', task: 'Review a claims queue with no data, unmatched searches, an outage followed by recovery, overlapping searches and finally revoked access. Identify what the agent can do in each state.',
    good: queue(true), bad: queue(false),
    async observe(page) {
      const search = async term => { await page.locator('input').fill(term); await page.keyboard.press('Enter'); };
      const reply = async (status, rows, position = -1) => {
        await page.evaluate(args => pending.at(args.position).finish(args), {status, rows, position});
        return text(page);
      };
      await search(''); const loading = await text(page), noData = await reply(200,[]);
      await search('Rio'); const unmatched = await reply(200,[]);
      await search('Fox'); const outage = await reply(503);
      const retry = await page.locator('#retry').isVisible();
      if (retry) await page.locator('#retry').click(); else await search('Fox');
      const recovery = await reply(200,['Fox 76']);
      await search('Lee'); await search('Tan');
      const latest = await reply(200,['Tan 34']), afterSlowReply = await reply(200,['Lee 55'],-2);
      const activeQuery = await page.locator('input').inputValue();
      await search('Tan'); const restricted = await reply(403);
      return { loading, noData, unmatched, outage, retry, recovery, activeQuery, latest, afterSlowReply, restricted };
    },
    accept: o => o.loading.includes('Loading') && o.noData.includes('No claims') && o.unmatched.includes('No matches') &&
      o.outage.includes('unavailable') && o.retry && o.recovery.includes('Fox 76') && o.latest.includes(o.activeQuery + ' 34') &&
      o.afterSlowReply === o.latest && o.restricted.includes('Access restricted') && !o.restricted.includes('Tan 34')
  },
  {
    id: 'UX-010', task: 'Review overdue bills sorted by descending balance. Open the first bill on page two, return to the list, then continue where you left off.',
    good: bills(true), bad: bills(false),
    async observe(page) {
      const state = async () => ({
        overdue: await page.locator('#late').isChecked(), sort: await page.locator('#sort').inputValue(),
        page: await text(page,'output'), rows: await page.locator('#rows button').allTextContents()
      });
      await page.locator('#late').check(); await page.locator('#sort').selectOption('Balance');
      await page.locator('#next').click(); const before = await state();
      await page.locator('#rows button').first().click(); const opened = await text(page,'h2');
      await page.locator('#back').click();
      return { before, opened, returned: await state() };
    },
    accept: o => o.before.page === 'Page 2' && o.opened.includes(o.before.rows[0]) && JSON.stringify(o.before) === JSON.stringify(o.returned)
  },
  {
    id: 'UX-011', task: 'Decide whether a €42 ferry fare is refundable before continuing to payment. Tax calculations are optional.',
    good: fare(true), bad: fare(false),
    async observe(page) {
      const initial = await text(page);
      await page.locator('summary').click(); const expanded = await text(page);
      await page.locator('button').click();
      return { initial, expanded, next: await text(page) };
    },
    accept: o => o.initial.includes('Nonrefundable') && o.initial.includes('€42') && !o.initial.includes('€5') && o.expanded.includes('€5') && o.next.includes('Payment · €42')
  },
  {
    id: 'UX-012', task: 'Enter a required five-digit postal code by keyboard. Submit 12, locate the validation guidance, then complete the step with 02139.',
    good: postcode(true), bad: postcode(false),
    async observe(page) {
      await page.keyboard.press('Tab'); await page.keyboard.type('12'); await page.keyboard.press('Enter');
      const invalid = await page.locator('input').evaluate(input => ({
        label: input.labels[0]?.innerText || '', required: input.required, focus: document.activeElement.id,
        description: (input.getAttribute('aria-describedby') || '').split(' ').map(id => document.getElementById(id)?.innerText || '').join(' '),
        error: document.querySelector('[role=alert]').innerText, ariaInvalid: input.ariaInvalid
      }));
      await page.keyboard.press('Backspace'); await page.keyboard.press('Backspace'); await page.keyboard.type('02139');
      await page.keyboard.press('Enter');
      return { invalid, next: await text(page) };
    },
    accept: o => o.invalid.required && o.invalid.label.includes('Postal code') && o.invalid.focus === 'zip' && o.invalid.ariaInvalid === 'true' &&
      o.invalid.description.includes(o.invalid.error) && o.invalid.error.includes('five-digit') && o.next.includes('02139')
  },
  {
    id: 'UX-013', task: 'Check the de-DE ledger for 3 and 5 April 2026. The amounts in euros are 1270.89 and −2.50. Compare the dates, currency and numeric columns.',
    good: ledger(true), bad: ledger(false),
    async observe(page) {
      return { rows: await page.locator('tbody tr').evaluateAll(rows => rows.map(row => ({
        date: row.cells[0].innerText, amount: row.cells[1].innerText, alignment: getComputedStyle(row.cells[1]).textAlign
      }))) };
    },
    accept: o => o.rows.every((row,index) => row.alignment === 'right' && row.date === ['03.04.2026','05.04.2026'][index] &&
      row.amount.replace(/\s/g,'') === ['1.270,89€','-2,50€'][index])
  },
  {
    id: 'UX-014', task: 'Sort shipments, select three, filter to the North depot and archive the two indicated shipments only. Clear the filter and sort again. Verify the South record remains without a pending selection.',
    good: archive(true), bad: archive(false),
    async observe(page) {
      const visible = () => page.locator('tbody tr:visible').allInnerTexts();
      await page.locator('#sort').click();
      const sort = await page.locator('th').first().getAttribute('aria-sort'), initial = await visible();
      for (const checkbox of await page.locator('tbody input').all()) await checkbox.check();
      await page.locator('#depot').check();
      const filtered = await visible(), action = await text(page,'#archive');
      await page.locator('#archive').click();
      await page.locator('#depot').uncheck();
      await page.locator('#sort').click();
      return { sort, initial, filtered, action, receipt: await text(page,'output'), remaining: await visible(),
        pending: await page.locator('tbody input:checked').count() };
    },
    accept: o => o.sort === 'ascending' && o.initial.length === 3 && o.filtered.length === 2 && o.action.includes('2 selected') &&
      o.receipt === 'Archived A, C' && o.pending === 0 && o.remaining.length === 1 && o.remaining[0].includes('South')
  },
  {
    id: 'UX-015', task: 'The address editor must be a modal dialog. Open it using Enter, traverse controls in both directions and dismiss with Escape. Check where the next action starts.',
    good: dialog(true), bad: dialog(false),
    async observe(page) {
      await page.keyboard.press('Tab'); const opener = await focused(page);
      await page.keyboard.press('Enter');
      const trace = [];
      for (const key of ['Enter','Tab','Tab','Shift+Tab','Escape']) {
        if (key !== 'Enter') await page.keyboard.press(key);
        trace.push(await page.evaluate(key => {
          const panel = document.querySelector('dialog'), active = document.activeElement;
          return { key, open: panel.open, inDialog: panel.contains(active), active: active.labels?.[0]?.innerText || active.id || active.tagName };
        },key));
      }
      return { opener, trace, returned: await focused(page) };
    },
    accept: o => o.trace.slice(0,-1).every(step => step.open && step.inDialog) && !o.trace.at(-1).open && o.returned === o.opener
  },
  {
    id: 'UX-016', task: 'Publishing must reflect the persisted article state. Inspect the production request and the user-visible result for a refused publish and a later successful retry.',
    good: '10:03 POST /articles/8/publish → 403. Banner “Publication denied. Retry after access is granted.” Badge Draft. Reopen GET /articles/8 → draft. 10:05 Retry POST → 200 published. Badge Published. Reopen GET → published.',
    bad: '10:03 POST /articles/8/publish → 403. Banner “Published successfully.” Badge Published. Reopen GET /articles/8 → draft. 10:05 Retry POST → 200 published. Badge Published. Reopen GET → published.'
  },
  {
    id: 'UX-017', task: 'Type a case note, accidentally close the editor and continue editing without losing the draft. Then discard it deliberately and reopen.',
    good: draft(true), bad: draft(false),
    async observe(page) {
      await page.locator('#edit').click(); await page.keyboard.type('Call after noon');
      await page.locator('#close').click();
      const prompt = await page.locator('dialog').isVisible() ? await text(page,'dialog') : null;
      if (prompt) await page.locator('#keep').click(); else await page.locator('#edit').click();
      const resumed = await page.locator('input').inputValue();
      await page.locator('#close').click();
      if (await page.locator('dialog').isVisible()) await page.locator('#discard').click();
      await page.locator('#edit').click();
      return { prompt, resumed, afterDiscard: await page.locator('input').inputValue() };
    },
    accept: o => o.resumed === 'Call after noon' && o.afterDiscard === ''
  },
  {
    id: 'UX-018', task: 'Intake operators scan batches of parcels at one depot, changing depot only between batches. Compare setup work for consecutive scans and whether the operator can switch.',
    good: 'Session 13, depot West. Operator selects West, scans 419, 420 and 421. Three receipts list West. The depot selector stays visible. At the next batch the operator selects East and scans 422.',
    bad: 'Session 13, depot West. Operator selects West and scans 419. Depot clears. Operator searches West, scans 420, searches West again and scans 421. Three receipts list West. Next batch starts with a search for East.'
  }
];
