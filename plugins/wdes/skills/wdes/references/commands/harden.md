# Empty, error, loading and localized states

Map the operation from first render through submission, response and return navigation. Read the request contract and permission model. Exercise failures with a disposable fixture. Identify what the client knows at each point before choosing a recovery action. ENG-005, ENG-008.

## Separate states with different next steps

| Observed state | Render and exercise |
|---|---|
| Collection empty | Offer a first action only to a role allowed to take it. See `onboard`. |
| Nothing matches | Keep filters visible and offer to clear them. Preserve the underlying collection. |
| Slow refresh | Retain useful results when safe. Mark stale data and prevent older responses from overwriting newer results. |
| Invalid submission | Keep safe values and associate each correction with its field. |
| Access denied | Remove restricted content and give the established route to request access, if available. |
| Result unknown | Check operation status through the existing contract before offering a retry that could duplicate work. |

For example, a timeout after placing an order can mean that the order exists. Avoid promising failure or offering a second purchase until the result is known. Escalate a missing recovery contract. UX-004, UX-005, UX-009, UX-016.

## Try to break the recovery

Delay the response, activate twice, change filters during loading and simulate a dropped connection. Compare request count, payload and final persisted state. Render the longest localized error and an unbroken identifier. Verify a reachable recovery control, visible focus and an announced result without repeated alerts. Record untested transitions. RWD-010, A11Y-012, A11Y-013.
