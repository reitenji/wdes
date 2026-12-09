"""Expected route/viewport matrix and observed task outcomes."""
from urllib.parse import urlsplit

from evidence import nonempty


def strings(values, field):
    if not isinstance(values, list) or not values or not all(nonempty(v) for v in values) or len(set(values)) != len(values):
        raise ValueError(f'{field} needs a nonempty list of unique strings')
    return values


def validate_matrix(policy, checks):
    config = policy.get('coverage')
    if config is None:
        if any('flow' in c or 'route' in c for _, c in checks.values()):
            raise ValueError('Declare a coverage matrix before assigning route or flow')
        return
    if not isinstance(config, dict):
        raise ValueError('coverage must be an object')
    routes = strings(config.get('routes'), 'coverage.routes')
    if any(not r.startswith('/') or r.startswith('//') or '?' in r or '#' in r for r in routes):
        raise ValueError('Use URL pathnames in coverage.routes')
    viewports = config.get('viewports')
    if not isinstance(viewports, list) or not viewports or any(
        not isinstance(v, list) or len(v) != 2 or not all(type(n) is int and 100 <= n <= 8192 for n in v) for v in viewports
    ) or len({tuple(v) for v in viewports}) != len(viewports):
        raise ValueError('coverage.viewports needs unique [width,height] pairs')
    flows = config.get('flows', {})
    if not isinstance(flows, dict) or set(flows) - set(routes):
        raise ValueError('Declare flows on known routes')
    for route, names in flows.items():
        strings(names, route)
    for _, check in checks.values():
        if 'route' not in check and 'flow' not in check:
            continue
        route = check.get('route')
        if (check['type'] != 'browser' or route not in routes or check.get('viewport') not in viewports or
                urlsplit(check.get('url', '')).path != route or not nonempty(check.get('ready'))):
            raise ValueError(f"{check['id']}: coverage requires a matching URL path, viewport and ready selector")
        if 'flow' in check:
            steps = check.get('steps') or []
            if (check['flow'] not in flows.get(route, []) or not steps or
                    not any(s.get('action') in ('fill', 'fill_number', 'press', 'click') for s in steps) or
                    steps[-1].get('action') not in ('expect_text', 'expect_visible', 'expect_value')):
                raise ValueError(f"{check['id']}: declare a flow, perform an action and end with an assertion")


def matrix(config, checks, records):
    cells = {(r, tuple(v)): {'route': r, 'viewport': v, 'opened': False, 'checks': [],
             'flows': {f: 'untested' for f in config.get('flows', {}).get(r, [])}}
             for r in config['routes'] for v in config['viewports']}
    priority = ['untested', 'passed', 'incomplete', 'failed']
    for record in records:
        check = checks[record['id']][1]
        if 'route' not in check:
            continue
        cell = cells[check['route'], tuple(check['viewport'])]
        data = record.get('measurements', {})
        cell['checks'].append(record['id'])
        opened = data.get('opened_path') == check['route']
        cell['opened'] |= opened
        if 'flow' in check:
            state = data.get('flow_state', 'incomplete') if opened else 'incomplete'
            old = cell['flows'][check['flow']]
            cell['flows'][check['flow']] = max([state, old], key=priority.index)
    values = list(cells.values())
    for cell in values:
        states = set(cell['flows'].values())
        if not cell['opened']:
            cell['status'] = 'unopened'
        elif not states or states == {'untested'}:
            cell['status'] = 'opened_only'
        elif states == {'passed'}:
            cell['status'] = 'verified'
        else:
            cell['status'] = 'failed' if 'failed' in states else 'partial'
    counts = {s: sum(list(cell['flows'].values()).count(s) for cell in values) for s in priority}
    return dict(expected=len(values), opened=sum(c['opened'] for c in values), flow_counts=counts, cells=values)
