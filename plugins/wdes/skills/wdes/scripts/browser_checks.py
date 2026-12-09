"""Browser measurements for explicit local fixtures or a running development server."""
import importlib.metadata
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit
from evidence import digest, inside, issue, nonempty, write_json

from first_screen import measure_first_screen
from number_cases import fill_number

AXE_VERSION = '4.11.4'
AXE_SHA = 'fb83a4378d978ecb7d2dae48a3a3778a84c971ac692f3afd45d714fba89c0f0d'
RULES = {'button-name': 'A11Y-002', 'link-name': 'A11Y-002', 'color-contrast': 'A11Y-003',
         'image-alt': 'A11Y-011', 'label': 'A11Y-012', 'html-has-lang': 'A11Y-020', 'document-title': 'A11Y-020'}


def browser_check(check, root, ctx):
    # Process boundary places startup, navigation, screenshots and axe under one deadline.
    from engines import execute
    command = [sys.executable, str(Path(__file__).resolve()), str(ctx['bundle'])]
    code, out = execute(command, root, ctx, 'browser', stdin=json.dumps(check).encode())
    if code:
        raise ValueError(f'Browser execution failed ({code}); see browser stderr')
    data = json.loads(out.read_bytes())
    ctx['gaps'].extend(data['gaps'])
    if data.get('measurements'):
        ctx['measurements'] = data['measurements']
    return 'Playwright Chromium' + (' / axe-core' if check.get('axe_rules') else ''), data['version'], data['findings']


def measure(check, root, bundle):
    from playwright.sync_api import Error as BrowserError, expect, sync_playwright
    source = check['url']
    parsed = urlsplit(source)
    if not parsed.scheme:
        file = inside(root, source)
        if not file.is_file():
            raise ValueError('Missing page fixture')
        url = file.as_uri()
    elif parsed.scheme in ('http', 'https') and parsed.hostname in ('localhost', '127.0.0.1', '::1'):
        url = source
    else:
        raise ValueError('Use a project file or local development server')
    viewport = check['viewport']
    if len(viewport) != 2 or not all(type(n) is int and 100 <= n <= 8192 for n in viewport):
        raise ValueError('Invalid viewport')
    theme = check.get('theme', 'light')
    if theme not in ('light', 'dark'):
        raise ValueError('Invalid theme')
    rules = check.get('axe_rules', [])
    if not isinstance(rules, list) or not all(nonempty(r) for r in rules):
        raise ValueError('Invalid axe rules')
    if not any((rules, check.get('reflow'), check.get('steps'), check.get('snapshot'), check.get('first_screen'), check.get('named_controls'), check.get('dom_ready_budget_ms'))):
        raise ValueError('Select browser assertions')
    steps = check.get('steps', [])
    if steps and not any(step.get('action') in ('expect_text', 'expect_visible', 'expect_value') for step in steps):
        raise ValueError('Browser flows need an explicit outcome assertion')
    for option in ('reflow',):
        if option in check and type(check[option]) is not bool:
            raise ValueError(f'{option} requires a boolean')
    if 'named_controls' in check and (not isinstance(check['named_controls'], list) or not all(nonempty(v) for v in check['named_controls'])):
        raise ValueError('named_controls requires a selector array')
    found, gaps = [], []
    axe = None
    if rules:
        axe = Path(os.environ.get('WDES_AXE_JS', root/'node_modules/axe-core/axe.min.js'))
        if not axe.is_file() or digest(axe.read_bytes()) != AXE_SHA:
            raise ValueError('axe-core 4.11.4 required with matching SHA-256')
    with sync_playwright() as pw:
        binary = os.environ.get('WDES_CHROMIUM')
        browser = pw.chromium.launch(executable_path=binary or None)
        version = importlib.metadata.version('playwright') + '/' + \
            browser.version + ('/axe-'+AXE_VERSION if axe else '')
        page = browser.new_page(viewport=dict(zip(('width', 'height'), viewport)), color_scheme=theme,
                                reduced_motion='reduce', device_scale_factor=1, locale=check.get('locale', 'en-US'))
        page.set_default_timeout(5000)
        response = page.goto(url, wait_until='load', timeout=15000)
        if response and not response.ok:
            raise ValueError(f'Page returned HTTP {response.status}')
        if check.get('ready'):
            page.locator(check['ready']).wait_for(state='visible')
        identity = check['target']
        measurements = {'opened_path': urlsplit(page.url).path}
        if 'route' in check and measurements['opened_path'] != check['route']:
            gaps.append('Expected route did not open')
        flow_failures = 0
        if 'first_screen' in check:
            page.evaluate('() => document.fonts.ready')
            measurements['first_screen'] = measure_first_screen(page, check, found, gaps)
        initial_gaps = len(gaps)
        for step in check.get('steps', []):
            element = page.locator(step['selector'])
            action = step['action']
            if action in ('expect_text', 'expect_value', 'expect_visible'):
                try:
                    if action == 'expect_text':
                        expect(element).to_have_text(step['value'], timeout=2500)
                    elif action == 'expect_value':
                        expect(element).to_have_value(step['value'], timeout=2500)
                    else:
                        expect(element).to_be_visible(timeout=2500)
                except AssertionError as exc:
                    if element.count() > 1:
                        gaps.append('Ambiguous assertion selector: ' + step['selector'])
                        break
                    flow_failures += 1
                    visible = action == 'expect_visible'
                    found.append(issue('ENG-008' if visible else 'ENG-005', 'state-visibility' if visible else 'flow-assertion',
                                       identity, str(exc).split('Call log:')[0].strip(), anchor=step['selector']))
                continue
            try:
                # Rendering may complete after a ready marker or an earlier navigation action.
                element.wait_for(state='attached')
                if element.count() != 1:
                    gaps.append('Selector must identify one element: '+step['selector'])
                    break
                if action == 'click':
                    element.click()
                elif action == 'press':
                    element.press(step['key'])
                elif action == 'fill':
                    element.fill(step['value'])
                elif action == 'fill_number':
                    observation = fill_number(page, element, step, check.get('locale', 'en-US'))
                    measurements.setdefault('number_inputs', []).append(observation)
                else:
                    raise ValueError('Unknown action: '+action)
            except BrowserError as exc:
                gaps.append(f"{action} on {step['selector']}: {str(exc).splitlines()[0]}")
                break
        if 'flow' in check:
            measurements['flow_state'] = 'failed' if flow_failures else 'incomplete' if len(gaps) > initial_gaps else 'passed'
        page.evaluate('() => document.fonts.ready')
        if check.get('reflow'):
            widths = page.evaluate(
                '() => [document.documentElement.clientWidth, document.documentElement.scrollWidth]')
            if widths[1] > widths[0]+1:
                found.append(issue('RWD-003', 'page-overflow', identity, f'Document {widths[1]}px at {widths[0]}px',
                                   anchor=f'{viewport[0]}px'))
        if check.get('named_controls'):
            client = page.context.new_cdp_session(page)
            document = client.send('DOM.getDocument')['root']['nodeId']
            for selector in check['named_controls']:
                nodes = client.send('DOM.querySelectorAll', {
                                    'nodeId': document, 'selector': selector})['nodeIds']
                if len(nodes) != 1:
                    gaps.append('Expected one named control matching '+selector)
                    continue
                ax = client.send('Accessibility.getPartialAXTree', {
                                 'nodeId': nodes[0], 'fetchRelatives': False})['nodes']
                if not ax:
                    gaps.append('Browser did not expose accessibility tree node for '+selector)
                elif ax[0].get('ignored') or not ax[0].get('name', {}).get('value', '').strip():
                    found.append(issue('A11Y-002', 'chromium-accessible-name', identity,
                                       'Control has no exposed accessible name', anchor=json.dumps([selector])))
        if axe:
            page.add_script_tag(path=str(axe))
            result = page.evaluate("""async ids => {
                if (axe.version !== '4.11.4' || ids.some(id => !axe.getRules().some(r => r.ruleId === id)))
                    throw new Error('axe version or rule mismatch');
                return await axe.run(document, {runOnly: {type:'rule',values:ids}});
            }""", rules)
            write_json(bundle/(check['id']+'-axe.json'), result)
            for v in result['violations']:
                for node in v['nodes']:
                    found.append(issue(RULES.get(v['id']), v['id'], identity, node.get('failureSummary') or v['help'],
                                       'high', anchor=json.dumps(node['target'], ensure_ascii=False)))
            gaps.extend('axe requires manual review: '+v['id'] for v in result['incomplete'])
        if 'dom_ready_budget_ms' in check:
            budget = check['dom_ready_budget_ms']
            if type(budget) is not int or budget <= 0:
                raise ValueError('Use a positive project-defined millisecond budget')
            if check.get('steps'):
                raise ValueError('Navigation timing needs its own initial-state check')
            samples = []
            for _ in range(5):
                response = page.reload(wait_until='load', timeout=15000)
                if response and not response.ok:
                    raise ValueError(f'Lab navigation returned HTTP {response.status}')
                elapsed = page.evaluate(
                    "() => performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd")
                if not isinstance(elapsed, (int, float)) or elapsed <= 0:
                    raise ValueError('Browser navigation timing unavailable')
                samples.append(elapsed)
            median = sorted(samples)[2]
            write_json(bundle/(check['id']+'-timing.json'), dict(metric='DOMContentLoaded', warm_cache=True,
                       viewport=viewport, theme=theme, throttling='none', samples_ms=samples, median_ms=median, budget_ms=budget))
            if median > budget:
                found.append(issue('PERF-002', 'dom-ready-budget', identity,
                                   f'Median DOMContentLoaded {median:.1f}ms exceeds {budget}ms', domain='project'))
        if check.get('snapshot'):
            config = check['snapshot']
            png = bundle/(check['id']+'-screen.png')
            page.screenshot(path=str(png), animations='disabled', full_page=True)
            meta = dict(viewport=viewport, theme=theme, version=version,
                        locale=check.get('locale', 'en-US'), target=identity)
            write_json(png.with_suffix('.json'), meta)
            if config.get('baseline'):
                base = inside(root, config['baseline'])
                if json.loads(base.with_suffix('.json').read_text()) != meta:
                    gaps.append('Snapshot environment differs from approved baseline')
                else:
                    from PIL import Image, ImageChops
                    with Image.open(base) as old, Image.open(png) as new:
                        if old.size != new.size or ImageChops.difference(old.convert('RGB'), new.convert('RGB')).getbbox():
                            found.append(issue('RWD-001', 'visual-change', identity, 'Rendered pixels differ from approved snapshot',
                                               'medium', anchor=str(viewport), domain='project'))
            else:
                gaps.append('Screenshot captured; no approved screenshot baseline')
        browser.close()
    return dict(version=version, findings=found, gaps=gaps, measurements=measurements)


if __name__ == '__main__':
    print(json.dumps(measure(json.load(sys.stdin), Path.cwd(), Path(sys.argv[1]))))
