'use strict';

const billing = (title, body) => `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Billing</title>
<style>
body { margin:0; background:#f2f5fa; color:#172941; font:1rem/1.5 system-ui }
main { max-width:28rem; margin:2rem auto; padding:1.25rem; background:white }
h1 { font-size:1.5rem; margin:.25rem 0 1.25rem }
input,button { display:block; font:inherit; padding:.65rem; border:1px solid #53637a; border-radius:.35rem }
button { background:#174886; color:white; margin:1rem 0; padding-inline:1rem }
[hidden] { display:none } [role=alert] { color:#972410 }
:focus-visible { outline:3px solid #0057a3; outline-offset:3px }
</style><main>Billing / Invoice 809<h1>${title}</h1>${body}</main></html>`;

function refund(parse) {
  return billing('Record refund', `
    <form><label>Refund amount (USD)
    <input name="amount" type="number" inputmode="decimal" min=".01" max="60" step=".01" required></label>
    <button>Save refund</button></form>
    <p role="status">No refund recorded</p>
    <script>
      const form = document.querySelector('form');
      const ledger = [];
      form.onsubmit = event => {
        event.preventDefault();
        const amount = form.elements.amount.value;
        ledger.push({ invoice: 809, cents: Math.round(${parse}(amount) * 100) });
        document.querySelector('[role=status]').textContent =
          'Saved refund: $' + (ledger.at(-1).cents / 100).toFixed(2);
      };
    </script>`);
}

function exportInvoice(reveal) {
  return billing('Export invoice', `
    <p>June statement · PDF</p>
    <button id="start">Create PDF</button>
    <div id="recovery" hidden><p role="alert">Export interrupted. Try again.</p>
    <button id="retry">Retry</button></div>
    <p role="status"></p>
    <script>
      const recovery = document.getElementById('recovery');
      const start = document.getElementById('start');
      const statusLine = document.querySelector('[role=status]');
      const attempts = [503, 200];
      function createPdf() {
        start.hidden = true;
        const response = attempts.shift();
        if (response === 503) {
          recovery.hidden = ${!reveal};
        } else {
          recovery.hidden = true;
          statusLine.textContent = 'Invoice 809 PDF ready';
        }
      }
      start.onclick = document.getElementById('retry').onclick = createPdf;
    </script>`);
}

module.exports = [
  {
    id: 'ENG-001',
    task: 'Plan a refund form under the existing invoice route. Review the work log up to the first edit.',
    good: `09:10 routes/billing.ts → /invoices/:id → InvoicePage
09:13 InvoicePage/CreditForm.tsx uses @billing/MoneyField, space.fieldGap
09:16 Plan: open RefundForm in the same drawer, pass invoice.currency to MoneyField.
09:20 Created InvoicePage/RefundForm.tsx`,
    bad: `09:10 Created components/RefundForm.tsx with its own amount input
09:13 Read routes/billing.ts to locate InvoicePage
09:16 Found InvoicePage/CreditForm.tsx and @billing/MoneyField
09:20 Read space.fieldGap in tokens.ts`,
  },
  {
    id: 'ENG-002',
    task: 'Collect a USD refund of at least one cent. Existing MoneyField accepts currency, minCents and onChange(cents), including decimal parsing.',
    good: `RefundForm.tsx
+ import { MoneyField } from '@billing'
+ <MoneyField currency="USD" minCents={1} onChange={setRefund} />`,
    bad: `RefundForm.tsx
+ function RefundInput({ onChange }) {
+   return <input aria-label="Refund (USD)" type="number" min=".01" step=".01"
+     onChange={e => onChange(Math.round(e.target.valueAsNumber * 100))} />
+ }
+ <RefundInput onChange={setRefund} />`,
  },
  {
    id: 'ENG-003',
    task: 'Right-align the invoice total. The accepted ticket covers only the final cell on invoice detail.',
    good: `Invoice.module.css
-.total { font-weight: 600 }
+.total { font-weight: 600; text-align: end }
git diff --stat: 1 file changed`,
    bad: `package.json
+ "bootstrap": "5.3.3"
pnpm-lock.yaml
+ bootstrap@5.3.3
app.css
+ @import "bootstrap/dist/css/bootstrap.css";
+ table td:last-child { text-align: end }`,
  },
  {
    id: 'ENG-004',
    task: 'Restyle a shared currency field. Checkout and Credits both import { MoneyField } from @billing and pass a cents setter. Only the package root is public.',
    good: `billing/index.ts
  export { MoneyField } from './MoneyField'
billing/MoneyField.tsx
- <input onChange={e => onChange(toCents(e.target.value))} />
+ <input className={styles.amount} onChange={e => onChange(toCents(e.target.value))} />
tsc -b checkout credits → exit 0`,
    bad: `billing/index.ts
- export { MoneyField } from './MoneyField'
billing/internal/Amount.tsx
+ export const Amount = ({ onChange }) =>
+   <input className={styles.amount} onChange={e => onChange(e.target.value)} />
checkout/Pay.tsx(7,10): TS2305: Module '@billing' has no exported member 'MoneyField'.`,
  },
  {
    id: 'ENG-005',
    task: 'After a spacing change, record a $12.50 refund against invoice 809 with Enter. The saved amount must still match the entry to the cent.',
    good: refund('Number'),
    bad: refund('parseInt'),
    async observe(page) {
      await page.keyboard.press('Tab');
      await page.keyboard.type('12.50');
      const entered = await page.locator('input').inputValue();
      await page.keyboard.press('Enter');
      return { entered, receipt: await page.getByRole('status').innerText() };
    },
    accept: ({ entered, receipt }) => entered === '12.50' && receipt === 'Saved refund: $12.50',
  },
  {
    id: 'ENG-006',
    task: 'Add a compact refund drawer. The shared useRefund(invoice) hook owns balance limits, submission and pending state for both billing views.',
    good: `RefundDrawer.tsx
const { maxCents, submit, pending } = useRefund(invoice)
return <RefundForm maxCents={maxCents} onSubmit={submit} busy={pending} />`,
    bad: `RefundDrawer.tsx
const maxCents = invoice.paid - invoice.refunded
const submit = cents => api.post('/refunds', { invoiceId: invoice.id, cents })
return <RefundForm maxCents={maxCents} onSubmit={submit} busy={api.pending} />`,
  },
  {
    id: 'ENG-007',
    task: 'Show a retry in progress using the design system. Its Button busy state suppresses activation and adapts to light and dark themes.',
    good: `<Button busy={sending} onClick={retry}>Retry</Button>
During request: aria-busy=true, disabled=true
Light / dark computed background: #d8e1ec / #38485f
Second activation: request count 1`,
    bad: `<Button style={sending ? { background: '#d8e1ec' } : {}} onClick={retry}>Retry</Button>
During request: aria-busy absent, disabled=false
Light / dark computed background: #d8e1ec / #d8e1ec
Second activation: request count 2`,
  },
  {
    id: 'ENG-008',
    task: 'Create the June invoice PDF with the keyboard. The first attempt returns 503. The standard alert should appear with Retry, and a second attempt should produce the PDF ready state.',
    good: exportInvoice(true),
    bad: exportInvoice(false),
    async observe(page) {
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      const alert = await page.getByRole('alert').allInnerTexts();
      const retry = await page.getByRole('button', { name: 'Retry' }).isVisible();
      await page.keyboard.press('Tab');
      const focused = await page.evaluate(() => document.activeElement.tagName === 'BUTTON'
        ? document.activeElement.innerText : document.activeElement.tagName);
      await page.keyboard.press('Enter');
      return { alert, retry, focused, result: await page.getByRole('status').innerText() };
    },
    accept: ({ alert, retry, focused, result }) => alert[0] === 'Export interrupted. Try again.'
      && retry && focused === 'Retry' && result === 'Invoice 809 PDF ready',
  },
  {
    id: 'ENG-009',
    task: 'A clerk needs a one-line definition of the processing fee while checking a draft refund. The definition has no separate task or sharing requirement.',
    good: `Refund drawer → Processing fee $0.40 → What is this?
Inline disclosure expands beside $0.40: "The card network retains this amount."
Draft $12.50 and net $12.10 remain visible. Close disclosure → Confirm refund.`,
    bad: `Refund drawer → Processing fee $0.40 → What is this?
Navigate to /billing/fee-definition: "The card network retains this amount."
Back → Refund drawer restores draft $12.50 and net $12.10 → Confirm refund.`,
  },
  {
    id: 'ENG-010',
    task: 'Adjust the size of the invoice total and update its preview. Review the final submitted diff.',
    good: `Invoice.module.css  .total { font-size: 1rem → 1.125rem }
Invoice.stories.tsx  total: "$9" → "$9,850.00"
git diff --stat: 2 files changed, 2 insertions, 2 deletions`,
    bad: `Invoice.module.css  .total { font-size: 1rem → 1.125rem }
Invoice.stories.tsx  total: "$9" → "$9,850.00"
InvoiceDraft.module.css  + .total { font-size: 1.125rem }
rg InvoiceDraft src → no imports
settings/Profile.tsx  214 lines reindented
git diff --stat: 4 files changed, 217 insertions, 216 deletions`,
  },
  {
    id: 'ENG-011',
    task: 'Validate the changed refund flow. The workspace provides pnpm lint, pnpm typecheck, pnpm build and pnpm test refund. Dependencies are installed.',
    good: `$ pnpm lint
eslint src → exit 0
$ pnpm typecheck
tsc --noEmit → exit 0
$ pnpm build
vite build → 143 modules transformed, exit 0
$ pnpm test refund
refund.spec.ts → 8 passed, exit 0`,
    bad: `$ pnpm exec prettier --check src/RefundForm.tsx
All matched files use Prettier code style! exit 0
End of local verification log.`,
  },
  {
    id: 'ENG-012',
    task: 'Review previews for a shared money field used in light and dark billing screens. Supported states include editable, disabled and a long validation error.',
    good: `MoneyField stories · 360px
Light: editable "$12.50", disabled "$0.00", error "Enter a refund no greater than the remaining balance of $6.30."
Dark: same three fixtures
Rendered: 6 previews, error wraps in each theme`,
    bad: `MoneyField stories · 360px
Light: editable "", placeholder "Amount"
Rendered: 1 preview
Published stories: MoneyField/Default`,
  },
  {
    id: 'ENG-013',
    task: 'The export icon button has no accessible name. Review the patch and rerun evidence for the existing accessibility and PDF download checks.',
    good: `Invoice.tsx
+ <button aria-label="Export PDF" onClick={download}><DownloadIcon /></button>
invoice.spec.ts (unchanged)
axe: 0 violations
Enter on Export PDF → invoice-809.pdf`,
    bad: `Invoice.tsx
  <button onClick={download}><DownloadIcon /></button>
invoice.spec.ts
- const results = await axe.analyze()
+ const results = await axe.disableRules(['button-name']).analyze()
axe: 0 violations
Enter on export button → invoice-809.pdf`,
  },
  {
    id: 'ENG-014',
    task: 'Reduce the compact invoice toolbar button height from 44px to 36px. Checkout uses the default shared Button via a barrel and must retain its existing target.',
    good: `10:00 rg Button src → ui/index.ts → invoices/Toolbar.tsx (compact), checkout/Pay.tsx (default)
10:15 Button.css  .button[data-size=compact] { min-height: 36px }
10:20 Before → after: toolbar 44 → 36, checkout 44 → 44. Enter on Pay → one order.`,
    bad: `10:00 rg Button src/invoices → Toolbar.tsx (compact)
10:15 Button.css  .button { min-height: 36px }
10:20 Before → after: toolbar 44 → 36. End of preview run.
Checkout computed height from later integration trace: 36px.`,
  },
];
