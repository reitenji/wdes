import os
from pathlib import Path
import subprocess
import sys
import unittest


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'plugins/wdes/skills/wdes/scripts/rules.py'
NATIVE = os.environ.get('WDES_NATIVE_BIN')


@unittest.skipUnless(NATIVE, 'set WDES_NATIVE_BIN to the compiled executable')
class NativeRulesTests(unittest.TestCase):
    def test_catalog_command_parity(self):
        # Compare the entire catalog including its stable order and Markdown line numbers.
        for arguments in (
            ['validate'],
            ['list', '--json'],
            ['list', '--level', 'MUST NOT', '--category', 'eng'],
            ['show', 'a11y-003'],
            ['search', 'WCAG CONTRAST', '--category=A11Y', '--json'],
            ['search', 'eﬃcient', '--json'],
            ['search', 'detail', '--category', 'UX', '--level', 'SHOULD', '--json'],
            ['search', 'no such catalog entry', '--json'],
            ['show', 'ABSENT-999'],
        ):
            with self.subTest(arguments=arguments):
                options = dict(capture_output=True, encoding='utf-8',
                               env={**os.environ, 'PYTHONIOENCODING': 'utf-8'})
                old = subprocess.run([sys.executable, str(SCRIPT), *arguments], **options)
                new = subprocess.run([NATIVE, 'rules', *arguments], **options)
                self.assertEqual(new.returncode, old.returncode)
                self.assertEqual(new.stdout, old.stdout)
                self.assertEqual(new.stderr, old.stderr)

    def test_usage_errors(self):
        for args in (['show'], ['list', '--level', 'NONE'], ['validate', '--json']):
            with self.subTest(arguments=args):
                result = subprocess.run([NATIVE, 'rules', *args], capture_output=True)
                self.assertEqual(result.returncode, 2)
                self.assertTrue(result.stderr)
