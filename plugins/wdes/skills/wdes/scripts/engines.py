"""Explicit, scoped adapters. No installer, shell expansion or implicit project commands."""
import fnmatch
import json
import os
import signal
import shutil
import subprocess
import sys
from pathlib import Path

from evidence import digest, inside, issue, nonempty
from browser_checks import browser_check

ENGINE_VERSION = '0.1.35'
ENGINE_HASHES = {
    '04bf9aec5d6718aac12c67576d693fee6c7e1b72c6fa98248ab27a69c18d1f34',
    '3bce91eaf57f9a1a6395e745236fe5a3238ba6c122098e5a66bcf2cfd511f7e2',
    '51a8991b6326c714051179a87319061be06a78cfb1952b6fb09fb6793ae35a09',
    'a11f6e63263cb2f8e7500aea6c1f9a46194a7ed305c2c22054f166c019fb8334',
    'e1c43dcb3affab0c6a06e37ecdba4a81f10f05b904ae918164636542901e1bd8'
}
HERE = Path(__file__).resolve().parent


def execute(argv, cwd, ctx, label, *, stdin=None):
    if not isinstance(argv, list) or not argv or not all(nonempty(x) for x in argv):
        raise ValueError('Use a nonempty command argument array')
    key = ctx['id'] + '-' + label
    out, err = (ctx['bundle'] / (key + s) for s in ('.out', '.err'))
    with out.open('xb') as stdout, err.open('xb') as stderr:
        with subprocess.Popen(argv, cwd=cwd, stdin=subprocess.PIPE if stdin is not None else subprocess.DEVNULL,
                              stdout=stdout, stderr=stderr, start_new_session=os.name == 'posix') as proc:
            try:
                proc.communicate(input=stdin, timeout=ctx['timeout'])
            except subprocess.TimeoutExpired:
                if os.name == 'posix':
                    os.killpg(proc.pid, signal.SIGKILL)
                else:
                    proc.kill()
                proc.wait()
                ctx['commands'].append(dict(argv=argv, exit=proc.returncode,
                                       timeout=True, stdout=out.name, stderr=err.name))
                raise ValueError(f'{label} exceeded {ctx["timeout"]} seconds')
    ctx['commands'].append({'argv': argv, 'exit': proc.returncode, 'stdout': out.name, 'stderr': err.name})
    return proc.returncode, out


def file_list(root, check):
    files = check.get('files')
    if not isinstance(files, list) or not files or len(files) != len(set(files)):
        raise ValueError('An explicit nonempty list of unique files is required')
    for file in files:
        if not inside(root, file).is_file():
            raise ValueError(f'Missing file: {file}')
    return files


def run_engine(check, root, ctx):
    kind, target = check['type'], check['target']
    if kind == 'browser':
        return browser_check(check, root, ctx)
    if kind == 'command':
        if not ctx['allow_commands']:
            raise ValueError('Project command requires --run-commands')
        argv = check['argv']
        code, _ = execute(argv, root, ctx, 'command')
        if code != 0:
            raise ValueError(f'Command returned {code}; inspect stderr/stdout')
        exe = (root / argv[0]).resolve() if Path(argv[0]
                                                 ).parent != Path('.') or argv[0].startswith('.') else shutil.which(argv[0])
        if not exe:
            raise ValueError('Cannot identify command executable')
        return argv[0], digest(Path(exe).read_bytes()), []
    if kind == 'review':
        if not nonempty(check.get('reviewer')):
            raise ValueError('A named reviewer is required')
        path = inside(root, check['file'])
        evidence = json.loads(path.read_text())
        if evidence.get('target') != target or evidence.get('reviewer') != check['reviewer'] or not nonempty(evidence.get('observation')):
            raise ValueError('Review record lacks matching reviewer, target or observation')
        if evidence.get('decision') not in ('accept', 'reject'):
            raise ValueError('Review decision must be accept or reject')
        if not nonempty(evidence.get('revision')):
            raise ValueError('Review record needs a revision label')
        expected = {f: digest(inside(root, f).read_bytes()) for f in file_list(root, check)}
        if evidence.get('files') != expected:
            raise ValueError('Reviewed file contents differ from the current scope')
        shutil.copyfile(path, ctx['bundle'] / (ctx['id'] + '-review.json'))
        findings = [] if evidence['decision'] == 'accept' else [
            issue(None, 'review-rejected', target, evidence['observation'], domain='project')]
        return 'human review / ' + check['reviewer'], evidence['revision'], findings
    if kind == 'architecture':
        base = check['base']
        paths = check['protected']
        if not isinstance(paths, list) or not paths or not all(nonempty(p) for p in paths) or not nonempty(base) or base.startswith('-'):
            raise ValueError('Specify a base commit and protected path patterns')
        changed = set()
        for name, args in [('diff', ['diff', '--no-renames', '--name-only', '-z', base, '--']),
                           ('untracked', ['ls-files', '--others', '--exclude-standard', '-z'])]:
            code, out = execute(['git', *args], root, ctx, name)
            if code:
                raise ValueError('Cannot determine changes against project base')
            changed.update(filter(None, out.read_bytes().decode().split('\x00')))
        return 'WDES git scope', '1', [issue('ENG-003', 'protected-path', file, 'Changed protected file: '+file,
                                             domain='project') for file in sorted(changed)
                                       if any(fnmatch.fnmatchcase(file, p) for p in paths)]
    files = file_list(root, check)
    if kind == 'budget':
        maximum = check.get('max_bytes')
        if type(maximum) is not int or maximum < 1:
            raise ValueError('A positive project byte budget is required')
        sizes = {f: inside(root, f).stat().st_size for f in files}
        ctx['measurements'] = {'bytes': sizes, 'total_bytes': sum(sizes.values()), 'budget': maximum}
        total = sum(sizes.values())
        return 'WDES byte budget', '1', ([] if total <= maximum else
                                         [issue('PERF-002', 'asset-bytes', target, f'{total} bytes exceeds approved {maximum}', domain='project')])
    if kind == 'tokens':
        props = check.get('properties')
        if (not isinstance(props, dict) or not props or not all(isinstance(v, list) and v and all(nonempty(x) for x in v) for v in props.values())
                or any(Path(f).suffix.lower() != '.css' for f in files)):
            raise ValueError('Token check needs CSS files and per-property approved values')
        code, out = execute(['node', str(HERE/'tokens.cjs')], root, ctx,
                            'tokens', stdin=json.dumps(check).encode())
        if code:
            raise ValueError('CSS parsing failed or project PostCSS unavailable')
        data = json.loads(out.read_bytes())
        return 'PostCSS / WDES tokens', data['version']+'/1', [
            issue('UI-004', 'token-value',
                  f['file'], f'Line {f["line"]}: {f["message"]}', anchor=f['anchor'], domain='project')
            for f in data['findings']]
    if kind != 'impeccable':
        raise ValueError(f'Unknown adapter {kind}')
    if any(Path(f).suffix.lower() not in {'.css', '.html', '.tsx', '.jsx', '.vue', '.svelte'} for f in files):
        raise ValueError('Unsupported static scan target')
    binary = os.environ.get('WDES_IMPECCABLE_BIN')
    if not binary or not Path(binary).is_file() or digest(Path(binary).read_bytes()) not in ENGINE_HASHES:
        raise ValueError('Pinned Impeccable engine binary unavailable or checksum mismatch')
    argv = [str(Path(binary).resolve()), 'detect', '--no-config',
            '--sarif', *[str(inside(root, f)) for f in files]]
    code, out = execute(argv, root, ctx, 'impeccable')
    if code not in (0, 2):
        raise ValueError(f'Impeccable scan failed (exit {code})')
    data = json.loads(out.read_bytes())
    run, = data['runs']
    invocation, = run['invocations']
    if (data['version'] != '2.1.0' or run['tool']['driver']['name'] != 'impeccable' or
            invocation['executionSuccessful'] is not True or not isinstance(run['results'], list)
            or (code == 2 and not run['results'])):
        raise ValueError('Incomplete or inconsistent Impeccable SARIF')
    found = []
    for entry in run['results']:
        physical = (entry.get('locations') or [{}])[0].get('physicalLocation', {})
        location = physical.get('artifactLocation', {}).get('uri', target)
        native, message = entry['ruleId'], entry['message']['text']
        found.append(issue(None, native, location, message, 'low', anchor=str(physical.get('region', {}).get('startLine', ''))+':'+message,
                           confidence='suspected', domain='advisory'))
    return 'Impeccable', ENGINE_VERSION, found
