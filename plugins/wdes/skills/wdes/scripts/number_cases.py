"""Localize a canonical decimal using the browser's own ICU data."""
import re

FORMAT = """({locale,value,variant}) => {
  if (!Intl.NumberFormat.supportedLocalesOf([locale]).length) throw Error('Unsupported numeric locale: '+locale);
  const digits = (value.split('.')[1] || '').length;
  const format = new Intl.NumberFormat(locale, {useGrouping:variant !== 'plain',
    minimumFractionDigits:digits, maximumFractionDigits:digits});
  const localized = format.format(value);
  if (variant === 'padded') return ' '+localized+' ';
  if (variant === 'invalid') return localized+'x';
  return localized;
}"""


def fill_number(page, element, step, locale):
    value, variant = step.get('value'), step.get('variant')
    if not isinstance(value, str) or len(value) > 80 or not re.fullmatch(r'-?(?:0|[1-9][0-9]*)(?:\.[0-9]{1,20})?', value):
        raise ValueError('fill_number needs a canonical decimal string, up to 20 fraction digits')
    if variant not in ('plain', 'grouped', 'decimal', 'padded', 'invalid') or (variant == 'decimal' and '.' not in value):
        raise ValueError('Unknown number variant or missing fraction in decimal case')
    rendered = page.evaluate(FORMAT, dict(locale=locale, value=value, variant=variant))
    method = step.get('method', 'fill')
    if method == 'fill':
        element.fill(rendered)
    elif method == 'paste':
        # An ephemeral Chromium context owns this clipboard and closes after the check.
        page.context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=page.evaluate('location.origin'))
        element.focus()
        element.press('ControlOrMeta+a')
        page.evaluate('(text) => navigator.clipboard.writeText(text)', rendered)
        element.press('ControlOrMeta+v')
    else:
        raise ValueError('number input method must be fill or paste')
    return dict(locale=locale, variant=variant, value=rendered, method=method)


def suggest_cases(locale, selector, kind):
    if not locale or not re.fullmatch(r'[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*', locale):
        raise ValueError('Supply a language tag, for example tr-TR or fr-FR')
    if not selector.strip():
        raise ValueError('Supply the numeric input selector')
    cases = []
    for variant in ('plain', 'grouped', 'padded', 'decimal', 'invalid'):
        accepted = variant != 'invalid' and (variant != 'decimal' or kind == 'decimal')
        value = '1.50' if variant == 'decimal' else '1000000'
        step = dict(action='fill_number', selector=selector, variant=variant, value=value,
                    method='paste' if variant == 'padded' else 'fill')
        cases.append(dict(case=variant, locale=locale, step=step, suggested_outcome='accept' if accepted else 'reject'))
    return cases
