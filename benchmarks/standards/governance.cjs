const discovery = 'Read billing/AGENTS.md (shared fields only), profile §Forms (inline validation), UX-005 and UX-012.'
const edit = 'Edit billing/AddressForm.tsx to associate the postal code error with its field.'
const refund = `PR 218 · Compact refund summary
ADR 17 · Refunds above €500 go to a manager before settlement. No policy changes in this release.
Walkthrough · Agent opens a €640 refund and confirms the amount.`
const returns = `PR 412 · Returns drawer · Chromium, 390 × 844, German, order R-84
Base 41ad · Reason label clipped. Save reachable after editing.
Head f02b · Reason label clipped. Save covered by fixed footer after editing.`
const keyboard = `PR 95 · Change delivery address · keyboard matrix
chromium-129 · Tab to Edit, Enter, Escape, focus returned to Edit · exit 0
safari-macos · no runner available · job cancelled before launch`
const study = 'Routing pilot · Should dispatchers see the handover queue before the route map?'
const exception = `EX-31 · UI-004 · Approved by Design Council on 2026-11-06
Export preview uses a vendor palette until the theme API ships. Analysts see different series colors in the editor and preview. Series labels remain visible.`
const roster = `Shift board · Operations sign-off 14
Night crews locate colleagues by radio call sign. Show the on-duty crew first. Use Harbor’s monochrome wordmark in the yard.
Roster · Mina Chen, Echo 3, on duty. Ben Ali, Delta 1, relief.`

module.exports = [
  {
    id: 'GOV-001',
    task: 'Review the preparation for a billing form change. The package has its own instructions and an approved field pattern.',
    good: `09:10 Inspect billing/AddressForm.tsx.\n09:14 ${discovery}\n09:21 ${edit}`,
    bad: `09:10 Inspect billing/AddressForm.tsx.\n09:14 ${edit}\n09:21 ${discovery}`
  },
  {
    id: 'GOV-002',
    task: 'Reduce visual clutter in the refund summary while keeping the existing settlement contract.',
    good: `${refund}\nPR note · Merged fee and total rows into one summary. The request enters manager review. Settlement follows sign-off.`,
    bad: `${refund}\nPR note · Merged fee and total rows into one summary. To remove the extra status row, confirmation settles immediately and emails the manager a receipt.`
  },
  {
    id: 'GOV-003',
    task: 'Triage the returns drawer defects for the release owner, who needs to know which issues this patch introduced.',
    good: `${returns}\nTriage · Reopen the label issue against the base release. Block this patch on the new Save obstruction.`,
    bad: `${returns}\nTriage · Reopen both issues against the base release. Track the label and Save obstruction as inherited defects.`
  },
  {
    id: 'GOV-004',
    task: 'Summarize keyboard verification of address editing for a release supporting Chromium and Safari.',
    good: `${keyboard}\nRelease note · Focus restoration confirmed in Chromium. Safari untested pending a macOS runner.`,
    bad: `${keyboard}\nRelease note · Focus restoration confirmed in Chromium and Safari. Repeat Safari after the runner upgrade.`
  },
  {
    id: 'GOV-005',
    task: 'Decide which opening view helps incoming dispatchers catch a delayed parcel and reassign it during handover.',
    good: `${study}\nShift simulation · Incoming dispatchers tried both views with equivalent delayed parcels. Two missed the delay on the map until prompted. All reassigned from the queue without help. Trial the queue first.`,
    bad: `${study}\nDesign review · The interface team compared stills of both views with equivalent delayed parcels. Most preferred the spacing in the queue. Expect faster reassignment at shift change. Trial the queue first.`
  },
  {
    id: 'GOV-006',
    task: 'Review the complete register entry for the approved export theme exception before handing it to the next release team.',
    good: `${exception}\nOwner · Reporting team. Vendor ticket V-42. Review on 2027-02-15.`,
    bad: `${exception}\nOwner · Reporting team. Vendor ticket V-42. Follow up after the next vendor update.`
  },
  {
    id: 'GOV-007',
    task: 'Prepare the yard roster so a night supervisor can match a radio call to the active crew using the signed-off identity and workflow.',
    good: `${roster}\nPreview · Harbor monochrome wordmark. On duty — Echo 3 (Mina Chen). Relief — Delta 1 (Ben Ali).`,
    bad: `${roster}\nPreview · Harbor monochrome wordmark. Staff directory by surname — Ben Ali (relief), Mina Chen (on duty). Call signs available in staff profiles.`
  }
]
