import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
PLUGIN = ROOT / 'plugins' / 'wdes'
SKILL = PLUGIN / 'skills' / 'wdes'
SCRIPT = SKILL / 'scripts' / 'rules.py'
spec = importlib.util.spec_from_file_location('wdes_rules', SCRIPT)
rules = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rules)

class WDESTests(unittest.TestCase):
    def test_catalog(self):
        catalog = rules.catalog()
        self.assertEqual(len(catalog), 96)
        expected = {'GOV':7, 'UI':14, 'TOK':4, 'UX':18, 'A11Y':20, 'RWD':10, 'ENG':14, 'PERF':9}
        actual = {c: sum(i.startswith(c + '-') for i in catalog) for c in expected}
        self.assertEqual(actual, expected)
        self.assertEqual(catalog['A11Y-003']['level'], 'MUST')

    def test_manifests(self):
        portable = json.loads((PLUGIN / 'plugin.json').read_text())
        compat = json.loads((PLUGIN / '.codex-plugin/plugin.json').read_text())
        market = json.loads((ROOT / '.agents/plugins/marketplace.json').read_text())
        self.assertEqual(portable['name'], compat['name'])
        self.assertEqual(portable['version'], compat['version'])
        self.assertEqual(portable['description'], compat['description'])
        self.assertEqual(market['plugins'][0]['name'], portable['name'])
        self.assertEqual((ROOT / market['plugins'][0]['source']['path']).resolve(), PLUGIN.resolve())
        self.assertTrue((PLUGIN / compat['skills'] / 'wdes/SKILL.md').is_file())
        self.assertTrue((SKILL / 'SKILL.md').read_text().startswith('---\nname: wdes\n'))

    def test_lookup(self):
        result = subprocess.run([sys.executable, str(SCRIPT), 'show', 'A11Y-003', '--json'], check=True, capture_output=True, text=True)
        self.assertEqual(json.loads(result.stdout)[0]['id'], 'A11Y-003')
        result = subprocess.run([sys.executable, str(SCRIPT), 'search', 'contrast', '--category', 'A11Y', '--json'], check=True, capture_output=True, text=True)
        self.assertTrue(any(r['id']=='A11Y-003' for r in json.loads(result.stdout)))

    def test_report(self):
        report = json.loads((SKILL / 'assets/audit-example.json').read_text())
        self.assertEqual(rules.validate_report(report, rules.catalog()), [])
        bad = copy.deepcopy(report)
        bad['findings'][0]['rule'] = 'FAKE-001'
        bad['findings'][0]['severity'] = []
        bad['gates'][0]['status'] = 'PASS'
        bad['gates'][0]['evidence'] = ''
        errors = rules.validate_report(bad, rules.catalog())
        for field in ('findings[0].rule', 'findings[0].severity', 'gates[0].evidence'):
            self.assertTrue(any(field in error for error in errors), errors)
        bad = copy.deepcopy(report)
        bad['gates'].append(copy.deepcopy(bad['gates'][0]))
        self.assertTrue(rules.validate_report(bad, rules.catalog()))

if __name__ == '__main__':
    unittest.main()
