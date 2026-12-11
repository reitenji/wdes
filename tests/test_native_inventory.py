import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SCRIPTS = Path(__file__).resolve().parents[1] / 'plugins/wdes/skills/wdes/scripts'
NATIVE = os.environ.get('WDES_NATIVE_BIN')


@unittest.skipUnless(NATIVE, 'Set WDES_NATIVE_BIN to the built native executable')
class NativeInventoryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name) / 'project'
        self.root.mkdir()
        self.env = {**os.environ, 'PYTHONUTF8': '1'}
        self.git('init', '-q')

    def git(self, *args):
        result = subprocess.run(['git', *args], cwd=self.root, capture_output=True, env=self.env)
        self.assertEqual(result.returncode, 0, result.stderr)

    def write(self, path, content=''):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding='utf-8')

    def commands(self, project):
        return [
            subprocess.run(
                [*command, 'inventory', str(project)], capture_output=True,
                env=self.env,
            )
            for command in ([sys.executable, str(SCRIPTS / 'wdes.py')], [NATIVE])
        ]

    def assert_failure(self, project, message=None):
        for result in self.commands(project):
            self.assertEqual(result.returncode, 2, result.stderr)
            self.assertEqual(result.stdout, b'')
            error = json.loads(result.stderr)
            self.assertEqual(error['decision'], 'insufficient_evidence')
            if message:
                self.assertIn(message, error['error'])

    def test_tracked_untracked_and_ignored_paths_match(self):
        self.write('.gitignore', 'ignored/\ntracked/\n')
        self.write('tracked/routes/home.js')
        self.git('add', '-f', 'tracked/routes/home.js')
        self.write('ignored/routes/unused.js')
        self.write('node_modules/irrelevant/package.json', 'invalid')
        self.write('packages/ürün/package.json', json.dumps({
            'dependencies': {'z': '1', 'b': '1'},
            'devDependencies': {'a': '1', 'z': '2'},
            'scripts': {'test': 'test', 'build': 'build'},
        }))
        for index in range(65):
            self.write(f'src/components/THEME-{index:02d}.spec.ts')
        self.write('docs/PROJECT_PROFILE.md')
        self.write('src/ui/renk.ts')
        reference, native = self.commands(self.root)
        for result in (reference, native):
            self.assertEqual(result.returncode, 0, result.stderr)
        inventory = json.loads(native.stdout)
        self.assertEqual(inventory, json.loads(reference.stdout))
        self.assertEqual(len(inventory['candidates']['tokens']), 60)
        self.assertEqual(inventory['candidates']['routing'], ['tracked/routes/home.js'])
        self.assertEqual(inventory['packages']['packages/ürün/package.json']['dependencies'],
                         ['a', 'b', 'z'])

    def test_rejects_duplicate_keys_deep_in_unrelated_manifest_fields(self):
        self.write('package.json', '{"metadata":[{"inner":{"name":0,"name":1}}]}')
        self.assert_failure(self.root, 'Duplicate JSON key: name')

    def test_non_checkout_and_missing_tracked_manifest(self):
        self.assert_failure(Path(self.temp.name), 'Inventory needs a Git checkout')
        self.write('package.json', '{}')
        self.git('add', 'package.json')
        (self.root / 'package.json').unlink()
        self.assert_failure(self.root)

    def test_manifest_symlink_cannot_escape_project(self):
        outside = Path(self.temp.name) / 'outside.json'
        outside.write_text('{"name":"outside"}')
        try:
            (self.root / 'package.json').symlink_to(outside)
        except OSError as error:
            self.skipTest(str(error))
        self.assert_failure(self.root, 'Path outside root: package.json')
