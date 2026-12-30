// Parse only project-selected CSS declarations. Report exact approved-token violations.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const config = JSON.parse(fs.readFileSync(0, 'utf8'));
const projectRequire = createRequire(path.join(process.cwd(), 'package.json'));
const postcss = projectRequire('postcss');
const version = projectRequire('postcss/package.json').version;
const propertyName = name => name.startsWith('--') ? name : name.toLowerCase();
const properties = new Map();
for (const [name, values] of Object.entries(config.properties)) {
  const key = propertyName(name);
  if (properties.has(key)) throw new Error('Duplicate property rule: ' + name);
  properties.set(key, values);
}
const findings = [];
let checked = 0;
for (const file of config.files) {
  const root = postcss.parse(fs.readFileSync(file, 'utf8'), { from: file });
  root.walkDecls(decl => {
    const property = propertyName(decl.prop);
    const allowed = properties.get(property);
    if (!Array.isArray(allowed)) return;
    checked++;
    if (allowed.includes(decl.value)) return;
    const contexts = [];
    for (let parent = decl.parent; parent && parent.type !== 'root'; parent = parent.parent) {
      contexts.unshift(parent.selector || ('@' + parent.name + ' ' + parent.params));
    }
    const anchor = contexts.join(' > ') + ' / ' + property + ' = ' + decl.value;
    findings.push({ file, line: decl.source.start.line, anchor,
      message: decl.prop + ': ' + decl.value + ' (allowed: ' + allowed.join(', ') + ')' });
  });
}
process.stdout.write(JSON.stringify({version, checked, findings}));
