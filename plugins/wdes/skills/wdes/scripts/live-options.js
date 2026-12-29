(element, focus, selector, context) => {
  const style = getComputedStyle(element);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const px = value => Math.round(value * 2) / 2 + 'px';
  const size = parseFloat(style.fontSize) || 16;
  const weight = Number(style.fontWeight) || 400;
  const control = element.matches('button, input, textarea, select, summary, [role="button"], [role="tab"], [role="switch"]') ||
    (element.matches('a[href]') && style.display !== 'inline');
  const heading = element.matches('h1,h2,h3,h4,h5,h6,[role="heading"]') ||
    (!control && size >= 26 && weight >= 500 && !element.childElementCount);
  const variant = (name, styles) => ({ name, styles });

  function typeset() {
    const line = parseFloat(style.lineHeight) / size || 1.45;
    function type(name, fontSize, fontWeight, leading, tracking) {
      return variant(name, {
        'font-size': px(fontSize),
        'font-weight': String(clamp(Math.round(fontWeight / 100) * 100, 400, 900)),
        'line-height': leading.toFixed(2),
        'letter-spacing': Math.round(tracking * 1000) / 1000 + 'em',
      });
    }
    if (heading && size >= 72) {
      // Large display faces often already fill their column. Vary weight and
      // rhythm within that measure instead of enlarging an oversize heading.
      const leading = clamp(line, .84, 1.1);
      const tracking = clamp(parseFloat(style.letterSpacing) / size || 0, -.07, .01);
      return [
        type('Compact', size * .84, weight, leading, Math.max(-.07, tracking - .01)),
        type('Editorial', size * .92, weight - 200, leading + .1, Math.min(0, tracking + .025)),
        type('Display', size * .98, Math.max(700, weight), leading + .035, clamp(tracking, -.035, -.02)),
      ];
    }
    if (heading) {
      return [
        type('Compact', Math.max(16, size * .9), weight, 1.15, -.018),
        type('Editorial', size * 1.04, weight - 200, 1.2, -.025),
        type('Display', size * 1.14, weight + 100, 1.08, -.035),
      ];
    }
    if (control) {
      const base = Math.max(size, element.matches('input,textarea,select') ? 16 : 14);
      return [
        type('Crisp', base, 500, 1.25, .008),
        type('Strong', base, Math.max(700, weight), 1.3, -.008),
        type('Open', base * 1.08, 500, 1.4, .025),
      ];
    }
    const leading = clamp(line, 1.5, 1.7);
    return [
      type('Compact', Math.max(14, size * .94), weight, leading - .12, -.006),
      type('Reading', Math.max(16, size * 1.04), weight, leading, .005),
      type('Spacious', Math.max(17, size * 1.12), weight, leading + .1, .012),
    ];
  }

  function layout() {
    const unit = clamp(size, 12, 20);
    const horizontal = (parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd)) / 2;
    const vertical = (parseFloat(style.paddingBlockStart) + parseFloat(style.paddingBlockEnd)) / 2;
    const group = /flex|grid/.test(style.display);
    const inline = style.display === 'inline' && !control;
    const text = !group && (heading || element.matches('p,blockquote,li,figcaption'));
    const space = (current, fallback, factor) => px((current || fallback * unit) * factor);
    return ['Compact', 'Balanced', 'Airy'].map((name, index) => {
      const factor = [.72, 1.1, 1.45][index];
      if (inline) {
        return variant(name, { 'padding-inline': px(unit * [.1, .25, .5][index]) });
      }
      if (control) {
        const height = [36, 44, 52][index];
        const inset = clamp((vertical || unit * .5) * factor, 3, unit);
        const border = parseFloat(style.borderBlockStartWidth) + parseFloat(style.borderBlockEndWidth);
        const extras = style.boxSizing === 'border-box' ? 0 : border + inset * 2;
        return variant(name, {
          'padding-inline': space(horizontal, 1, factor),
          'padding-block': px(inset),
          'min-height': px(Math.max(0, height - extras)),
          'min-width': height + 'px',
        });
      }
      if (text) {
        const measure = heading ? [20, 27, 34] : [52, 64, 74];
        return variant(name, {
          'max-width': measure[index] + 'ch',
          'margin-block': px(size * factor * (heading ? .5 : .85)),
        });
      }
      const styles = {
        'padding-inline': space(horizontal, 1, factor),
        'padding-block': space(vertical, .8, factor),
      };
      if (group) {
        styles['column-gap'] = space(parseFloat(style.columnGap), .85, factor);
        styles['row-gap'] = space(parseFloat(style.rowGap), .7, factor);
      }
      return variant(name, styles);
    });
  }

  function colorize(node = element) {
    const style = getComputedStyle(node);
    const actionControl = node !== element || control;
    // Resolve modern CSS color spaces to sRGB without inserting probes into the page.
    const ctx = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
    function rgba(value) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = 'transparent';
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data;
    }
    const mix = (a, b, t) => a.map((channel, i) => Math.round(channel * (1 - t) + b[i] * t));
    const over = (base, color) => mix(base, color, color[3] / 255);
    const hex = color => '#' + color.map(c => c.toString(16).padStart(2, '0')).join('');
    const black = [0, 0, 0];
    const white = [255, 255, 255];
    function luminance(rgb) {
      const [r, g, b] = rgb.map(channel => {
        const c = channel / 255;
        return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
      });
      return .2126 * r + .7152 * g + .0722 * b;
    }
    function readable(ink, background) {
      const base = luminance(background) + .05;
      const pole = base / .05 > 1.05 / base ? black : white;
      for (let i = 0; i < 20; i++) {
        const color = mix(ink, pole, i / 20);
        const ratio = (luminance(color) + .05) / base;
        if (Math.max(ratio, 1 / ratio) >= 4.5) return color;
      }
      return pole;
    }

    const layers = [];
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const layer = rgba(getComputedStyle(parent).backgroundColor);
      layers.push(layer);
      if (layer[3] === 255) break;
    }
    const dark = style.colorScheme.startsWith('dark') ||
      (style.colorScheme.includes('dark') && matchMedia('(prefers-color-scheme: dark)').matches);
    const paper = layers.reverse().reduce(over, dark ? [24, 24, 24] : white);
    const surface = over(paper, rgba(style.backgroundColor));
    const ink = over(surface, rgba(style.color));
    const palette = [surface, ink];
    for (const token of ['--accent', '--primary', '--brand', '--color-primary', '--color-accent']) {
      const value = style.getPropertyValue(token).trim();
      if (value && CSS.supports('color', value)) palette.push(over(paper, rgba(value)));
    }
    const region = node.closest('section,article,nav,main,form') || document;
    const action = region.querySelector('button,[role="button"],a[href]');
    if (action) {
      const local = getComputedStyle(action);
      palette.push(over(paper, rgba(local.backgroundColor)), over(paper, rgba(local.color)));
    }
    const accent = palette.find(c => Math.max(...c) - Math.min(...c) >= 28 &&
      c.some((channel, i) => Math.abs(channel - paper[i]) >= 40)) || readable(ink, paper);
    function pair(name, background, color) {
      const foreground = readable(color, background);
      const styles = { color: hex(foreground), 'background-color': hex(background) };
      if (actionControl) styles['border-color'] = hex(mix(background, foreground, name === 'Solid' ? .08 : .62));
      return variant(name, styles);
    }
    if (actionControl || heading || style.display === 'inline') {
      const deep = mix(accent, luminance(accent) < .45 ? black : white, .18);
      const solid = pair('Solid', deep, ink);
      // Keep a usable project pair connected to its local theme. Avoid
      // freezing the color measured in this particular preview.
      if (actionControl) {
        for (const token of ['--action-primary','--accent','--primary','--brand','--color-primary','--color-accent']) {
          const background = style.getPropertyValue(token).trim();
          const on = ['--on-' + token.slice(2),token + '-foreground',token.replace('--color-','--color-on-')]
            .find(key=>key!==token && CSS.supports('color',style.getPropertyValue(key).trim()));
          if (!on || !CSS.supports('color',background)) continue;
          const foreground = style.getPropertyValue(on).trim();
          if (/currentcolor|light-dark\(/i.test(background + ' ' + foreground)) continue;
          const bg = rgba(background), fg = rgba(foreground);
          if (bg[3]!==255 || fg[3]!==255) continue;
          const ratio = (luminance([...bg].slice(0,3))+.05)/(luminance([...fg].slice(0,3))+.05);
          if (Math.max(ratio, 1 / ratio) < 4.5) continue;
          solid.styles = { color:'var(' + on + ')','background-color':'var(' + token + ')','border-color':'var(' + token + ')' };
          break;
        }
      }
      return [
        pair('Accent', paper, accent),
        pair('Tint', mix(paper, accent, .16), accent),
        solid,
      ];
    }
    const neutral = luminance(surface) > .18 ? white : black;
    const accentInk = readable(accent, surface);
    return [
      pair('Soft', mix(mix(surface, neutral, .65), accentInk, .035), mix(ink, accentInk, .3)),
      pair('Tinted', mix(surface, accentInk, .11), ink),
      pair('Contrast', mix(surface, accentInk, .2), accentInk),
    ];
  }

  function design() {
    const colors = colorize();
    const type = typeset();
    const peer = context.neighbors.find(n => n.tag === element.localName);
    const inherited = peer?.styles || context.parent?.styles || {};
    const unit = clamp(parseFloat(style.rowGap) || parseFloat(inherited.gap) || size * .8, 8, 28);
    const room = Math.min(context.target.width, context.parent?.width || Infinity);
    const narrow = room < 420;
    const match = key => peer?.styles[key] || style.getPropertyValue(key);
    const radius = px(clamp(parseFloat(match('border-radius')) || 0, 0, 40));
    if (control) {
      const fit = { 'min-height': '44px', 'box-sizing': 'border-box', 'max-width': '100%',
        'border-radius': radius, 'border-style': 'solid', 'border-width': '1px' };
      return ['Outline', 'Subtle', 'Primary'].map((name, i) => variant(name, {
        ...fit, ...colors[i].styles, 'font-weight': i === 2 ? '700' : '550',
        'padding-inline': px(unit * (i === 2 ? 1.5 : 1)), 'padding-block': px(unit * .55),
      }));
    }
    const text = heading || element.matches('p,span,a,label,blockquote,figcaption,code,small,li,time,strong,em') &&
      !['grid', 'flex'].includes(style.display) &&
      !element.querySelector('p,h1,h2,h3,button,a');
    if (text) {
      const baseline = peer && parseFloat(peer.styles['font-size']);
      const rhythm = baseline && baseline >= size * .75 && baseline <= size * 1.25 ?
        { 'font-size': peer.styles['font-size'], 'font-weight': peer.styles['font-weight'] } : {};
      return [
        variant(peer ? 'In rhythm' : 'Compact', { ...type[0].styles, ...rhythm, 'text-wrap': 'balance' }),
        variant(heading ? 'Emphasis' : 'Reading', { ...type[1].styles, 'text-wrap': heading ? 'balance' : 'pretty',
          'max-width': heading ? 'min(100%, 24ch)' : 'min(100%, 65ch)', ...(heading && { color: colors[0].styles.color }) }),
        variant(heading ? 'Display' : 'Lead', { ...type[2].styles, 'text-wrap': 'balance',
          'letter-spacing': heading ? '-0.025em' : '0em', 'font-weight': String(Math.max(weight, heading ? 700 : 500)) }),
      ];
    }
    const children = context.parts.filter(part => !part.path.includes(' > '));
    const repeated = children.length > 1 && children.every(p => p.tag === children[0].tag);
    // A repeated collection should never redesign only the first item's title or action.
    const content = repeated ? [] : context.parts;
    const headingPart = content.find(p => /^h[1-6]$/.test(p.tag));
    const action = content.find(p => p.tag === 'button' || p.tag === 'a');
    const copy = content.filter(p => p.tag === 'p')
      .sort((a, b) => b.height - a.height)[0];
    const media = content.find(p => /^(img|video|figure|picture)$/.test(p.tag));
    const flow = element.matches('section,article,aside,header,footer,main,div,nav,ul,ol,form') &&
      children.length > 1 && children.length === element.children.length &&
      [...element.childNodes].every(node => node.nodeType !== Node.TEXT_NODE || !node.nodeValue.trim()) &&
      children.every(p => !p.display.startsWith('table'));
    const inset = clamp(parseFloat(style.paddingInlineStart) || unit, 8, narrow ? 16 : 36);
    const headlineSize = parseFloat(headingPart?.styles['font-size']) || size;
    const accent = action && colorize(element.querySelector(':scope > ' + action.path))[2].styles;
    const make = (name, styles, changes) => {
      const parts = changes.filter(([part]) => part).map(([part, rules]) => ({ path: part.path, styles: rules }));
      return { name, styles: { 'box-sizing': 'border-box', ...styles }, ...(parts.length && { parts }) };
    };
    const spacing = factor => ({ padding: px(inset * factor), gap: px(unit * factor) });
    if (flow && repeated) {
      const rows = styles => children.map(child => [child, styles]);
      const ordered = element.matches('ol') || element.querySelector('time');
      return [
        make('Compact', { gap: '0px' }, rows({ 'padding-block': px(unit * .5) })),
        ordered
          ? make('Spacious', { gap: px(unit * .5) }, rows({ 'padding-block': px(unit * 1.25), 'line-height': '1.5' }))
          : make('Collection', { display: 'grid', gap: px(unit),
            'grid-template-columns': 'repeat(auto-fit, minmax(min(100%, 14rem), 1fr))' }, rows({ 'min-width': '0px' })),
        make('Dividers', { gap: '0px' }, rows({ 'padding-block': px(unit * .85),
          'border-style': 'solid', 'border-width': '0 0 2px', 'border-color': colors[2].styles.color })),
      ];
    }
    const layout = flow ? {
      display: 'grid', 'grid-template-columns': 'repeat(auto-fit, minmax(min(100%, 18rem), 1fr))',
      'align-items': 'center',
    } : {};
    return [
      make(headingPart ? 'Headline' : 'Compact', spacing(.8), [
        [headingPart, { 'font-size': px(headlineSize >= 60 ? headlineSize * .88 : clamp(headlineSize * 1.12, 18, 62)),
          'font-weight': '700', 'line-height': headlineSize >= 60 ? '.94' : '1.1', 'letter-spacing': '-0.025em', 'text-wrap': 'balance' }],
        [copy, { 'line-height': '1.5', 'max-width': '60ch', 'text-wrap': 'pretty' }],
      ]),
      make(flow ? 'Auto grid' : 'Spacing', { ...spacing(1.15), ...layout }, [
        [media, { 'max-width': '100%', 'margin-inline': '0px' }],
        [headingPart, { 'margin-block': '0.25em', 'text-wrap': 'balance' }],
        [copy, { 'margin-block': '0.5em', 'line-height': '1.55' }],
      ]),
      make(action ? 'Action first' : 'Framed', { ...spacing(1), 'border-style': 'solid',
        'border-width': '1px', 'border-color': colors[2].styles['background-color'], 'border-radius': radius }, [
        [action, { ...accent, 'min-height': '44px', 'padding-inline': px(unit), 'font-weight': '650' }],
        [headingPart, { 'margin-block': '0.4em', 'font-weight': '600' }],
      ]),
    ];
  }

  function wraps() {
    return [variant('Natural', { 'text-wrap-style': 'auto' }),
      variant('Pretty', { 'text-wrap-style': 'pretty' }),
      variant('Balance', { 'text-wrap-style': 'balance' })];
  }
  const variants = focus === 'design' ? design() : focus === 'layout' ? layout() : focus === 'colorize' ? colorize() :
    focus === 'wrap' ? wraps() : typeset();
  return { selector, variants };
}
