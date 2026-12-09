"""Measure declared first-screen targets before any browser action scrolls the page."""
from evidence import issue, nonempty

GEOMETRY = """async element => {
  const box = element.getBoundingClientRect();
  const entry = await new Promise(resolve => {
    const observer = new IntersectionObserver(([value]) => { observer.disconnect(); resolve(value); });
    observer.observe(element);
  });
  const r = entry.intersectionRect;
  const painted = element.checkVisibility({opacityProperty:true,visibilityProperty:true});
  let hits = 0;
  if (painted && r.width > 0 && r.height > 0) {
    for (const x of [.15,.5,.85]) for (const y of [.15,.5,.85]) {
      const top = document.elementFromPoint(r.left + r.width*x, r.top + r.height*y);
      if (top && (element.contains(top) || (top.contains(element) && getComputedStyle(element).pointerEvents === 'none'))) hits++;
    }
  }
  const state = !painted || box.height === 0 || box.width === 0 ? 'hidden'
    : r.width <= 0 || r.height <= 0 ? 'outside'
    : hits === 0 ? 'covered' : entry.intersectionRatio < .999 || hits < 9 ? 'partial' : 'full';
  return {state, top_px:Math.round(box.top), bottom_px:Math.round(box.bottom),
    distance_below_px:Math.max(0,Math.round(box.top - document.documentElement.clientHeight)),
    intersection_ratio:Math.round(entry.intersectionRatio*1000)/1000, exposed_samples:hits};
}"""


def targets(config):
    if not isinstance(config, list) or not config:
        raise ValueError('first_screen needs at least one target')
    seen = set()
    for item in config:
        if not isinstance(item, dict) or not nonempty(item.get('id')) or not nonempty(item.get('selector')):
            raise ValueError('First-screen targets require an id and selector')
        if item['id'] in seen or type(item.get('required', False)) is not bool:
            raise ValueError('Duplicate first-screen id or invalid required flag')
        seen.add(item['id'])
    return config


def measure_first_screen(page, check, found, gaps):
    observations = []
    for item in targets(check['first_screen']):
        element = page.locator(item['selector'])
        count = element.count()
        row = {'id': item['id'], 'selector': item['selector']}
        if count != 1:
            row.update(state='unmeasured', matches=count)
            gaps.append(f"First-screen {item['id']}: selector matched {count} elements")
        else:
            row.update(element.evaluate(GEOMETRY))
            if row['state'] != 'full':
                domain = 'project' if item.get('required') else 'advisory'
                message = f"{item['id']}: {row['state']} in the initial viewport (top {row['top_px']} CSS px)"
                found.append(issue(None, 'first-screen-visibility', check['target'], message, 'medium' if item.get('required') else 'low',
                                   domain=domain, anchor=f"{item['id']}@{check['viewport'][0]}x{check['viewport'][1]}"))
        observations.append(row)
    return observations


def verify_targets(config, observations):
    if not isinstance(observations, list) or len(observations) != len(config):
        raise ValueError('Missing first-screen measurements')
    for item, row in zip(config, observations):
        if (row.get('id') != item['id'] or row.get('selector') != item['selector'] or
            row.get('state') not in ('hidden', 'outside', 'covered', 'partial', 'full') or
            any(type(row.get(field)) is not int for field in ('top_px', 'bottom_px', 'distance_below_px', 'exposed_samples')) or
            type(row.get('intersection_ratio')) not in (int, float) or not 0 <= row['intersection_ratio'] <= 1 or
            not 0 <= row['exposed_samples'] <= 9):
            raise ValueError(f"Incomplete first-screen evidence: {item['id']}")
