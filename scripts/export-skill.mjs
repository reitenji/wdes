import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Walk runtime trees only. Keep local configuration, dependency caches,
// build output and common credential files out of standalone bundles.
const ignored = new Set(['node_modules', 'target', 'dist', 'build', 'coverage', '__pycache__', 'vendor', 'test', 'tests']);
const excluded = /^\.|^(private|secrets?|credentials)([._-]|$)|\.(key|pem|p12|pfx|bak|log|tmp|pyc|local|swp)$|~$/i;

function collect(skill, path, files, tracked) {
  const src = join(skill, path);
  const stat = lstatSync(src);
  if (stat.isFile()) {
    if (tracked && !tracked.has(path)) throw Error(`Untracked runtime file: ${path}`);
    files.set('wdes/' + path, readFileSync(src));
  } else if (stat.isDirectory()) {
    for (const name of readdirSync(src)) {
      if (ignored.has(name.toLowerCase()) || excluded.test(name) || /\.local\./i.test(name)) continue;
      if (/[\\\r\n]/.test(name)) throw Error(`Unsupported filename in ${path}`);
      const child = path + '/' + name;
      if (tracked && !tracked.has(child) && !lstatSync(join(skill,child)).isDirectory()) continue;
      const icon = child === 'assets/wdes.svg' || child === 'assets/wdes.png';
      if (!tracked && !icon && !/\.(md|json|html|css|c?js|rs)$/i.test(name) && lstatSync(join(skill,child)).isFile()) continue;
      collect(skill, child, files, tracked);
    }
  } else {
    throw Error(`Unsupported link or special file: ${path}`);
  }
}

function checkedDirectory(root, path) {
  for (const part of path.split('/').filter(Boolean)) {
    root = join(root, part);
    if (!lstatSync(root).isDirectory()) throw Error(`Expected a directory, not a link: ${root}`);
  }
  return root;
}

function exportSkill(destination) {
  const repo = fileURLToPath(new URL('../', import.meta.url));
  const skill = checkedDirectory(repo, 'plugins/wdes/skills/wdes');
  const tracked = existsSync(join(repo, '.git')) ?
    new Set(execFileSync('git', ['ls-files', '-z', '--', '.'], { cwd: skill, encoding: 'utf8' }).split('\0')) : null;
  const out = resolve(destination);
  const parent = realpathSync(dirname(out));
  const rel = relative(realpathSync(skill), join(parent, basename(out)));
  if (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep)) {
    throw Error('Choose an output directory outside the source skill.');
  }

  // Validate the entire input before creating the destination.
  checkedDirectory(skill, 'native');
  checkedDirectory(skill, 'agents');
  const files = new Map();
  for (const path of ['LICENSE', 'SKILL.md', 'agents/openai.yaml', 'native/Cargo.toml', 'native/Cargo.lock']) {
    if (!lstatSync(join(skill, path)).isFile()) throw Error(`Expected a regular file: ${path}`);
    collect(skill, path, files, tracked);
  }
  for (const dir of ['assets', 'scripts', 'references', 'native/src']) {
    checkedDirectory(skill, dir);
    collect(skill, dir, files, tracked);
  }

  mkdirSync(out); // Exclusive, even when an existing directory is empty.
  const checksums = [];
  for (const path of [...files.keys()].sort()) {
    const bytes = files.get(path);
    const target = join(out, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes, { flag: 'wx' });
    checksums.push(`${createHash('sha256').update(bytes).digest('hex')}  ${path}\n`);
  }
  writeFileSync(join(out, 'SHA256SUMS'), checksums.join(''), { flag: 'wx' });
  console.log(`Exported ${files.size} files to ${out}`);
}

const args = process.argv.slice(2);
const usage = 'Usage: node scripts/export-skill.mjs --out <new-directory>';
try {
  if (args.length === 1 && args[0] === '--help') console.log(usage);
  else if (args.length === 2 && args[0] === '--out' && args[1].trim() && !args[1].startsWith('-')) {
    exportSkill(args[1]);
  } else throw Error(usage);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
