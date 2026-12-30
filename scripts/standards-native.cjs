// Each Automatic example must also discriminate through the shipped audit CLI.
// A missing icon name is an A11Y-002 finding even when illustrating UI-011.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const checks = {
  'UI-004': [2, { type: 'tokens', files: ['tracking.css'], properties: { color: ['var(--action)'] } }],
  'UI-011': [4, { named_controls: ['button'] }, 'A11Y-002'],
  'A11Y-002': [4, { axe_rules: ['button-name'] }],
  'A11Y-003': [4, { axe_rules: ['color-contrast'] }],
  'A11Y-020': [4, { axe_rules: ['html-has-lang', 'document-title'] }],
  'ENG-005': [3, { steps: [
    { action: 'fill', selector: 'input', value: '12.50' },
    { action: 'press', selector: 'input', key: 'Enter' },
    { action: 'expect_text', selector: '[role=status]', value: 'Saved refund: $12.50' },
  ] }],
  'ENG-008': [3, { steps: [
    { action: 'press', selector: '#start', key: 'Enter' },
    { action: 'expect_visible', selector: '#retry' },
  ] }],
  'RWD-003': [5, { reflow: true }],
  'PERF-002': [6, { type: 'budget', files: ['core.js', 'pay.js'], max_bytes: 200000 }],
};

module.exports = function verify(cli, dir, cases, rules) {
  const ids = rules.filter(r => r.method === 'Automatic').map(r => r.id).sort();
  assert.deepEqual(ids, Object.keys(checks).sort(), 'Automatic examples need a native assertion');
  for (const id of ids) {
    const [number, options, finding = id] = checks[id];
    const gate = 'QG-0' + number;
    const gates = {};
    for (let i = 1; i <= 7; i++) gates['QG-0' + i] = { not_applicable: 'Outside ' + id + ' example' };
    const browser = options.type ? {} : { type: 'browser', url: 'index.html', viewport: [320, 720] };
    gates[gate] = { checks: [{ id: 'example', target: id, ...browser, ...options }] };
    const fixture = cases.find(c => c.id === id);
    for (const side of ['good', 'bad']) {
      const project = join(dir, id, side);
      mkdirSync(project, { recursive: true });
      const input = fixture[side];
      if (options.type === 'budget') {
        const [, core, pay] = input.match(/Current release\s+core\.js (\d+)\s+pay\.js (\d+)/);
        writeFileSync(join(project, 'core.js'), Buffer.alloc(Number(core)));
        writeFileSync(join(project, 'pay.js'), Buffer.alloc(Number(pay)));
      } else {
        writeFileSync(join(project, options.type === 'tokens' ? 'tracking.css' : 'index.html'), input);
      }
      const policy = join(project, 'policy.json');
      writeFileSync(policy, JSON.stringify({ project: 'examples', scope: fixture.task, gates }));
      const result = spawnSync(cli, ['audit', '--project', project, '--policy', policy,
        '--out', project + '-evidence'], { encoding: 'utf8' });
      assert.equal(result.status, side === 'good' ? 0 : 1, id + ' ' + side + ' ' + (result.stderr || result.stdout));
      const report = JSON.parse(result.stdout);
      assert.equal(report.gates[gate], side === 'good' ? 'PASS' : 'FAIL', id);
      if (side === 'bad') assert(report.findings.some(f => f.rule === finding), id);
    }
  }
  console.log('Native example pairs:', ids.length);
};
