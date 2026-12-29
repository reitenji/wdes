'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const conceptDocument = require('./concept.cjs');

function buildReview({ title, lang = 'en', variants }, images) {
  function label(value, max) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) {
      throw Error('Provide a title, a short name and a reason for each design.');
    }
    return value.trim();
  }
  if (!Array.isArray(variants) || !variants.length || variants.length > 4) {
    throw Error('Supply one to four designs.');
  }
  const names = new Set();
  const data = { title: label(title, 80), lang, variants: variants.map(({ name, reason, concept }) => {
    const key = label(name, 40).toLowerCase();
    if (names.has(key)) throw Error('Use a distinct name per design.');
    names.add(key);
    return { name: name.trim(), reason: label(reason, 250), srcdoc: conceptDocument(concept, lang, images) };
  }) };
  const template = fs.readFileSync(path.join(__dirname, '../assets/preview.html'), 'utf8');
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  return template.replace(/<!--examples-->[\s\S]*?<!--\/examples-->/,
    () => `<script id="designs" type="application/json">${json}</script>`);
}

const usage = 'Usage: node scripts/preview.cjs --input designs.json --out review.html [--image assets/photo.jpg]';
try {
  const { values: { input, out, help, image } } = parseArgs({
    options: { input: { type: 'string' }, out: { type: 'string' }, help: { type: 'boolean' },
      image: { type: 'string', multiple: true } },
  });
  if (help) console.log(usage);
  else {
    if (!input || !out || !/\.html?$/i.test(out)) throw Error(usage);
    const stat = fs.statSync(input);
    if (!stat.isFile() || stat.size > 512 * 1024) throw Error('Supply a JSON file up to 512 KiB.');
    const page = buildReview(JSON.parse(fs.readFileSync(input, 'utf8')), conceptDocument.loadImages(image));
    fs.writeFileSync(out, page, { flag: 'wx', mode: 0o600 });
    console.log('Open ' + out + ' in your browser.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
