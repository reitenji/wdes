# Responsive layout and input modes

| ID | Level | Rule | Verification | Basis |
|---|---|---|---|---|
| RWD-001 | MUST | Support the approved target viewport and input matrix. Preserve applicable WCAG reflow and functionality requirements independently of product breakpoint choices. | Test configured matrix and A11Y-009. | WCAG; WDES policy |
| RWD-002 | SHOULD | Choose breakpoints based on content constraints and existing conventions, not arbitrary device model names. | Resize continuously around transitions. | WDES policy |
| RWD-003 | MUST | Prevent unintended clipping, overlap and page-level overflow. Keep necessary two-dimensional content usable with intentional local overflow where appropriate. | Test narrow viewport, zoom, long content and tables. | WCAG 1.4.10; WDES policy |
| RWD-004 | SHOULD | Use flexible layout and sizing; avoid unnecessary fixed widths and heights that break content adaptation. | Inspect layout under resize and content variations. | WDES policy |
| RWD-005 | MUST | Do not make essential content or operations depend on hover alone. Ensure appropriate touch and keyboard alternatives. | Test hoverless input and keyboard. | WCAG 1.4.13, 2.1.1 as applicable; WDES policy |
| RWD-006 | MUST | Preserve essential task access and meaningful reading/focus order across layout changes. Do not hide required functionality solely to fit a screen. | Test complete flows at target widths. | WCAG 1.3.2, 2.4.3; WDES policy |
| RWD-007 | SHOULD | Reuse the existing container and grid conventions; let reusable components adapt to their own available space when needed. | Test component in relevant layouts. | WDES policy |
| RWD-008 | SHOULD | Adapt navigation, action placement, density and secondary content to space and input mode rather than blindly scaling the desktop view. | Compare task usability across widths. | WDES policy |
| RWD-009 | MUST | Avoid unnecessary orientation restrictions; ensure dialogs and fixed/sticky regions do not obstruct task access. | Test orientation, short heights, zoom and on-screen keyboard when relevant. | WCAG 1.3.4, 2.4.11; WDES policy |
| RWD-010 | SHOULD | Account for localized content, long unbroken strings, images, dynamic text and empty/populated states. | Render stress cases and check overflow. | WDES policy |

## Suggested test matrix

Use the approved browser/device support policy. For a new web profile, consider widths of 320, 390, 768, 1024 and 1440 CSS px, plus sizes around actual breakpoints and a short-height viewport. The list is a test starting point, not mandatory layout breakpoints. Test keyboard, pointer, touch where applicable, portrait/landscape, zoom and supported themes. Do not confuse fixed viewport screenshots with full responsive testing.
