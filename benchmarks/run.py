"""Run the ADR fixtures against real adapters. Keep each evidence bundle in --out."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import shutil
import tempfile
from pathlib import Path
import sys
import threading
import time

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'plugins/wdes/skills/wdes/scripts'))
from wdes import audit
from evidence import GATES, assess, write_json


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass


def policy(fixture, gate, checks):
    gates = {g: {'not_applicable': 'Outside this individual benchmark case'} for g in GATES}
    gates[gate] = {'checks': checks}
    return dict(project='wdes-fixtures', scope=fixture, gates=gates)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--port', type=int, default=0)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=False)
    fixture = ROOT/'benchmarks/fixture'
    http = ThreadingHTTPServer(('127.0.0.1', args.port), partial(Quiet, directory=fixture))
    thread = threading.Thread(target=http.serve_forever, daemon=True)
    thread.start()
    cases = []

    def run(case, gate, checks, decision, rule=None, baseline=None, extra=None):
        p = policy(case, gate, checks)
        if extra:
            p.update(extra)
        bundle = args.out/(case if baseline is None else case+'-current')
        t = time.monotonic()
        result = audit(fixture, p, bundle, None if baseline is None else baseline, False)
        found = result['findings']
        matched = result['decision'] == decision and (rule is None or any(f['rule'] == rule for f in found))
        cases.append(dict(case=case, expected=decision, observed=result['decision'], match=matched,
                          findings=len(found), native=[s['native'] for f in found for s in f['sources']],
                          duration_s=round(time.monotonic()-t, 3), gaps=result['incomplete']))
        return result, bundle

    def browser(case, **kw):
        return dict(id=case.lower(), type='browser', target='settings/'+case,
                    url=f'http://127.0.0.1:{http.server_port}/settings.html?fixture={case}',
                    viewport=[320, 720], ready='main', **kw)
    try:
        run('F01', 'QG-04', [browser('F01', axe_rules=['button-name',
            'color-contrast'], reflow=True)], 'eligible_for_scoped_review')
        run('F02', 'QG-04', [browser('F02', axe_rules=['button-name'])], 'blocked', 'A11Y-002')
        run('F03', 'QG-04', [browser('F03', axe_rules=['color-contrast'])], 'blocked', 'A11Y-003')
        run('F04', 'QG-05', [browser('F04', reflow=True)], 'blocked', 'RWD-003')
        token = dict(id='css', type='tokens', target='settings/component',
                     files=['approved.css'], properties={'color': ['var(--ink)']})
        run('F05', 'QG-02', [token], 'eligible_for_scoped_review')
        drift = dict(token, files=['drift.css'])
        run('F06', 'QG-02', [drift], 'blocked', 'UI-004')
        run('F07', 'QG-03', [browser('F07', steps=[{'action': 'press', 'selector': '#save', 'key': 'Enter'},
            {'action': 'expect_text', 'selector': '#status', 'value': 'Kaydedildi'}])], 'blocked', 'ENG-005')
        run('F08', 'QG-02', [dict(id='missing', type='impeccable',
            target='absent file', files=['absent.css'])], 'insufficient_evidence')
        double = browser('F02', axe_rules=['button-name'])
        native = browser('F02', named_controls=['#save'])
        native['id'] = 'chromium-tree'
        res, _ = run('F09', 'QG-04', [double, native], 'blocked', 'A11Y-002')
        cases[-1]['match'] &= len(res['findings']) == 1 and len(res['findings'][0]['sources']) == 2
        params = dict(allow_existing_noncritical=True)
        _, base = run('F10', 'QG-02', [drift], 'blocked', 'UI-004', extra=params)
        res, _ = run('F10', 'QG-02', [drift], 'eligible_for_scoped_review',
                     'UI-004', baseline=base, extra=params)
        cases[-1]['match'] &= res['findings'][0]['origin'] == 'existing'
        checks = []
        for state, label in [('empty', 'Kayıt bulunamadı'), ('loading', 'Tercihler yükleniyor'), ('error', 'Tercihler yüklenemedi')]:
            for theme in ['light', 'dark']:
                c = browser('F11', theme=theme, reflow=True, steps=[
                            {'action': 'expect_text', 'selector': '#status', 'value': label}])
                c.update(id=state+'-'+theme, url=c['url']+'&state='+state)
                checks.append(c)
        run('F11', 'QG-05', checks, 'eligible_for_scoped_review')
        invalid = args.out/'F12'
        invalid.mkdir()
        write_json(invalid/'run.json',
                   {'gates': [{'id': 'QG-01', 'status': 'PASS', 'evidence': 'looks good'}]})
        try:
            assess(invalid, policy('F12', 'QG-01', [dict(id='unit', type='command', target='unit suite')]))
        except ValueError:
            rejected = True
        else:
            rejected = False
        cases.append(dict(case='F12', match=rejected,
                     observed='insufficient_evidence' if rejected else 'accepted'))
        res, _ = run('IMPECCABLE', 'QG-02', [dict(id='engine', type='impeccable', target='decoration', files=['detector.css'])],
                     'eligible_for_scoped_review')
        cases[-1]['match'] &= bool(res['findings'])
        run('PERF', 'QG-06', [browser('F01', dom_ready_budget_ms=10000)], 'eligible_for_scoped_review')
        # Establish a synthetic reference in temporary storage. Never update a product-owned baseline.
        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            shot = browser('F01', snapshot={'capture': True})
            prep = policy('reference preparation', 'QG-05', [shot])
            ref = args.out/'visual-reference'
            captured = audit(project, prep, ref, None, False)
            if captured['decision'] != 'insufficient_evidence':
                raise ValueError('Capturing alone must not approve a screenshot')
            for ext in ('.png', '.json'):
                shutil.copyfile(ref/('f01-screen'+ext), project/('approved'+ext))
            shot['snapshot'] = {'baseline': 'approved.png'}
            for case, source, expected in [('VIS-SAME', 'F01', 'eligible_for_scoped_review'), ('VIS-DIFF', 'F03', 'blocked')]:
                shot['url'] = shot['url'].split('?')[0]+'?fixture='+source
                p = policy(case, 'QG-05', [shot])
                res = audit(project, p, args.out/case, None, False)
                cases.append(dict(case=case, observed=res['decision'],
                             expected=expected, match=res['decision'] == expected))
    finally:
        http.shutdown()
        http.server_close()
        thread.join()
        write_json(args.out/'results.json', cases)
    seeded = {'F02': 'A11Y-002', 'F03': 'A11Y-003', 'F04': 'RWD-003', 'F06': 'UI-004', 'F07': 'ENG-005'}
    measured = [c for c in cases if c['case'] in set(seeded) | {'F01', 'F05'}]
    tp = fp = fn = 0
    for case in measured:
        findings = json.loads((args.out/case['case']/'assessment.json').read_text())['findings']
        matches = sum(1 for f in findings if f['rule'] == seeded.get(case['case'], ''))
        tp += int(matches > 0)
        fp += len(findings)-int(matches > 0)
        fn += int(case['case'] in seeded and matches == 0)
    metrics = dict(population='F01–F07 seeded defects and clean controls', tp=tp, fp=fp, fn=fn,
                   precision=tp/(tp+fp) if tp+fp else None, recall=tp/(tp+fn) if tp+fn else None)
    write_json(args.out/'metrics.json', metrics)
    print(json.dumps(metrics))
    for case in cases:
        print(f"{case['case']:<12} {case['observed']:<28} {'OK' if case['match'] else 'MISMATCH'}", flush=True)
        if not case['match']:
            print(json.dumps(case, ensure_ascii=False))
    return int(not all(c['match'] for c in cases))


if __name__ == '__main__':
    sys.exit(main())
