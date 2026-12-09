# UX and interaction patterns

| ID | Level | Rule | Verification | Basis |
|---|---|---|---|---|
| UX-001 | SHOULD | Structure navigation around users' tasks and mental models, not merely the data model. | Task walkthrough; inspect information architecture. | NN/G UX |
| UX-002 | MUST | Make links navigate and buttons perform actions unless an established semantic pattern specifies otherwise. Controls must do what their labels promise. | Exercise each changed interaction and inspect semantics. | APG; WDES policy |
| UX-003 | SHOULD | Use recognizable product terminology and consistent labels for identical operations. | Compare labels across relevant workflows. | NN/G UX |
| UX-004 | MUST | Expose appropriate feedback for pending, success and failure states of consequential operations. Avoid accidental duplicate submission. | Exercise slow, failed and successful requests. | NN/G UX; WDES policy |
| UX-005 | MUST | Provide recovery from errors; preserve valid user-entered data where safe and possible. Associate validation messages with affected fields. | Test invalid input, server errors and retry. | NN/G UX; WCAG 3.3.1–3.3.3 as applicable |
| UX-006 | SHOULD | Prevent predictable errors through sensible constraints, affordances and clear requirements. Avoid ambiguous labels or unnecessary choices. | Test invalid and boundary inputs. | NN/G UX |
| UX-007 | MUST | Use a risk-appropriate safeguard for irreversible or high-impact operations (e.g. confirmation, preview, undo or reversibility). Meet applicable WCAG error-prevention criteria. | Exercise destructive and critical actions. | WCAG 3.3.4; WDES policy |
| UX-008 | SHOULD | Avoid unnecessary confirmation dialogs and modal steps for routine reversible actions. | Review flow friction and reversibility. | NN/G UX; WDES policy |
| UX-009 | MUST | Support relevant empty, loading, error, populated and permission-limited states. Distinguish no results from no data and from failure. | Render applicable states and inspect recovery. | WDES policy |
| UX-010 | SHOULD | Preserve context across filtering, pagination, sorting, detail navigation and back navigation where users expect it. Avoid hiding active filters. | End-to-end task walkthrough. | NN/G UX; WDES policy |
| UX-011 | SHOULD | Use progressive disclosure when complexity is not immediately needed, but keep essential information and actions discoverable. | Review primary/secondary task paths. | NN/G UX |
| UX-012 | MUST | Forms must have clear field names, necessary instructions, required-state indications and accessible validation. Do not rely only on placeholders. | Test form completion, keyboard and invalid states. | WCAG 3.3.2; WDES policy |
| UX-013 | SHOULD | Use consistent data formatting and alignment, including appropriate number, unit, date, locale and currency conventions. | Test actual and edge-case data. | WDES policy |
| UX-014 | SHOULD | Keep data table headers, sorting indicators, selection scope and bulk actions understandable. Use pagination, filtering or virtualization only when needed. | Test row actions, selection and filtering. | WDES policy |
| UX-015 | SHOULD | Use an appropriate semantic pattern for menus, tabs, disclosures, dialogs and toasts; do not make look-alike controls behave unexpectedly. | Compare behavior to APG and existing components. | APG; NN/G UX |
| UX-016 | MUST NOT | Introduce nonfunctional mock controls, fake data or misleading completion states into production flows. | Verify connected behavior and real data contracts. | WDES policy |
| UX-017 | SHOULD | Give users appropriate cancel, back, close or undo affordances. Avoid unexpected context changes or loss of work. | Exercise dismissal, back and unsaved changes. | NN/G UX; WCAG 3.2 as applicable |
| UX-018 | SHOULD | Keep repeated actions efficient, including search, filtering, useful defaults and shortcuts where actual workflows benefit. | Compare task steps; validate with representative users. | NN/G UX |
