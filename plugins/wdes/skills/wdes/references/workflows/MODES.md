# Applying WDES to product work

| Request | First outcome | Project edits |
|---|---|---|
| init | Identify applicable instructions, UI owners, existing patterns and test capabilities | Save a profile only on request |
| plan | Turn a real task into acceptance checks with a known starting state | None |
| rule | Explain an applicable requirement, its basis and a test | None |
| audit | Reproduce and prioritize defects with evidence | None |
| fix | Correct an authorized issue in its owning scope and rerun the relevant check | Scoped to the request |
| verify | Compare observed results with the baseline and report remaining risks | None |

These are assistant intents. The CLI has separate commands for collecting evidence. A visual review can identify an obstructed control or a missing state without judging brand taste.

For example, given “Review the payment step on mobile”, find the approved payment flow and use a safe fixture. Test whether the total and primary action are exposed, what happens during a delayed response, and how a failed payment can be retried. Do not submit real payments. If only source is available, list exactly which observations need a browser.
