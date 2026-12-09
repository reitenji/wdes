"""Install a WDES marketplace into an isolated Codex home and run its installed CLI."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--codex', default='codex')
    p.add_argument('--source', default=str(ROOT), help='Local checkout or Git marketplace source')
    p.add_argument('--ref', help='Exact ref for a Git source')
    args = p.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        home = Path(tmp)
        env = {**os.environ, 'CODEX_HOME': tmp}

        def run(*cmd):
            result = subprocess.run(cmd, env=env, cwd=home, capture_output=True, text=True, timeout=90)
            if result.returncode:
                raise RuntimeError(result.stderr or result.stdout)
            return result.stdout.strip()
        print(run(args.codex, '--version'))
        ref_args = ['--ref', args.ref] if args.ref else []
        print(run(args.codex, 'plugin', 'marketplace', 'add', args.source, *ref_args, '--json'))
        print(run(args.codex, 'plugin', 'add', 'wdes@wdes-marketplace', '--json'))
        listing = run(args.codex, 'plugin', 'list', '--marketplace', 'wdes-marketplace', '--json')
        if 'wdes' not in listing:
            raise RuntimeError('Marketplace did not list WDES')
        installed = list((home/'plugins'/'cache').glob('wdes-marketplace/wdes/*/skills/wdes/scripts/wdes.py'))
        if len(installed) != 1:
            raise RuntimeError(f'Expected one installed entry point; found {len(installed)}')
        import sys
        cli = installed[0]
        print(run(sys.executable, str(cli.parent/'rules.py'), 'validate'))
        policy = ROOT/'examples'/'minimal-policy.json'
        result = json.loads(run(sys.executable, str(cli), 'audit', '--project', str(ROOT),
                            '--policy', str(policy), '--out', str(home/'evidence')))
        if result['decision'] != 'eligible_for_scoped_review':
            raise RuntimeError(result)
        print(f"Installed WDES {cli.parents[3].name}: {result['decision']}")


if __name__ == '__main__':
    main()
