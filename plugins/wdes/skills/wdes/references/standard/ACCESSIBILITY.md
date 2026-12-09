# Accessibility

Default conformance target: WCAG 2.2 Level AA, subject to project-specific obligations that may require additional standards. This is a selected engineering checklist, **not** the entire WCAG specification. All applicable A and AA success criteria must be evaluated to claim WCAG 2.2 AA conformance. The full criteria and their exceptions govern.

| ID | Level | Rule | Verification | Basis |
|---|---|---|---|---|
| A11Y-001 | MUST | Use native semantic HTML, logical headings, meaningful landmarks and correct relationships for controls and content. | Inspect DOM and accessibility tree. | WCAG 1.3.1, 4.1.2; APG |
| A11Y-002 | MUST | Provide accessible names, roles, states and values; use ARIA accurately only where necessary. | Inspect accessibility tree; keyboard and assistive technology testing. | WCAG 4.1.2; APG |
| A11Y-003 | MUST | Meet applicable text contrast requirements: 4.5:1 normal text, 3:1 large text; relevant non-text contrast at least 3:1. Apply standard definitions and exceptions. | Measure rendered foreground/background pairs across states/themes. | WCAG 1.4.3, 1.4.11 |
| A11Y-004 | MUST | Communicate information without relying solely on color. | Review errors, charts, status and selection. | WCAG 1.4.1 |
| A11Y-005 | MUST | Support keyboard access to all applicable functionality, without keyboard traps. Provide logical focus order and a visible focus indicator. | Keyboard-only walkthrough; tab, shift-tab and pattern keys. | WCAG 2.1.1, 2.1.2, 2.4.3, 2.4.7 |
| A11Y-006 | MUST | Prevent focused components from being entirely hidden by author-created sticky content or overlays. | Test keyboard focus while scrolling and at zoom. | WCAG 2.4.11 |
| A11Y-007 | MUST | Provide appropriate pointer target size: at least 24 × 24 CSS px or a documented exception such as sufficient spacing. | Measure hit areas and applicable exceptions. | WCAG 2.5.8 |
| A11Y-008 | SHOULD | Target about 44 × 44 CSS px for touch-friendly primary controls when layout permits; this is not the WCAG AA minimum. | Inspect touch hit area and density. | WDES default; WCAG 2.5.5 AAA reference |
| A11Y-009 | MUST | Support 200% text resizing and applicable reflow at 320 CSS px equivalent without loss of content/function; respect specified exceptions. | Browser zoom, text resize and reflow testing. | WCAG 1.4.4, 1.4.10 |
| A11Y-010 | MUST | Preserve content and function when users override text spacing to WCAG test values. | Test specified letter, word, line and paragraph spacing. | WCAG 1.4.12 |
| A11Y-011 | MUST | Provide meaningful text alternatives for informative non-text content, and make purely decorative content ignorable. Provide applicable media alternatives/captions. | Review alt text, charts, media and accessibility tree. | WCAG 1.1.1, 1.2 series |
| A11Y-012 | MUST | Ensure labels/instructions and error identification are accessible; visible control text must be included in its accessible name where required. | Screen reader and keyboard form test. | WCAG 2.5.3, 3.3.1–3.3.3 |
| A11Y-013 | MUST | Expose applicable status messages programmatically without unnecessarily shifting focus. | Trigger loading, errors and success with assistive technology. | WCAG 4.1.3 |
| A11Y-014 | MUST | Follow appropriate keyboard/focus management for composite widgets and modal dialogs; restore focus logically when closing. | Test open, close, escape, tab and arrow-key behavior per pattern. | APG; WCAG 2.1, 2.4 |
| A11Y-015 | MUST | Provide alternatives to dragging and complex pointer gestures when required. Ensure applicable pointer cancellation behavior. | Exercise non-drag alternatives and pointer events. | WCAG 2.5.1, 2.5.2, 2.5.7 |
| A11Y-016 | MUST | Avoid prohibited flashing; provide required controls for moving, blinking, scrolling or auto-updating content. | Inspect animations and media controls. | WCAG 2.2.2, 2.3.1 |
| A11Y-017 | SHOULD | Respect reduced-motion preferences and avoid nonessential motion that interferes with task completion. | Test reduced-motion configuration. | WDES policy |
| A11Y-018 | MUST | Support applicable accessible authentication, consistent help and redundant-entry requirements. | Test login, help placement and repeated data entry. | WCAG 3.2.6, 3.3.7, 3.3.8 |
| A11Y-019 | MUST | Evaluate the relevant full WCAG 2.2 criteria when claiming compliance; automated scans alone are insufficient. | Record scoped automated and knowledgeable manual evaluation; test complete processes. | WCAG conformance; W3C EVAL |
| A11Y-020 | MUST | Provide appropriate page titles, language metadata, navigation bypass mechanisms and meaningful link purpose. | Inspect page metadata and keyboard navigation. | WCAG 2.4.1, 2.4.2, 2.4.4, 3.1.1, 3.1.2 as applicable |

## Test notes

For large-text contrast, WCAG defines large text as at least 18pt regular or 14pt bold (or equivalent). Decorative, incidental, inactive and other exempt elements are handled according to the actual criteria. Contrast is evaluated on rendered combinations, not token hex values in isolation when opacity, images or overlays are involved.

Use the full WCAG 2.2 reference and relevant understanding documents. Automated axe results help discover detectable failures; keyboard-only, focus, zoom, assistive technology and human judgment remain necessary. Conformance is scoped to pages and complete processes, not merely selected components.
