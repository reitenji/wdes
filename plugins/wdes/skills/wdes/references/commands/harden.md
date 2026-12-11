# Empty, error, loading and localized states

Map the target operation, valid inputs, permissions, current error model and recovery path. Use a disposable fixture for interrupted or failed submissions.

1. Reproduce slow, empty, denied, invalid and failed responses where applicable. Distinguish an empty collection from a filtered result or a request error. UX-009, ENG-008.
2. Follow the existing request lifecycle. Prevent duplicate submissions, keep valid input where safe and make retry available when supported. Respect authorization and server-side validation contracts. UX-004, UX-005, ENG-005.
3. Use field associations for input errors and an announced status for asynchronous results. Keep focus on a useful control throughout recovery. A11Y-012, A11Y-013.

Submit twice under delay, retry after a simulated failure and reopen the result. Compare request count, payload and persisted state with the expected outcome. Report which cases you reproduced and any recovery path you could not exercise. UX-016.
