# Visual design and design tokens

Read the project profile and existing system before applying values. This document defines design behavior, not a prescribed visual identity.

| ID | Level | Rule | Verification | Basis |
|---|---|---|---|---|
| UI-001 | SHOULD | Make page purpose, content hierarchy and task-relevant actions understandable at first scan; use relative emphasis deliberately. | Visual review with representative content and task. | NN/G VIS |
| UI-002 | SHOULD | Group related items through proximity, alignment and consistent spacing; distinguish unrelated groups. | Inspect section and label boundaries. | NN/G VIS |
| UI-003 | SHOULD | Use common alignment anchors and balanced composition. Avoid unexplained offsets and inconsistent container edges. | Compare screenshots and layout metrics. | NN/G VIS |
| UI-004 | MUST | Reuse approved semantic tokens and existing variants for shared visual decisions where available. | Inspect styles and component APIs. | USWDS; WDES policy |
| UI-005 | MUST NOT | Introduce arbitrary one-off values for recurring color, spacing, typography, radius, shadow or motion decisions when an appropriate token exists. | Review diff; run existing token lint if configured. | WDES policy |
| UI-006 | SHOULD | Use a consistent typography hierarchy and readable line length, weight and leading. Distinguish labels, metadata and headings without excessive styles. | Visual inspection at target densities and zoom. | NN/G VIS; USWDS |
| UI-007 | SHOULD | Use visual emphasis proportional to action importance; avoid many equally prominent actions within one decision group. | Review action groups and task priority. | NN/G VIS |
| UI-008 | MUST | Apply semantic status colors consistently; do not communicate meaning by color alone. | Check status states and A11Y-004. | WCAG 1.4.1; WDES policy |
| UI-009 | SHOULD NOT | Add cards, nested borders, shadows, gradients, badges or icons without a meaningful grouping, affordance, status or brand purpose. | Review each decorative/container layer. | NN/G UX; WDES policy |
| UI-010 | SHOULD | Prefer spacing and typography for grouping before adding extra wrappers; use surfaces when they meaningfully separate or identify content. | Compare visual density and section boundaries. | NN/G VIS; WDES policy |
| UI-011 | MUST | Make icon-only interactive controls identifiable and accessible; use established icons for familiar actions. | Inspect accessible name and interaction. | WCAG 4.1.2; WDES policy |
| UI-012 | SHOULD | Keep illustrations, imagery and motion consistent with product purpose and visual language; avoid decoration that distracts from tasks. | Review content and motion in context. | NN/G UX |
| UI-013 | MUST | Preserve legibility and state distinction across supported themes, including disabled, focus and selected states as applicable. | Review each theme; evaluate applicable WCAG contrast criteria. | WCAG; WDES policy |
| UI-014 | SHOULD | Test realistic text, numbers, long labels, empty content and localized strings rather than only ideal placeholder data. | Render representative data variants. | WDES policy |
| TOK-001 | SHOULD | Keep shared style decisions centralized using the repository's token/theming mechanism. | Inspect source of truth and consumers. | USWDS |
| TOK-002 | SHOULD | Prefer semantic roles over literal palette values in component APIs; separate primitive, semantic and component tokens where it benefits the system. | Trace token usage and theme mappings. | USWDS; WDES policy |
| TOK-003 | MUST NOT | Add or rename shared tokens, introduce a second token system, or alter global theme values without establishing need and affected consumers. | Review token change and usage inventory. | WDES policy |
| TOK-004 | MAY | Use a 4/8px-derived spacing scale, a constrained type scale and semantic color roles for a new profile. Choose values based on content, density and brand. | Approve actual token inventory in project profile. | WDES default |

## Practical starting points, not mandatory values

- Spacing: 4, 8, 12, 16, 24, 32, 48, 64 CSS px, implemented in the project's preferred units.
- For reading-oriented body text, start near 16 CSS px and 1.5 line height, then test readability. Dense application metadata may use smaller sizes where appropriate. No universal WCAG minimum font size is implied.
- Keep text measure suitable for reading; about 60–75 characters is a starting point for long prose, not a rule for tables or interfaces.
- Semantic roles may include surface, text, border, action, success, warning, danger, focus and disabled. Their actual names and values come from the existing system.

Do not enforce these examples when the project already has a working scale or a justified alternative.
