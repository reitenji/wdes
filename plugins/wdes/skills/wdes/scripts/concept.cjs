'use strict';

// A concept is a small, self-contained layout study. Only render the result in
// a sandboxed, opaque-origin iframe. Never splice it into a project or its DOM.
function conceptDocument(concept, lang = 'en') {
  const { html, css } = concept || {};
  if (typeof html !== 'string' || !html.trim() || typeof css !== 'string' ||
      Object.keys(concept).some(k => !['html', 'css'].includes(k)) ||
      typeof lang !== 'string' || !/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(lang)) {
    throw Error('A concept needs an HTML fragment and CSS.');
  }
  // Deliberately small grammar, not a general HTML sanitizer. Match whole
  // tokens and reject unknown tags/attributes instead of trying to strip them.
  const tags = new Set(('main nav header footer aside article section div h1 h2 h3 h4 h5 h6 ' +
    'p span strong b em i small s u del ins mark sub sup time blockquote q cite abbr code pre ' +
    'hr br ol ul li dl dt dd figure figcaption details summary table caption thead tbody tfoot tr th td ' +
    'svg g path rect circle ellipse line polyline polygon title').split(' '));
  const attributes = new Set(('class id lang dir role aria-label aria-hidden datetime scope colspan rowspan ' +
    'viewBox width height d x y x1 x2 y1 y2 rx ry r cx cy points fill stroke stroke-width stroke-linecap ' +
    'stroke-linejoin fill-rule transform opacity').split(' '));
  const token = /<(\/?)([a-z][a-z0-9]*)([^<>]*)>/y;
  const attr = /\s+([a-zA-Z0-9-]+)(?:="([^"<>]*)"|='([^'<>]*)')?/y;
  const stack = [];
  for (let i = html.indexOf('<'); i !== -1; i = html.indexOf('<', token.lastIndex)) {
    token.lastIndex = i;
    const match = token.exec(html);
    if (!match || !tags.has(match[2])) throw Error('Unsupported concept element. Use static markup.');
    const [, closing, tag, rest] = match;
    if (closing) {
      if (rest.trim() || stack.pop() !== tag) throw Error('Check the closing tags in the concept.');
      continue;
    }
    const props = rest.trimEnd();
    const selfClosing = props.endsWith('/');
    const fields = selfClosing ? props.slice(0, -1).trimEnd() : props;
    attr.lastIndex = 0;
    while (attr.lastIndex < fields.length) {
      const field = attr.exec(fields);
      if (!field) throw Error('Use quoted concept attributes.');
      const [, name, double, single] = field;
      const value = double ?? single;
      if (tag === 'details' && name === 'open') continue;
      if (!attributes.has(name) || value === undefined ||
          (['fill', 'stroke'].includes(name) && !/^[#a-z0-9]+$/i.test(value))) {
        throw Error('Unsupported concept attribute: ' + name);
      }
    }
    if (tag === 'br' || tag === 'hr') continue;
    if (selfClosing) {
      if (!stack.includes('svg')) throw Error('Close HTML elements explicitly.');
    } else stack.push(tag);
    if (stack.length > 64) throw Error('Reduce concept nesting.');
  }
  if (stack.length) throw Error('Close all concept elements.');
  if (/[<\\\0]|\/\*|\b(url|src|image|image-set|paint)\s*\(|@(?!media\b|container\b|supports\b|keyframes\b)/i.test(css)) {
    throw Error('Use self-contained CSS without imports, URLs, escapes or comments.');
  }
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>*{box-sizing:border-box}body{margin:0;font:100%/1.4 system-ui;overflow-wrap:anywhere}
${css}
</style><style>@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}</style></head><body>${html}</body></html>`;
}

if (module.parent) module.exports = conceptDocument;
