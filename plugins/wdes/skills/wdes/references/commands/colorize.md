# Palette roles, contrast and states

Sample the rendered foreground, surface and border of the target and its nearest competing action. Trace opacity, overlays and inherited styles to semantic roles in every supported theme. Record which colors signal brand, action, selection and operational status. TOK-002, UI-013.

## Give each color a job

- **A flat surface.** Place the approved accent where it helps someone act. For a route planner, highlight the selected route and match its legend marker. Give alternate routes quieter strokes and direct labels. Keep warning colors available for disruptions.
- **Conflicting states.** If validation and selection both use red, restore the product's selection role. Include a checkmark or explicit selected label and name the error in text. Verify that meaning survives grayscale. UI-008, A11Y-004.
- **Changing backgrounds.** On a photograph, sample beneath the lightest and darkest parts of the actual text at each crop. If the crop can vary arbitrarily, give copy a predictable backing surface. Avoid compensating with text shadows alone.
- **System impact.** Use an existing component variant first. Trace consumers before altering shared theme values. TOK-003, ENG-014.

With `$wdes live colorize`, compare two foregrounds on one element against the same surface. Restore **Original** when finished. A preview leaves source unchanged.

## Measure the weak pair

Inspect default, hover, selected, focus and error combinations. Apply WCAG thresholds and exceptions for normal text (4.5:1), large text (3:1) and relevant non-text cues (3:1). Report the lowest measured ratio for each relevant category with its theme and state. Flag unmeasured backgrounds. A11Y-003.
