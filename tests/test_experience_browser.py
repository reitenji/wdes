"""End-to-end checks for first-screen geometry, route coverage and locale input."""
import importlib.util
import os
import sys
import tempfile
import threading
import unittest
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'plugins/wdes/skills/wdes/scripts'))
from wdes import audit
from evidence import GATES, assess, policy_checks
from first_screen import targets, verify_targets
from number_cases import suggest_cases


def plan(checks):
    policy = {'project': 'sample', 'scope': 'settings',
              'gates': {g: {'not_applicable': 'Fixture scope'} for g in GATES}}
    policy['gates']['QG-05'] = {'checks': checks}
    policy['coverage'] = {'routes': ['/a.html', '/b'], 'viewports': [[320, 600], [1440, 900]],
                          'flows': {'/a.html': ['enter']}}
    return policy


def check(url='http://localhost/a.html', **kw):
    return dict(id='page', type='browser', target='settings', url=url, route='/a.html',
                ready='main', viewport=[320, 600], **kw)


class PolicyTests(unittest.TestCase):
    def test_number_suggestions_follow_field_contract(self):
        for kind, expected in [('integer', 'reject'), ('decimal', 'accept')]:
            cases = {c['case']: c for c in suggest_cases('tr-TR', '#budget', kind)}
            self.assertEqual(len(cases), 5)
            self.assertEqual(cases['decimal']['suggested_outcome'], expected)
            self.assertEqual(cases['padded']['step']['method'], 'paste')
            self.assertEqual(cases['grouped']['locale'], 'tr-TR')
        with self.assertRaises(ValueError):
            suggest_cases('', '#budget', 'integer')

    def test_missing_geometry_and_duplicate_targets(self):
        config = [{'id': 'save', 'selector': '#save'}]
        for rows in (None, [], [dict(id='save', selector='#save', state='full')]):
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                verify_targets(config, rows)
        with self.assertRaises(ValueError):
            targets(config + config)

    def test_no_render_or_assertion_shortcuts(self):
        for args in [dict(url='http://localhost/b', reflow=True), dict(flow='unknown'),
                     dict(flow='enter', steps=[{'action': 'expect_visible'}]),
                     dict(flow='enter', steps=[{'action': 'expect_text'}, {'action': 'click'}])]:
            with self.subTest(args=args), self.assertRaises(ValueError):
                policy_checks(plan([check(**args)]))


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@unittest.skipUnless(os.environ.get('WDES_CHROMIUM') and importlib.util.find_spec('playwright'), 'requires benchmark Chromium')
class BrowserTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.fixture = self.root / 'a.html'
        self.fixture.write_text("""<!doctype html><meta charset=utf-8><main><label>Amount <input id=num></label>
        <output id=out></output><button id=save>Save</button>
        <p hidden id=hidden>Hidden</p><div style="position:absolute;top:550px;height:100px">Partial</div>
        <div id=cover style="position:fixed;left:0;top:200px;width:200px;height:80px;background:red;z-index:1"></div>
        <button id=behind style="position:absolute;left:20px;top:210px">Covered</button>
        <button id=below style="position:absolute;top:800px">Next</button></main>
        <script>document.querySelector('#num').oninput=e=>document.querySelector('#out').textContent=e.target.value;</script>""")
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=temp.name))
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        self.url = f'http://127.0.0.1:{server.server_port}/a.html'

    def run_check(self, checks, name, baseline=None):
        return audit(self.root, plan(checks), self.root/name, baseline, False)

    def test_geometry_and_reassessment(self):
        geometry = [{'id': name, 'selector': selector} for name, selector in [
            ('save', '#save'), ('next', '#below'), ('hidden', '#hidden'),
            ('half', 'main > div:first-of-type'), ('behind', '#behind')]]
        c = check(self.url, first_screen=geometry, flow='enter', steps=[
            {'action': 'click', 'selector': '#below'}, {'action': 'expect_text', 'selector': '#below', 'value': 'Next'}])
        result = self.run_check([c], 'base')
        self.assertEqual(result['decision'], 'eligible_for_scoped_review', result['incomplete'])
        self.assertEqual([r['state'] for r in result['first_screen']], ['full', 'outside', 'hidden', 'partial', 'covered'])
        self.assertEqual(result['coverage']['opened'], 1)
        self.assertEqual(result['first_screen'][0]['route'], '/a.html')
        self.assertEqual(result['coverage']['cells'][0]['status'], 'verified')
        self.assertEqual(result['coverage']['flow_counts'], {'passed': 1, 'untested': 1, 'incomplete': 0, 'failed': 0})
        self.fixture.write_text(self.fixture.read_text().replace('top:800px', 'top:850px'))
        after = self.run_check([c], 'later', self.root/'base')
        self.assertEqual(after['first_screen'][1]['delta_top_px'], 50)
        self.assertEqual(after, assess(self.root/'later', plan([c]), self.root/'base'))
        c['first_screen'][1]['required'] = True
        self.assertEqual(self.run_check([c], 'required')['decision'], 'blocked')
        c['first_screen'] = [{'id': 'unknown', 'selector': '.missing'}]
        self.assertEqual(self.run_check([c], 'missing')['decision'], 'insufficient_evidence')

    def test_numeric_locales_and_failed_flow(self):
        cases = [('tr-TR','grouped','1000000','1.000.000'), ('en-US','plain','1000000','1000000'),
                 ('fr-FR','padded','12345',' 12\u202f345 '), ('hi-IN','grouped','1234567','12,34,567'),
                 ('de-DE','decimal','1.50','1,50'), ('ar-EG','decimal','1.5','١٫٥'),
                 ('en-US','invalid','12','12x')]
        checks = []
        for index, (locale, variant, value, expected) in enumerate(cases):
            c = check(self.url, locale=locale, flow='enter', steps=[
                dict(action='fill_number', selector='#num', variant=variant, value=value, method='paste' if variant=='padded' else 'fill'),
                dict(action='expect_value', selector='#num', value=expected),
                dict(action='expect_text', selector='#out', value=expected.strip())])
            c['id'] = f'locale-{index}'
            checks.append(c)
        result = self.run_check(checks, 'locales')
        self.assertEqual(result['decision'], 'eligible_for_scoped_review', result)
        checks[-1]['steps'][-1]['value'] = 'Unexpected'
        result = self.run_check([checks[-1]], 'bad')
        self.assertEqual(result['coverage']['flow_counts']['failed'], 1)
        self.assertEqual(result['coverage']['opened'], 1)
