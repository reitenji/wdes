# Learn from a blind comparison

Run [Compare](COMPARE.md) with `--blind` on two to four local designs. Use identical content, assets, tasks and viewport sizes. Make one report and give each reviewer a copy. Each new review shuffles the designs. The HTML keeps the names in its source. Reviewers may recognize designs or inspect the source.

Ask reviewers to score typography, visual character, task clarity and overall preference independently. A tie means equal preference. Skip a criterion without enough evidence. Download the JSON after locking the initial ratings. A later revision contains a complete second set of answers. If both exports exist, use the intended revision alone.

## Read the evidence

```sh
wdes-native feedback r1.json r2.json --out preferences.html
```

Use a new output file or omit `--out` for JSON alone. Add `--lang tr` for a Turkish summary. Read only exports supplied for this purpose. Each input is a [receipt](COMPARE.md#receipt-format) of at most 64 KiB from the same report. The command reads no browser storage. The separate multi-page experiment backup requires its original viewer.

- Two designs use the existing `wdes.blind.v1` receipts and `wdes.feedback.v1` summary. The fields `source1` and `source2` follow the input files, while `left` and `right` follow A and B. Keep first-screen and full-page runs separate. A v1 report ID cannot distinguish those modes when the images match.
- Three or four designs use `wdes.blind.v2` and `wdes.feedback.v2`. Each criterion’s `bySource` array follows the input files. The `byPosition` array follows the displayed letters. In `presentations`, an order of `[3,1,2]` means A showed the third source, B the first and C the second. A vote for C then counts toward the second design. The `firstScreen` field identifies the capture mode.

- Match the report ID, capture fingerprints, original source numbers, labels and viewport order. A mismatch stops aggregation. Repeated identical receipts count once. Conflicting records with the same receipt ID fail. An export can be copied, edited or regenerated. Counts do not establish independent people or authenticity.
- Report raw counts for each criterion. Keep skips and ties visible. Read overall as its own vote. Separate later answers, automated measurements, model judgments and human preferences. Keep human judgments and AI judgments in separate input groups. Preserve results even when they disagree with a target.
- Inspect position counts and how often each design appeared first. A single order leaves position and design confounded. Review subgroups by page purpose and production session. Never treat multiple raters on the same design as additional test pages.
- Share only with permission. Both the JSON and HTML summaries include source labels and capture fingerprints. The original report can show private page content.

## Turn a preference into a trial

Read the ballot's mapping before interpreting a letter. Use the same questions for people and automated reviewers. A vote for character concerns the whole design. A repeated motif alone cannot settle it. Ask which design makes the actual next step clearer, then record overall preference separately. A tie or skip is useful evidence.

For a model comparison, hide names, source paths, tool output, previous results and the expected winner. Give fresh sessions the same brief and matched views in opposite orders. Map votes back to designs. Report disagreements, including order-sensitive choices, without inventing a tie-breaker. Repeating one model checks consistency within that model. It does not supply additional human votes. Keep behavioral checks, model opinions and human choices in separate columns.

Check what evidence each reviewer actually saw. A full-page image can show an action below the fold or place a sticky footer across content. For a claim about immediate visibility, use a separate [first-screen comparison](COMPARE.md#collect-blind-preferences) at the same dimensions. For a claim about a changed selection, inspect that state. Keep each result with its view and disclose when a follow-up question arose after seeing the first votes.

When someone prefers a different version, preserve that preference and separate it from your explanation. Name one visible difference, predict how it might affect a specific action and test just that relationship. For example, move a condition next to the choice while keeping the original type and palette. Compare again on a fresh task. Never infer a permanent style preference or update project memory from a single ballot.

## Make a better candidate

Compare disagreements in both directions. Trace the task on each page. Look for a comparable example that contradicts a design hypothesis. Change one relationship, check the same content, keyboard sequence, states, narrow screens and large text, then run a new comparison. Label revised pages as follow-ups. Keep original votes attached to their original pair.

To estimate general performance, set aside fresh tasks before tuning. Balance designers, page categories and time budgets across methods. Use independent reviewers, rotate presentation order and freeze the tasks and decision rules before showing results. State which controls were actually used. One person's preferences can guide their design without establishing a universal ranking.
