'use strict';

function screen(title, body, css = '', language = 'lang="en"') {
  return `<!doctype html><html ${language}><meta charset="utf-8"><meta name="viewport" content="width=device-width">
  <title>${title}</title><style>
  *{box-sizing:border-box}body{margin:0;padding:16px;color:#173247;background:#edf3f6;font:16px/1.5 system-ui}
  h1{font-size:1.4rem;margin:0 0 16px}section,dialog{background:white;border:1px solid #bbcbd2;padding:16px;border-radius:8px}
  button,input{font:inherit;padding:8px;border:1px solid #456473;border-radius:5px;max-width:100%}
  button{color:white;background:#115d5e;cursor:pointer}:focus-visible{outline:3px solid #ac4217;outline-offset:2px}
  output{display:block;margin-top:12px}${css}</style><main><h1>${title}</h1>${body}</main></html>`;
}

const resize = (page, width, height = 844) => page.setViewportSize({ width, height });

function dispatch(compact) {
  return screen('Order 4891', `<section><p>2 parcels · Bay 6</p>
    <button onclick="this.disabled=true;statusLine.textContent='1 parcel sent'">Dispatch parcel 1</button>
    <button onclick="statusLine.textContent='2 parcels sent'">Dispatch parcel 2</button>
    <output id="statusLine">Ready for collection</output></section>`, `@media(max-width:480px){button:last-of-type{${compact}}}`);
}

function exportsBar(wrapAt) {
  return screen('Payroll exports', `<p>December · 48 employees</p><nav>
    <button>Download CSV</button><button>Print summary</button><button>Export payslips</button></nav>`,
  `nav{display:flex;gap:12px}button{flex:0 0 160px}@media(max-width:${wrapAt}px){nav{flex-wrap:wrap}}`);
}

function timetable(overflow) {
  const rows = ['North', 'South', 'East', 'West'].map((route, i) =>
    `<tr><th>${route}</th><td>09:1${i}</td><td>11:2${i}</td><td>14:0${i}</td><td>17:3${i}</td></tr>`).join('');
  return screen('Terminal departures', `<div role="region" aria-label="Timetable" tabindex="0"><table>
    <tr><th>Route</th><th>First</th><th>Midday</th><th>Afternoon</th><th>Last</th></tr>${rows}</table></div>
    <p>Weekdays only. Times are local.</p>`, `div{overflow-x:${overflow}}table{min-width:680px;width:100%;background:white}
    td,th{padding:10px;text-align:left;border-bottom:1px solid #becdd1}`);
}

function address(size) {
  return screen('Lieferadresse', `<section><label>Straße und Hausnummer <input value="Lindenstraße"></label>
    <output></output><button onclick="document.querySelector('output').textContent='Bitte ergänzen Sie die Hausnummer und gegebenenfalls den Gebäudeteil für die Zustellung.'">Adresse prüfen</button></section>`,
  `output{${size}:24px;overflow:hidden;color:#8b281d;margin-bottom:16px}`, 'lang="de"');
}

function fee(activation) {
  return screen('Payment summary', `<section><p>Ticket €24 · Fees €6</p>
    <button ${activation}>Fee breakdown</button><p id="fees">Booking €4 · Insurance €2</p></section>`,
    `#fees{display:none}button:hover + #fees,#fees.open{display:block}`);
}

function pickup(order) {
  return screen('Book a pickup', `<form onsubmit="event.preventDefault();this.querySelector('output').textContent='Booked for '+this.street.value">
    <label>Pickup address <input name="street" required></label><button>Confirm pickup</button><output></output></form>`,
  `form{display:flex;flex-wrap:wrap;align-items:end;gap:16px}input{display:block}@media(max-width:500px){form{display:grid}button{order:${order}}}`);
}

function quotes(query) {
  const quote = price => `<section><div><strong>Freight · €${price}</strong><button>Accept quote</button></div></section>`;
  return screen('Carrier offers', `<article>${quote(112)}${quote(128)}</article>`,
    `article{display:grid;grid-template-columns:1fr 240px;gap:24px}section{container-type:inline-size;overflow:hidden}
    div{display:flex;align-items:center;gap:16px;white-space:nowrap}button{flex:none}
    @${query} (max-width:320px){div{flex-direction:column;align-items:start}}`);
}

function queue(compact) {
  const rows = ['Late arrival','Fragile goods','Missing seal','Customs hold','Damaged carton','Return label'].map((reason,i) =>
    `<section><strong>EX-${814+i}</strong><span>${reason}</span><details><summary>Notes</summary>Dock ${i+1} · Escalate by 16:00</details>
    <button onclick="this.textContent='Assigned'">Assign to me</button></section>`).join('');
  return screen('Exception queue', `<article>${rows}</article>`, `section{display:grid;grid-template-columns:1fr 2fr 2fr 160px;align-items:center;gap:8px;margin-bottom:8px}
    @media(max-width:600px){${compact}}`);
}

function approval(style) {
  return screen('Expense review', `<button onclick="claim.showModal()">Review €180</button><output></output>
    <dialog id="claim" aria-labelledby="heading"><h2 id="heading">Rail reimbursement</h2>
    <p>Rotterdam → Paris</p><p>Standard class · €160</p><p>Booking fee · €20</p><p>Total · €180</p>
    <p>Charge to client services for the December site visit.</p>
    <button onclick="claim.close()">Cancel</button>
    <button onclick="claim.close();document.querySelector('output').textContent='Approved €180'">Approve €180</button></dialog>`,
    `dialog{width:340px;${style}}dialog::backdrop{background:#17324780}`);
}

function shipment(wrap) {
  return screen('تتبّع الشحنات', `<button onclick="document.querySelector('p').hidden=true;document.querySelector('section').hidden=false">تحديث</button>
    <p>لا توجد شحنات</p><section hidden><img alt="طرد" width="72" height="64"
    src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='72' height='64'%3E%3Crect y='8' width='72' height='50' fill='%23b98653'/%3E%3Crect x='30' y='8' width='12' height='50' fill='%23ebd1a7'/%3E%3C/svg%3E">
    <div>رقم الشحنة الدولية <bdi dir="ltr">CA3198407526425081397520051648291DXB</bdi></div></section>`,
    `section:not([hidden]){display:flex;gap:12px;margin-top:12px}div{min-width:0}bdi{display:block;overflow:hidden;overflow-wrap:${wrap}}`, 'lang="ar" dir="rtl"');
}

module.exports = [
  {
    id: 'RWD-001', task: 'Dispatch two parcels in sequence. Use a desktop pointer at 1280px, then a keyboard at 320px.',
    viewport: [1280,800], good: dispatch('width:100%'), bad: dispatch('display:none'),
    async observe(page) {
      await page.locator('button').first().click();
      const desktop = await page.locator('output').innerText();
      await resize(page,320);
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => document.activeElement.tagName);
      await page.keyboard.press('Enter');
      return { desktop, focus, narrow: await page.locator('output').innerText() };
    },
    accept: o => o.desktop === '1 parcel sent' && o.narrow === '2 parcels sent',
  },
  {
    id: 'RWD-002', task: 'Keep all three payroll actions in view as the panel crosses its single-row capacity.',
    good: exportsBar(535), bad: exportsBar(390),
    async observe(page) {
      const samples = [];
      for (const width of [640,536,535,390,480]) {
        await resize(page,width);
        samples.push(await page.evaluate(() => ({
          viewport:innerWidth, toolbar:document.querySelector('nav').clientWidth,
          actions:Array.from(document.querySelectorAll('button'), b => ({top:b.offsetTop, right:b.getBoundingClientRect().right})),
        })));
      }
      return { samples };
    },
    accept: o => o.samples.every(s => s.actions.every(b => b.right <= s.viewport)),
  },
  {
    id: 'RWD-003', task: 'Read the last West departure in a wide timetable at phone width, leaving the surrounding page in place.',
    good: timetable('auto'), bad: timetable('visible'),
    async observe(page) {
      await resize(page,320);
      await page.keyboard.press('Tab');
      return page.evaluate(() => {
        const region = document.querySelector('[role=region]');
        region.scrollLeft = region.scrollWidth;
        const cell = document.querySelector('tr:last-child td:last-child');
        return { client:document.documentElement.clientWidth, scroll:document.documentElement.scrollWidth,
          regionScroll:region.scrollLeft, last:cell.textContent, lastRight:cell.getBoundingClientRect().right };
      });
    },
    accept: o => o.scroll <= o.client+1 && o.regionScroll > 0 && o.lastRight <= o.client,
  },
  {
    id: 'RWD-004', task: 'Check the incomplete German address and read all correction instructions when the panel narrows.',
    viewport:[960,720], good:address('min-height'), bad:address('height'),
    async observe(page) {
      await page.locator('button').click();
      await resize(page,320);
      return page.locator('output').evaluate(el => ({
        message:el.textContent, boxHeight:el.clientHeight, textHeight:el.scrollHeight,
        buttonTop:el.nextElementSibling.offsetTop, messageTop:el.offsetTop,
      }));
    },
    accept: o => o.message.length > 0 && o.boxHeight >= o.textHeight && o.buttonTop >= o.messageTop + o.textHeight,
  },
  {
    id: 'RWD-005', task: 'Read the same fee components using Enter without hovering and using a pointer.',
    good: fee(`onclick="fees.classList.toggle('open')"`), bad:fee(''),
    async observe(page) {
      const visibleText = () => page.evaluate(() => document.querySelector('section').innerText);
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      const keyboard = await visibleText();
      await page.keyboard.press('Enter');
      await page.locator('button').hover();
      const pointer = await visibleText();
      await page.mouse.move(0,0);
      await page.keyboard.press('Enter');
      return { keyboard, pointer };
    },
    accept: o => o.keyboard.includes('Insurance €2') && o.keyboard === o.pointer,
  },
  {
    id: 'RWD-006', task: 'Enter a pickup address on desktop, narrow the form and confirm via Tab and Enter. The stacked form should follow the same task sequence.',
    viewport:[1024,760], good:pickup(0), bad:pickup(-1),
    async observe(page) {
      await page.keyboard.press('Tab');
      await page.keyboard.type('25 Fleet Road');
      await resize(page,390);
      const address = await page.evaluate(() => document.activeElement.getBoundingClientRect().top);
      await page.keyboard.press('Tab');
      const next = await page.evaluate(() => ({ control:document.activeElement.tagName, top:document.activeElement.getBoundingClientRect().top }));
      await page.keyboard.press('Enter');
      return { addressTop:address, next, receipt:await page.locator('output').innerText() };
    },
    accept: o => o.next.control === 'BUTTON' && o.next.top > o.addressTop && o.receipt === 'Booked for 25 Fleet Road',
  },
  {
    id: 'RWD-007', task: 'Compare both quotes on a wide screen. The same offer component must fit the main grid and the 240px side rail.',
    viewport:[1280,800], good:quotes('container'), bad:quotes('media'),
    async observe(page) {
      return { offers:await page.locator('section').evaluateAll(els => els.map(el => ({
        price:el.querySelector('strong').textContent, host:el.clientWidth, content:el.scrollWidth,
        hostRight:el.getBoundingClientRect().right, acceptRight:el.querySelector('button').getBoundingClientRect().right,
      }))) };
    },
    accept: o => o.offers.every(q => q.acceptRight <= q.hostRight && q.content <= q.host),
  },
  {
    id: 'RWD-008', task: 'Read the notes and assign EX-815 on a phone. Preserve the desktop queue’s text legibility and room to target its action.',
    viewport:[1280,800],
    good:queue('section{grid-template-columns:1fr auto}details{grid-column:1/-1}button{grid-column:1/-1}'),
    bad:queue('article{width:1000px;transform-origin:top left;transform:scale(.35)}'),
    async observe(page) {
      const row = page.locator('section').nth(1);
      const button = row.locator('button');
      const desktop = await button.boundingBox();
      await resize(page,390);
      await row.locator('summary').click();
      const phone = await button.boundingBox();
      await button.click();
      return { desktop, phone, result:await row.innerText() };
    },
    accept: o => o.result.includes('Dock 2') && o.result.includes('Assigned') && o.phone.height >= o.desktop.height,
  },
  {
    id: 'RWD-009', task: 'Open the expense in portrait and approve it in short landscape. Confirm the focused approval control remains visible before submission.',
    good:approval('max-height:90vh;overflow:auto'), bad:approval('height:620px;max-height:none;inset:0 auto auto 10%;margin:0;overflow:clip'),
    async observe(page) {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await resize(page,844,280);
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => {
        const el = document.activeElement, r = el.getBoundingClientRect();
        return { label:el.textContent, top:r.top, bottom:r.bottom, viewportHeight:innerHeight,
          hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.textContent ?? null };
      });
      await page.keyboard.press('Enter');
      const result = await page.locator('output').innerText();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Tab');
      return { focused, result };
    },
    accept: o => o.focused.hit === 'Approve €180' && o.result === 'Approved €180',
  },
  {
    id: 'RWD-010', task: 'Refresh the empty Arabic shipment list at 320px and read the complete tracking code next to the parcel image.',
    good:shipment('anywhere'), bad:shipment('normal'),
    async observe(page) {
      await resize(page,320);
      const initial = await page.locator('main').innerText();
      await page.locator('button').click();
      return page.evaluate(initial => {
        const code = document.querySelector('bdi');
        const range = document.createRange();
        range.selectNodeContents(code);
        return { initial, tracking:code.textContent, available:code.clientWidth, content:code.scrollWidth,
          lines:range.getClientRects().length, thumbnail:document.querySelector('img').naturalWidth };
      },initial);
    },
    accept: o => o.thumbnail > 0 && o.available > 0 && o.content <= o.available,
  },
];
