# Learn from a blind comparison

Run [Compare](COMPARE.md) with `--blind` on exactly two local pages. Use identical content, assets, tasks and viewport sizes. Make one report and share copies with reviewers. Each browser randomizes A and B. The HTML keeps both names in its source. This is a convenience for reviewers, with no protection against inspecting the source or recognizing a design.

Ask reviewers to score typography, visual character, task clarity and overall preference independently. A tie means equal preference. Skip a criterion without enough evidence. Download the JSON after locking the initial ratings. A later revision contains a complete second set of answers. If both exports exist, use the intended revision alone.

## Read the evidence

```sh
wdes-native feedback r1.json r2.json --out preferences.html
```

Use a new output file or omit `--out` for JSON alone. Read only exports supplied for this purpose. Each input is a `wdes.blind.v1` JSON file of at most 64 KiB from the same report. This command reads no browser profile or storage. It does not ingest the separate multi-page experiment backup format.

- Match the report ID, capture fingerprints, original source numbers, labels and viewport order. A mismatch stops aggregation. Repeated identical receipts count once. Conflicting records with the same receipt ID fail. An export can be copied, edited or regenerated. Counts do not establish independent people or authenticity.
- Report raw counts for each criterion. Keep skips and ties visible. Read overall as its own vote. Separate later answers, automated measurements, model judgments and human preferences. Keep human judgments and AI judgments in separate input groups. Preserve results even when they disagree with a target.
- Inspect A/B counts and how often each design appeared first. A single order leaves position and design confounded. Review subgroups by page purpose and production session. Never treat multiple raters on the same design as additional test pages.
- Share only with permission. Summaries include source labels and capture fingerprints. The original report can show private page content.

## Make a better candidate

Compare disagreements in both directions. Trace the task on each page. Look for a comparable example that contradicts a design hypothesis. Change one relationship, check the same content, keyboard sequence, states, narrow screens and large text, then run a new comparison. Label revised pages as follow-ups. Keep original votes attached to their original pair.

To estimate general performance, set aside fresh tasks before tuning. Balance designers, page categories and time budgets across methods. Use independent reviewers, rotate presentation order and freeze the tasks and decision rules before showing results. State which controls were actually used. One person's preferences can guide their design without establishing a universal ranking.
