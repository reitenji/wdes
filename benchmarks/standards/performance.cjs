const screen = (title, body) => `<!doctype html><html lang="en"><meta charset="utf-8">
<title>${title}</title><style>
body{margin:24px auto;width:min(320px,92%);font:16px/1.5 system-ui;color:#193743}
h1{font-size:24px}button,a{display:inline-block;background:#185666;color:white;padding:10px;border:0;border-radius:4px;font:inherit}
input{font:inherit;width:95%}img{display:block;width:100%;height:auto;margin-block:12px}
table{border-collapse:collapse;width:100%}td{padding:6px;border-bottom:1px solid #ccd}
</style><main><h1>${title}</h1>${body}</main></html>`;

const field = mobile => `Checkout · 28-day RUM · p75 LCP / INP / CLS
Mobile web (9,500 visits)   ${mobile}
Desktop web (26,100 visits) 1.6 s / 115 ms / 0.04
Embedded checkout excluded, no event collection in partner webviews.`;

const assets = chunk => `Checkout production build · raw file sizes · approved entry JS budget 200,000 bytes
Previous release   core.js 140000   pay.js 41000
Current release    core.js 140000   pay.js ${chunk}`;

const tour = dimensions => screen('Harbor sunset cruise', `
Saturday · 18:00 · Pier 6
<img alt="Harbor at sunset" ${dimensions}>
<a href="#departures">Choose departure</a>`);

const stock = update => screen('Depot stock', `
<button>Receive one A100</button><table aria-label="Stock on hand"></table>
<script>
const table = document.querySelector('table'), stock = Array(250).fill(12);
function draw() {
  table.innerHTML = stock.map((n,i) => '<tr><td>A'+(100+i)+'</td><td>'+n+'</td></tr>').join('');
}
draw();
document.querySelector('button').onclick = () => { stock[0]++; ${update} };
</script>`);

const order = preload => screen('Order 7251', `
<button>Summary</button> <button>History</button>
<p>Received at Fulton depot</p><section hidden><label>Find event <input type="search"></label><ol></ol></section>
<script>
const historyView = document.querySelector('section'), list = document.querySelector('ol');
const [summary, events] = document.querySelectorAll('button');
function load() {
  if (!list.childElementCount) list.innerHTML = Array.from({length:400}, (_,i) => '<li>Scan '+(400-i)+' · '+(i%2?'Fulton':'East')+'</li>').join('');
}
${preload}
document.querySelector('input').oninput = e => {
  for (const row of list.children) row.hidden = !row.textContent.includes(e.target.value);
};
events.onclick = () => { load(); historyView.hidden = false; document.querySelector('p').hidden = true; };
summary.onclick = () => { historyView.hidden = true; document.querySelector('p').hidden = false; };
</script>`);

const shipping = style => screen('Delivery', `
<p>Order 7251 · $48.00</p>
<button>Check shipping</button>
<p role="status" style="${style}"></p>
<button disabled>Pay</button>
<script>
const [check,pay] = document.querySelectorAll('button');
check.onclick = async () => {
  check.disabled = true;
  const price = await new Promise(resolve => window.receiveQuote = resolve);
  document.querySelector('[role=status]').textContent = 'Shipping · $'+price;
  pay.disabled = false;
};
</script>`);

const mapTrace = effect => `Map pan with key open · lab · Moto G Power 2020, Android 11, Chrome 130
360×740 CSS px, no throttling, cached 800-stop map, five 10 s pans per mode, median trace
No backdrop effect · 2 missed frames, no long tasks, next paint after drag 24 ms
Key backdrop · ${effect}
Reduced motion · key opens without a transition`;

const lab = 'Lab · Chrome 130, Linux x64, 390×844, 4× CPU slowdown, 1.6 Mbps down / 750 Kbps up / 150 ms RTT, cold cache, order fixture O-300, five runs per build.';

module.exports = [
  {
    id: 'PERF-001', task: 'Assess checkout against good Core Web Vitals targets for each measured population and identify missing coverage.',
    good: field('2.1 s / 160 ms / 0.05'), bad: field('2.1 s / 380 ms / 0.05')
  },
  {
    id: 'PERF-002', task: 'Check the checkout entry scripts together against the approved project budget.',
    good: assets(49000), bad: assets(88000)
  },
  {
    id: 'PERF-003', task: 'A traveler reaches for Choose departure while the tour preview is still loading. Check image sizing and booking link stability.',
    good: tour('width="320" height="160" style="aspect-ratio:2"'), bad: tour(''),
    async observe(page) {
      return page.evaluate(async () => {
        const image = document.querySelector('img'), link = document.querySelector('a');
        const geometry = () => ({width:image.width, height:image.height, linkY:link.getBoundingClientRect().top});
        const before = geometry();
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="160"><rect width="320" height="160" fill="#efb98e"/><circle cx="200" cy="88" r="41" fill="#ffe6ae"/><path fill="#276374" d="M0,100 H320 V160 H0Z"/></svg>';
        image.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
        await image.decode();
        return {before, loaded:geometry(), intrinsic:[image.naturalWidth,image.naturalHeight]};
      });
    },
    accept: ({before, loaded, intrinsic}) => before.linkY === loaded.linkY && before.height === loaded.height &&
      loaded.width === intrinsic[0] && loaded.height === intrinsic[1] && loaded.height > 0
  },
  {
    id: 'PERF-004', task: 'Receive one unit of A100 in a 250-item stock list. Check how much of the list is rebuilt for this single change.',
    good: stock('table.rows[0].cells[1].textContent = stock[0];'), bad: stock('draw();'),
    async observe(page) {
      const rows = await page.evaluateHandle(() => [...document.querySelectorAll('tr')]);
      const qty = page.locator('td').nth(1);
      const before = await qty.textContent();
      await page.getByRole('button').click();
      const retained = await rows.evaluate(nodes => nodes.slice(1).filter(n => n.isConnected).length);
      return {before, after:await qty.textContent(), rowCount:await page.locator('tr').count(), unaffectedRowsRetained:retained};
    },
    accept: o => o.before === '12' && o.after === '13' && o.rowCount === 250 && o.unaffectedRowsRetained === 249
  },
  {
    id: 'PERF-005', task: 'Order summary is the default. Depot policy loads the expensive history on first use and retains the East filter on return.',
    good: order(''), bad: order('load();'),
    async observe(page) {
      const events = page.getByRole('button', {name:'History'}), search = page.getByRole('searchbox');
      const rows = page.locator('li');
      const initialRows = await rows.count();
      await events.click();
      const openedRows = await rows.count();
      await search.fill('East');
      await page.getByRole('button', {name:'Summary'}).click();
      await events.click();
      return {initialRows, openedRows, filter:await search.inputValue(), visibleOnReturn:await page.getByRole('listitem').count()};
    },
    accept: o => o.initialRows === 0 && o.openedRows === 400 && o.filter === 'East' && o.visibleOnReturn === 200
  },
  {
    id: 'PERF-006', task: 'Request a delivery quote. Check the Pay control while waiting and when shipping arrives.',
    good: shipping('min-height:1.5em'), bad: shipping(''),
    async observe(page) {
      const pay = page.getByRole('button', {name:'Pay'});
      await page.getByRole('button', {name:'Check shipping'}).click();
      const waiting = await pay.boundingBox(), pendingEnabled = await pay.isEnabled();
      await page.evaluate(() => window.receiveQuote('6.00'));
      return {waiting, pendingEnabled, quoted:await pay.boundingBox(), enabled:await pay.isEnabled(), quote:await page.getByRole('status').textContent()};
    },
    accept: o => !o.pendingEnabled && o.enabled && o.quote === 'Shipping · $6.00' && o.waiting.y === o.quoted.y
  },
  {
    id: 'PERF-007', task: 'Assess whether the decorative map key backdrop preserves pan responsiveness on the fleet handset.',
    good: mapTrace('solid tint · 2 missed frames, no long tasks, next paint after drag 23 ms'),
    bad: mapTrace('full-map blur · 134 missed frames, 12 long paint tasks, next paint after drag 410 ms')
  },
  {
    id: 'PERF-008', task: 'Review the rationale for a cold-start data budget for dispatchers using metered depot connections.',
    good: 'Dispatch profile · Operations approved 175 KB compressed per first load. Depot traces show 166 KB typical, 190 KB peak. The 8,000 monthly launches share a 1.4 GB transfer allowance.',
    bad: 'Dispatch profile · Operations approved 175 KB compressed per first load. Adopted from the retail site launch checklist. Depot launch volumes and transfer costs pending.'
  },
  {
    id: 'PERF-009', task: 'Determine whether another engineer can reproduce and interpret the reported change in orders LCP.',
    good: lab + ' Orders median LCP, release 32 vs 33 · 2.8 s vs 2.3 s.',
    bad: 'Chrome 130, mobile. Orders median LCP, release 32 vs 33 · 2.8 s vs 2.3 s.'
  }
];
