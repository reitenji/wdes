#!/usr/bin/env python3
"""WDES scoped audit, release assessment, inventory and SARIF export."""
import argparse
import json
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from datetime import datetime, timezone

from evidence import (SCHEMA, assess, canonical, digest, exceptions, inside, policy_checks,
                      read_json, write_json)
from engines import run_engine
from rules import VERSION

EXIT = {'eligible_for_scoped_review': 0, 'blocked': 1, 'insufficient_evidence': 2}


def inventory(root):
    r = subprocess.run(['git', 'ls-files', '-co', '--exclude-standard', '-z'], cwd=root, capture_output=True)
    if r.returncode:
        raise ValueError('Inventory needs a Git checkout')
    paths = sorted(set(p for p in r.stdout.decode().split('\x00') if p))
    manifests = [p for p in paths if Path(p).name == 'package.json' and 'node_modules' not in Path(p).parts]
    packages = {}
    for path in manifests:
        data = read_json(inside(root, path))
        deps = sorted(set(data.get('dependencies', {})) | set(data.get('devDependencies', {})))
        packages[path] = dict(dependencies=deps, scripts=sorted(data.get('scripts', {})))
    return dict(packages=packages, candidates={
        name: [p for p in paths if any(s in p.lower() for s in terms)][:60]
        for name, terms in {'tokens': ['token', 'theme'], 'components': ['/ui/', 'components/'],
                            'routing': ['routes/', 'router', '/page.'], 'instructions': ['agents.md', 'project_profile.md'],
                            'tests': ['.test.', '.spec.', '/tests/', 'e2e/']}.items()})


def audit(project, policy, out, baseline, allow_commands):
    checks = policy_checks(policy)
    exceptions(policy)
    if out.exists():
        raise ValueError('Choose a new evidence directory; existing runs are immutable')
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as staging:
        bundle = Path(staging)/'bundle'
        bundle.mkdir()
        rows = []
        for name, (gate, check) in checks.items():
            ctx = dict(id=name, bundle=bundle, commands=[], gaps=[], allow_commands=allow_commands,
                       timeout=check.get('timeout', 45))
            if type(ctx['timeout']) is not int or not 1 <= ctx['timeout'] <= 600:
                raise ValueError(f'{name}: timeout must be 1–600 seconds')
            start = time.monotonic()
            detail, tool, version, found = '', check['type'], 'unavailable', []
            before = set(bundle.iterdir())
            try:
                tool, version, found = run_engine(check, project, ctx)
                detail = '; '.join(ctx['gaps'])
            except (OSError, ValueError, KeyError, TypeError, IndexError, RuntimeError) as exc:
                detail = str(exc) or type(exc).__name__
            artifacts = {p.name: digest(p.read_bytes()) for p in sorted(set(bundle.iterdir())-before)}
            rec = dict(id=name, gate=gate, type=check['type'], target=check['target'], tool=tool, version=version,
                       state='incomplete' if detail else 'complete', detail=detail, findings=found,
                       seconds=round(time.monotonic()-start, 4), commands=ctx['commands'], artifacts=artifacts)
            if 'measurements' in ctx:
                rec['measurements'] = ctx['measurements']
            path = bundle/(name+'.json')
            write_json(path, rec)
            rows.append(dict(id=name, sha256=digest(path.read_bytes())))
        git = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=project, capture_output=True, text=True)
        write_json(bundle/'run.json', dict(schema=SCHEMA, standard=VERSION, project=policy['project'], scope=policy['scope'],
                   revision=git.stdout.strip() if not git.returncode else None, policy=canonical(policy), records=rows,
                   created=datetime.now(timezone.utc).isoformat()))
        write_json(bundle/'policy.json', policy)
        result = assess(bundle, policy, baseline)
        write_json(bundle/'assessment.json', result)
        bundle.rename(out)
    return result


def sarif(result):
    rows = []
    for f in result['findings']:
        first = f['sources'][0]
        rows.append(dict(ruleId=f['rule'] or first['native'], level='note' if first['confidence'] == 'suspected' else 'warning',
                         message={'text': first['message']}, partialFingerprints={'wdes/v2': f['fingerprint']},
                         locations=[{'logicalLocations': [{'fullyQualifiedName': f['location']+' '+f['anchor']}]}],
                         properties={'origin': f['origin'], 'sources': f['sources']}))
    return {'version': '2.1.0', 'runs': [{'tool': {'driver': {'name': 'WDES', 'version': '2.2.0'}},
            'invocations': [{'executionSuccessful': not result['incomplete']}], 'results': rows}]}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    p = sub.add_parser('inventory')
    p.add_argument('project', type=Path)
    p = sub.add_parser('number-cases', help='Suggest localized input cases for a numeric field')
    p.add_argument('--locale', required=True, help='Product language tag, for example tr-TR')
    p.add_argument('--selector', required=True, help='Input locator from the project')
    p.add_argument('--kind', choices=('integer', 'decimal'), default='decimal')
    p = sub.add_parser('check-policy')
    p.add_argument('policy', type=Path)
    for action in ('audit', 'assess', 'sarif'):
        p = sub.add_parser(action)
        p.add_argument('--policy', required=True, type=Path)
        p.add_argument('--baseline', type=Path)
        if action == 'audit':
            p.add_argument('--project', type=Path, required=True)
            p.add_argument('--out', type=Path, required=True)
            p.add_argument('--run-commands', action='store_true')
        else:
            p.add_argument('bundle', type=Path)
    args = parser.parse_args(argv)
    try:
        if args.action == 'number-cases':
            from number_cases import suggest_cases
            print(json.dumps(suggest_cases(args.locale, args.selector, args.kind), indent=2, ensure_ascii=False))
            return 0
        if args.action == 'inventory':
            print(json.dumps(inventory(args.project.resolve()), indent=2))
            return 0
        policy = read_json(args.policy)
        if args.action == 'check-policy':
            count = len(policy_checks(policy))
            exceptions(policy)
            print(f'Valid policy with {count} checks.')
            return 0
        if args.action == 'audit':
            result = audit(args.project.resolve(), policy, args.out.resolve(),
                           args.baseline, args.run_commands)
        else:
            result = assess(args.bundle, policy, args.baseline)
        print(json.dumps(sarif(result) if args.action == 'sarif' else result, indent=2, ensure_ascii=False))
        return EXIT[result['decision']]
    except (ValueError, OSError, KeyError, IndexError, TypeError, AttributeError) as exc:
        print(json.dumps({'decision': 'insufficient_evidence', 'error': str(exc)}), file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
