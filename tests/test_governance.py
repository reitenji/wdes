import copy
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT/'plugins/wdes/skills/wdes/scripts'
sys.path.insert(0, str(SCRIPTS))
from wdes import audit, inventory, sarif
from evidence import GATES, assess, exceptions, issue, key_for, policy_checks, read_json, write_json
import engines


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        (self.root/'app.css').write_text('.ok {}\n')
        self.check = dict(id='size', type='budget', target='app stylesheet', files=['app.css'], max_bytes=8)
        self.policy = dict(project='demo', scope='settings', gates={
                           g: {'not_applicable': 'Outside sample'} for g in GATES})
        self.policy['gates']['QG-06'] = {'checks': [self.check]}
        self.n = 0

    def run_audit(self, baseline=None, commands=False):
        self.n += 1
        path = self.root/f'run{self.n}'
        return audit(self.root, self.policy, path, baseline, commands), path

    def test_clean_and_bad_budget(self):
        ok, base = self.run_audit()
        self.assertEqual(ok['decision'], 'eligible_for_scoped_review')
        (self.root/'app.css').write_text('a' * 30)
        bad, _ = self.run_audit(base)
        self.assertEqual(bad['decision'], 'blocked')
        self.assertEqual(bad['findings'][0]['origin'], 'new')
        self.assertEqual(bad['gates']['QG-06'], 'FAIL')

    def test_legacy_empty_and_free_text_are_insufficient(self):
        for r in ({}, {'gates': []}, {'gates': [{'id': 'QG-01', 'status': 'PASS', 'evidence': 'looks good'}]}):
            write_json(self.root/'run.json', r)
            with self.assertRaises(ValueError):
                assess(self.root, self.policy)
        for bad in ({}, {g: {'not_applicable': 'n/a'} for g in GATES}):
            with self.assertRaises(ValueError):
                policy_checks(dict(self.policy, gates=bad))

    def test_duplicate_and_absent_checks(self):
        for row in ({'checks': [self.check, self.check]}, {'checks': []}, {'not_applicable': ''}):
            p = copy.deepcopy(self.policy)
            p['gates']['QG-06'] = row
            with self.assertRaises(ValueError):
                policy_checks(p)

    def test_report_cannot_omit_records(self):
        _, b = self.run_audit()
        r = read_json(b/'run.json')
        r['records'] = []
        write_json(b/'run.json', r)
        with self.assertRaises(ValueError):
            assess(b, self.policy)

    def test_config_scope_and_tamper(self):
        _, b = self.run_audit()
        with self.assertRaises(ValueError):
            assess(b, dict(self.policy, scope='other'))
        (b/'size.json').write_text('{}')
        with self.assertRaises(ValueError):
            assess(b, self.policy)

    def test_optional_commands_and_missing_dependency(self):
        self.check.update(type='command', argv=['definitely-nonexistent-wdes'])
        for allow in (True, False):
            result, _ = self.run_audit(commands=allow)
            self.assertEqual(result['decision'], 'insufficient_evidence')
            self.assertEqual(result['gates']['QG-06'], 'NOT RUN')

    def test_command_raw_artifacts_and_exit(self):
        self.check.update(type='command', argv=[sys.executable, '-c', 'print(7)'])
        result, b = self.run_audit(commands=True)
        self.assertEqual(result['decision'], 'eligible_for_scoped_review')
        self.assertEqual((b/'size-command.out').read_text().strip(), '7')
        (b/'size-command.out').write_text('tampered')
        with self.assertRaises(ValueError):
            assess(b, self.policy)
        self.check['argv'][-1] = 'raise SystemExit(4)'
        result, _ = self.run_audit(commands=True)
        self.assertEqual(result['decision'], 'insufficient_evidence')

    def test_timeout_is_incomplete(self):
        self.check.update(type='command', argv=[sys.executable, '-c',
                          'import time; time.sleep(3)'], timeout=1)
        result, _ = self.run_audit(commands=True)
        self.assertEqual(result['decision'], 'insufficient_evidence')

    def test_scanner_errors_never_pass(self):
        self.check.update(type='impeccable')
        fake = self.root/'fake'
        fake.write_bytes(b'test-only')
        with patch.dict(os.environ, WDES_IMPECCABLE_BIN=str(fake)):
            # Integrity verification runs before process creation.
            result, _ = self.run_audit()
            self.assertEqual(result['decision'], 'insufficient_evidence')
            for code, raw in [(1, '[]'), (0, '{}'), (0, 'bad'), (2, '{"runs":[]}')]:
                with self.subTest(code=code, raw=raw):
                    output = self.root/'output'
                    output.write_text(raw)
                    with patch.object(engines, 'ENGINE_HASHES', {engines.digest(fake.read_bytes())}), patch.object(engines, 'execute', return_value=(code, output)):
                        result, _ = self.run_audit()
                    self.assertEqual(result['decision'], 'insufficient_evidence')

    def test_path_escape_and_unsupported_input(self):
        for file in ('../outside', '/etc/passwd', 'absent.js'):
            self.check.update(files=[file])
            result, _ = self.run_audit()
            self.assertEqual(result['decision'], 'insufficient_evidence')
        self.check.update(type='impeccable', files=['app.css', 'styles.bin'])
        (self.root/'styles.bin').touch()
        result, _ = self.run_audit()
        self.assertEqual(result['decision'], 'insufficient_evidence')

    def test_baseline_unknown_and_existing(self):
        self.policy['allow_existing_noncritical'] = True
        self.check['max_bytes'] = 1
        first, b = self.run_audit()
        second, _ = self.run_audit(b)
        self.assertEqual(first['findings'][0]['origin'], 'unknown')
        self.assertEqual(second['findings'][0]['origin'], 'existing')
        self.assertEqual(second['decision'], 'eligible_for_scoped_review')
        self.check['target'] = 'unrelated'
        with self.assertRaises(ValueError):
            self.run_audit(b)

    def test_critical_never_grandfathered_or_waived(self):
        self.policy['allow_existing_noncritical'] = True
        f = issue('ENG-005', 'lost-data', 'save', 'Lost saved data', 'critical', domain='project')
        self.policy['exceptions'] = [dict(fingerprint=key_for(
            f), owner='team', reason='reviewed', reference='ADR-2', expires='2099-01-01')]
        # Supply real budget evidence alongside the normalized test observation.
        actual = engines.run_engine

        def run(c, r, ctx):
            tool, version, _ = actual(c, r, ctx)
            return tool, version, [f]
        with patch('wdes.run_engine', side_effect=run):
            _, b = self.run_audit()
            result, _ = self.run_audit(b)
        self.assertEqual(result['decision'], 'blocked')

    def test_exact_expiring_project_exception(self):
        self.check['max_bytes'] = 1
        first, _ = self.run_audit()
        waiver = dict(fingerprint=first['findings'][0]['fingerprint'], reason='brand asset', owner='Design',
                      reference='ADR-1', expires='2099-01-01')
        self.policy['exceptions'] = [waiver]
        allowed, _ = self.run_audit()
        self.assertEqual(allowed['decision'], 'eligible_for_scoped_review')
        self.assertEqual(len(allowed['findings']), 1)
        self.policy['exceptions'][0]['expires'] = '2000-01-01'
        self.assertEqual(self.run_audit()[0]['decision'], 'blocked')

    def test_full_audit_keeps_evidence_gaps_with_blocker(self):
        self.check['max_bytes'] = 1
        self.policy['gates']['QG-03'] = {'checks': [dict(id='func',
                                                         type='command', target='suite', argv=['missing'])]}
        result, _ = self.run_audit()
        self.assertEqual(result['decision'], 'blocked')
        self.assertEqual(result['incomplete'][0]['id'], 'func')
        self.assertFalse(sarif(result)['runs'][0]['invocations'][0]['executionSuccessful'])

    def test_architecture_and_inventory(self):
        def git(*args):
            subprocess.run(['git', *args], cwd=self.root, check=True, capture_output=True)
        git('init', '-q')
        git('add', 'app.css')
        git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@localhost', 'commit', '-qm', 'base')
        self.check.update(type='architecture', protected=['app.css', 'routes/*'], base='HEAD')
        self.assertEqual(self.run_audit()[0]['decision'], 'eligible_for_scoped_review')
        (self.root/'app.css').write_text('edit')
        (self.root/'routes').mkdir()
        (self.root/'routes/new.js').touch()
        result, _ = self.run_audit()
        self.assertEqual({f['location'] for f in result['findings']}, {'app.css', 'routes/new.js'})
        self.assertIn('routes/new.js', inventory(self.root)['candidates']['routing'])

    def test_no_overwrite(self):
        _, b = self.run_audit()
        with self.assertRaises(ValueError):
            audit(self.root, self.policy, b, None, False)

    def test_manual_review_is_attributed(self):
        self.check.update(type='review', reviewer='Team', file='review.json')
        write_json(self.root/'review.json', dict(reviewer='Team', target=self.check['target'], revision='abc',
                                                 files={'app.css': engines.digest(
                                                     (self.root/'app.css').read_bytes())},
                                                 observation='Checked the three named states on narrow layout.', decision='accept'))
        result, b = self.run_audit()
        self.assertEqual(result['decision'], 'eligible_for_scoped_review')
        self.assertIn('human review', read_json(b/'size.json')['tool'])
        (self.root/'app.css').write_text('changed content')
        self.assertEqual(self.run_audit()[0]['decision'], 'insufficient_evidence')


if __name__ == '__main__':
    unittest.main()
