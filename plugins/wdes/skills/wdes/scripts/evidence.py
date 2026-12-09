"""Evidence bundles and release policy. All user-supplied paths are project-relative."""
import hashlib
import json
from datetime import date
from pathlib import Path

GATES = tuple(f'QG-{i:02}' for i in range(1, 8))
SCHEMA = 2
TYPES = {'command', 'tokens', 'architecture', 'budget', 'browser', 'impeccable', 'review'}
SEVERITIES = ('critical', 'high', 'medium', 'low')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return digest(json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode())


def inside(root, relative):
    if not isinstance(relative, str) or not relative or Path(relative).is_absolute():
        raise ValueError(f'Expected a relative path: {relative!r}')
    path = (root / relative).resolve()
    if not path.is_relative_to(root.resolve()):
        raise ValueError(f'Path outside root: {relative}')
    return path


def read_json(path):
    def unique(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError(f'Duplicate JSON key: {key}')
            result[key] = value
        return result
    return json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=unique)


def write_json(path, data):
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def nonempty(value):
    return isinstance(value, str) and bool(value.strip())


def policy_checks(policy):
    if not isinstance(policy, dict) or not all(nonempty(policy.get(k)) for k in ('project', 'scope')):
        raise ValueError('Policy needs a project identity and scope')
    if type(policy.get('allow_existing_noncritical', False)) is not bool:
        raise ValueError('allow_existing_noncritical must be boolean')
    gates = policy.get('gates')
    if not isinstance(gates, dict) or set(gates) != set(GATES):
        raise ValueError('Declare each of QG-01 through QG-07 exactly once')
    checks = {}
    for gate, plan in gates.items():
        if not isinstance(plan, dict):
            raise ValueError(f'{gate}: expected an object')
        if 'not_applicable' in plan:
            if set(plan) != {'not_applicable'} or not nonempty(plan['not_applicable']):
                raise ValueError(f'{gate}: supply a reason for exclusion')
            continue
        if not isinstance(plan.get('checks'), list) or not plan['checks']:
            raise ValueError(f'{gate}: declare checks or justify exclusion')
        for check in plan['checks']:
            if not isinstance(check, dict):
                raise ValueError(f'{gate}: invalid check')
            key = check.get('id')
            if not nonempty(key) or not key.isascii() or not key.replace('-', '').isalnum() or key in checks:
                raise ValueError(f'{gate}: invalid or repeated check ID {key!r}')
            if check.get('type') not in TYPES or not nonempty(check.get('target')):
                raise ValueError(f'{key}: known type and explicit target required')
            if check['type'] == 'browser' and 'first_screen' in check:
                from first_screen import targets
                targets(check['first_screen'])
            checks[key] = (gate, check)
    if not checks:
        raise ValueError('A scope with no checks cannot be assessed')
    from site_coverage import validate_matrix
    validate_matrix(policy, checks)
    return checks


def issue(rule, native, location, message, severity='high', *, anchor='', confidence='confirmed', domain='product'):
    if not all(nonempty(s) for s in (native, location, message)) or severity not in SEVERITIES:
        raise ValueError('Incomplete finding')
    return dict(rule=rule, native=native, location=location, anchor=anchor, message=message,
                severity=severity, confidence=confidence, domain=domain)


def key_for(item):
    return canonical([item['rule'] or item['native'], item['location'], item['anchor']])


def exceptions(policy):
    result = {}
    entries = policy.get('exceptions', [])
    if not isinstance(entries, list):
        raise ValueError('Exceptions must be an array')
    for item in entries:
        if not all(nonempty(item.get(k)) for k in ('fingerprint', 'reason', 'owner', 'reference', 'expires')):
            raise ValueError(
                'Exception needs exact fingerprint, approval reference, owner, reason and expiry')
        fp = item['fingerprint']
        if len(fp) != 64 or any(c not in '0123456789abcdef' for c in fp):
            raise ValueError('Exception needs a lowercase SHA-256 fingerprint')
        date.fromisoformat(item['expires'])
        if item['fingerprint'] in result:
            raise ValueError('Repeated exception fingerprint')
        result[item['fingerprint']] = item
    return result


def assess(bundle, policy, baseline=None):
    checks = policy_checks(policy)
    exemptions = exceptions(policy)
    config = canonical(policy)
    run = read_json(bundle / 'run.json')
    if run.get('schema') != SCHEMA or run.get('policy') != config or run.get('project') != policy['project']:
        raise ValueError('Missing or mismatched run, project or policy')
    rows = run['records']
    if not isinstance(rows, list) or len(rows) != len(checks) or {v['id'] for v in rows} != set(checks):
        raise ValueError('Run has missing, duplicate or unexpected checks')
    previous = {}
    if baseline is not None:
        # Re-verify the baseline evidence instead of trusting an exported summary.
        old = assess(baseline, policy)
        previous = {f['fingerprint']: f for f in old['findings']}
    groups, incomplete, violations = {}, [], set()
    gate_status = {g: 'NOT APPLICABLE' for g in GATES}
    records, first_screen = [], []
    for row in rows:
        name = row['id']
        gate, check = checks[name]
        filename = f'{name}.json'
        path = inside(bundle, filename)
        if digest(path.read_bytes()) != row['sha256']:
            raise ValueError(f'{name}: modified evidence')
        record = read_json(path)
        if (record.get('id'), record.get('gate'), record.get('target'), record.get('type')) != (
                name, gate, check['target'], check['type']):
            raise ValueError(f'{name}: evidence does not match scope')
        state = record['state']
        if state == 'incomplete' and not nonempty(record.get('detail')):
            raise ValueError(f'{name}: incomplete result needs a reason')
        if state not in ('complete', 'incomplete') or not nonempty(record.get('tool')) or not nonempty(record.get('version')):
            raise ValueError(f'{name}: invalid execution record')
        if 'commands' not in record or not isinstance(record.get('artifacts'), dict) or not isinstance(record.get('findings'), list):
            raise ValueError(f'{name}: missing evidence metadata')
        if state == 'complete':
            if record['type'] == 'budget':
                metrics = record['measurements']
                if not metrics['bytes'] or sum(metrics['bytes'].values()) != metrics['total_bytes']:
                    raise ValueError(f'{name}: missing byte measurements')
            elif not record['artifacts']:
                raise ValueError(f'{name}: missing underlying evidence')
            if record['type'] not in ('review', 'budget') and not record['commands']:
                raise ValueError(f'{name}: missing execution provenance')
        for rel, checksum in record['artifacts'].items():
            if digest(inside(bundle, rel).read_bytes()) != checksum:
                raise ValueError(f'{name}: artifact changed: {rel}')
        if state == 'complete' and check['type'] == 'browser':
            data = record.get('measurements', {})
            if 'first_screen' in check:
                from first_screen import verify_targets
                verify_targets(check['first_screen'], data.get('first_screen'))
            if 'route' in check and data.get('opened_path') != check['route']:
                raise ValueError(f'{name}: missing route readiness evidence')
            if 'flow' in check and data.get('flow_state') not in ('passed', 'failed'):
                raise ValueError(f'{name}: missing flow outcome')
            numbers = [s for s in check.get('steps', []) if s.get('action') == 'fill_number']
            if numbers:
                observed = data.get('number_inputs', [])
                if len(numbers) != len(observed) or any(
                    n.get('variant') != o.get('variant') or n.get('method', 'fill') != o.get('method') or
                    check.get('locale', 'en-US') != o.get('locale') or not nonempty(o.get('value'))
                    for n, o in zip(numbers, observed)
                ):
                    raise ValueError(f'{name}: missing localized input evidence')
        records.append(record)
        if 'first_screen' in check:
            old_record = read_json(baseline / filename) if baseline is not None else {}
            comparable = (record['state'] == old_record.get('state') == 'complete' and record['version'] == old_record.get('version'))
            prior = {t['id']: t for t in old_record.get('measurements', {}).get('first_screen', [])} if comparable else {}
            for target in record.get('measurements', {}).get('first_screen', []):
                previous_top = prior.get(target['id'], {}).get('top_px')
                delta = target['top_px'] - previous_top if previous_top is not None and 'top_px' in target else None
                first_screen.append(dict(check=name, route=check.get('route', record.get('measurements', {}).get('opened_path', check['target'])),
                                         target=check['target'], viewport=check['viewport'],
                                         delta_top_px=delta, **target))
        if state == 'incomplete':
            incomplete.append({'id': name, 'reason': record['detail']})
            gate_status[gate] = 'NOT RUN'
        elif gate_status[gate] == 'NOT APPLICABLE':
            gate_status[gate] = 'PASS'
        for item in record['findings']:
            fid = key_for(item)
            source = dict(check=name, engine=record['tool'], version=record['version'], native=item['native'],
                          location=item['location'], message=item['message'], severity=item['severity'],
                          confidence=item['confidence'], evidence=filename, gate=gate)
            group = groups.setdefault(fid, dict(fingerprint=fid, rule=item['rule'], location=item['location'],
                                                anchor=item['anchor'], severity=item['severity'], sources=[],
                                                blockers=[], signatures=[]))
            signature = canonical([name, record['tool'], record['version'], check, config])
            group['signatures'].append(signature)
            group['sources'].append(source)
            group['severity'] = min((group['severity'], item['severity']), key=SEVERITIES.index)
            if item['confidence'] == 'confirmed' and item['domain'] != 'advisory':
                group['blockers'].append([gate, item['domain'], item['severity']])
    for fid, group in groups.items():
        old = previous.get(fid)
        sigs = set(group['signatures'])
        comparable = baseline is not None and not old_incomplete(baseline, group, bundle)
        group['origin'] = ('existing' if comparable and old and sigs == set(old['signatures'])
                           else 'new' if comparable and old is None else 'unknown')
        waiver = exemptions.get(fid)
        group['exception'] = waiver
        for gate, domain, severity in group.pop('blockers'):
            waived = (waiver and domain == 'project' and severity != 'critical' and
                      date.fromisoformat(waiver['expires']) >= date.today())
            if not waived and (severity == 'critical' or group['origin'] != 'existing'
                               or not policy.get('allow_existing_noncritical', False)):
                gate_status[gate] = 'FAIL'
                violations.add(fid)
    reasons = {g: p['not_applicable'] for g, p in policy['gates'].items() if 'not_applicable' in p}
    decision = 'blocked' if violations else 'insufficient_evidence' if incomplete else 'eligible_for_scoped_review'
    result = dict(schema=SCHEMA, project=policy['project'], scope=policy['scope'], decision=decision,
                gates=gate_status, exclusions=reasons, incomplete=incomplete, findings=list(groups.values()))
    if first_screen:
        result['first_screen'] = first_screen
    if 'coverage' in policy:
        from site_coverage import matrix
        result['coverage'] = matrix(policy['coverage'], checks, records)
    return result


def old_incomplete(baseline, group, bundle):
    for source in group['sources']:
        filename = source['evidence']
        old, new = read_json(baseline / filename), read_json(bundle / filename)
        if old['state'] != 'complete' or old['version'] != new['version'] or old['tool'] != new['tool']:
            return True
    return False
