#!/usr/bin/env python3
"""Read WDES Markdown tables, query rules and validate audit report structure.

Standard library only. Does not inspect target code, render pages, or certify conformance.
"""
import argparse
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
STANDARD = ROOT / 'references' / 'standard'
VERSION = '1.0.0'
FILES = ('STANDARD.md', 'VISUAL_DESIGN.md', 'UX_PATTERNS.md', 'ACCESSIBILITY.md',
         'RESPONSIVE.md', 'ENGINEERING.md', 'PERFORMANCE.md')
LEVELS = {'MUST', 'MUST NOT', 'SHOULD', 'SHOULD NOT', 'MAY'}
ID = re.compile(r'^[A-Z0-9]+-[0-9]{3}$')
ROW = re.compile(r'^\|\s*[A-Z0-9]+-[0-9]{3}\s*\|')


def catalog(directory=STANDARD):
    rules = {}
    for name in FILES:
        for number, line in enumerate((directory / name).read_text(encoding='utf-8').splitlines(), 1):
            if not ROW.match(line):
                continue
            cells = [c.strip().replace(r'\|', '|') for c in re.split(r'(?<!\\)\|', line.strip())[1:-1]]
            if len(cells) != 5:
                raise ValueError(f'{name}:{number}: expected five columns')
            key, level, rule, verification, basis = cells
            if not ID.fullmatch(key) or level not in LEVELS or not all(cells):
                raise ValueError(f'{name}:{number}: invalid rule')
            if key in rules:
                raise ValueError(f'duplicate rule {key}')
            rules[key] = dict(id=key, level=level, rule=rule, verification=verification,
                              basis=basis, reference=f'{name}:{number}')
    return rules


def validate_report_shape(report, rules):
    errors = []
    if not isinstance(report, dict):
        return ['report must be an object']
    def required_text(obj, fields, path):
        for field in fields:
            if not isinstance(obj.get(field), str) or not obj[field].strip():
                errors.append(f'{path}.{field}: nonempty string required')
    required_text(report, ('scope', 'environment', 'baseline'), 'report')
    if report.get('standard_version') != VERSION:
        errors.append(f'report.standard_version must equal {VERSION}')
    for name, allowed, fields in (
        ('findings', None, ('id','rule','severity','origin','status','evidence','impact','recommendation','verification')),
        ('gates', {f'QG-{i:02}' for i in range(1,8)}, ('id','status','evidence')),
    ):
        entries = report.get(name)
        if not isinstance(entries, list):
            errors.append(f'report.{name}: list required')
            continue
        seen = set()
        for i, entry in enumerate(entries):
            path = f'report.{name}[{i}]'
            if not isinstance(entry, dict):
                errors.append(f'{path}: object required')
                continue
            required_text(entry, fields, path)
            key = entry.get('id')
            if isinstance(key, str):
                if key in seen:
                    errors.append(f'{path}.id: duplicate {key}')
                seen.add(key)
            def enum(field, choices):
                value = entry.get(field)
                if not isinstance(value, str) or value not in choices:
                    errors.append(f'{path}.{field}: invalid value')
            if name == 'findings':
                enum('rule', rules)
                enum('severity', {'critical','high','medium','low'})
                enum('origin', {'existing','new','unknown'})
                enum('status', {'confirmed','suspected','fixed','deferred'})
            else:
                enum('id', allowed)
                enum('status', {'PASS','FAIL','NOT RUN','NOT APPLICABLE'})
    limitations = report.get('limitations')
    if not isinstance(limitations, list) or any(not isinstance(v, str) or not v.strip() for v in limitations):
        errors.append('report.limitations: list of nonempty strings required (may be empty)')
    return errors


# Compatibility with the original Python entry point.
validate_report = validate_report_shape


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='command', required=True)
    for cmd in ('list', 'search', 'show'):
        p = sub.add_parser(cmd)
        if cmd in ('search','show'):
            p.add_argument('query')
        if cmd in ('list','search'):
            p.add_argument('--category', help='Rule prefix, e.g. UI, A11Y, PERF')
            p.add_argument('--level', choices=sorted(LEVELS))
        p.add_argument('--json', action='store_true')
    sub.add_parser('validate')
    p = sub.add_parser('validate-report-shape', aliases=['validate-report']); p.add_argument('file', type=Path)
    args = parser.parse_args(argv)
    try:
        rules = catalog()
        if args.command == 'validate':
            print(f'Valid catalog: {len(rules)} unique rules; core {VERSION}.')
            return 0
        if args.command in ('validate-report-shape','validate-report'):
            report = json.loads(args.file.read_text(encoding='utf-8'))
            errors = validate_report(report, rules)
            if errors:
                print('\n'.join(errors), file=sys.stderr)
                return 1
            print('Report structure and rule IDs valid. Evidence and conformance are NOT validated.')
            return 0
        if args.command == 'show':
            r = rules.get(args.query.upper()); matches = [r] if r else []
        else:
            matches = list(rules.values())
            if args.category:
                matches = [r for r in matches if r['id'].split('-')[0] == args.category.upper()]
            if args.level:
                matches = [r for r in matches if r['level'] == args.level]
            if args.command == 'search':
                words = args.query.casefold().split()
                matches = [r for r in matches if all(w in ' '.join(r.values()).casefold() for w in words)]
        if args.json:
            print(json.dumps(matches, ensure_ascii=False, indent=2))
        else:
            for r in matches:
                print(f"{r['id']} [{r['level']}] {r['rule']}\n  Verify: {r['verification']}\n  Basis: {r['basis']} ({r['reference']})\n")
            if not matches:
                print('No matching rules.', file=sys.stderr)
        return 0 if matches else 1
    except (ValueError, OSError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
