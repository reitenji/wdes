# Turn repeated patterns into reusable components

Compare real instances side by side. Record each caller, variation, state owner, keyboard contract and current token or primitive. Look for decisions that change together. Similar pixels alone provide weak evidence for a shared component. ENG-001, ENG-006.

## Choose the narrowest useful boundary

| Shared decision | Candidate |
|---|---|
| A recurring visual role across unrelated controls | Reuse a semantic token or existing style utility. |
| One control with a legitimate alternate treatment | Extend its existing variant API where compatible. |
| A stable structure with the same interaction contract | Compose a small component from current primitives. |
| Similar layout with different focus, validation or permission behavior | Share the layout if useful and keep behavior with each owner. |

For example, shipping and billing forms might share a field wrapper for label, hint, error and control association. Keep address validation and saved-address selection with their callers. Preserve unique IDs when both forms render together. A11Y-001, A11Y-012.

## Migrate and check

1. Inspect exports, consumer imports, public props, event payloads, focus handling and theme usage. Preserve existing APIs and identify callers outside scope. ENG-004, ENG-014.
2. Migrate one representative caller and the most different authorized caller. If the API needs a flag per screen, narrow the abstraction. Avoid creating a parallel token system. ENG-002, ENG-007, TOK-003.
3. Compare rendered states before and after with long labels, both forms mounted and a validation failure. Toggle themes, tab through, submit and compare payloads. Run relevant build and component tests. List migrated and untouched consumers. ENG-011, ENG-012.
