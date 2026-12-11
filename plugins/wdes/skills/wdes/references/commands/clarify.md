# Interface copy, labels and recovery messages

Follow the action from its visible label through its handler to the next screen or response. Identify the affected object, who can act, what persists and whether a mistake can be undone. Match the product glossary, tone and locale. UX-002, UX-003.

## Write for the decision at hand

- **Before activation.** Replace “Continue” with “Review order” when another step precedes purchase. Use “Place order” at the actual commitment. In a destructive dialog, state the affected object and scope, then give the safe and destructive actions distinct names. UX-007.
- **While entering data.** Put the field name in a persistent label. Show constraints before submission when users can prevent a mistake. If the product enforces a 5 MB limit, “Choose a file under 5 MB” is accurate only when the limit is exclusive. Check the boundary. UX-006, UX-012.
- **After a failure.** Separate invalid input from unavailable service. “We couldn’t save your changes. Try again.” is appropriate when failure is confirmed and retry is safe. Use `harden` for an uncertain result. UX-005.
- **During translation.** Preserve interpolation, plural forms, legal text and terminology. Avoid assembling a sentence from independently translated fragments. ENG-005.

## Read the result in the product

Trigger each changed state. Compare visible wording and accessible names, inspect error associations and listen for duplicate status announcements where possible. Test long translations in buttons and dialogs. Present the changed strings alongside the actual outcomes. A11Y-012, A11Y-013, UI-014.
