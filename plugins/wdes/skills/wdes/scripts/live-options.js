(element, focus, selector) => {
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

  function colorize() {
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
    for (let node = element.parentElement; node; node = node.parentElement) {
      const layer = rgba(getComputedStyle(node).backgroundColor);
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
    const region = element.closest('section,article,nav,main,form') || document;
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
      if (control) styles['border-color'] = hex(mix(background, foreground, name === 'Solid' ? .08 : .62));
      return variant(name, styles);
    }
    if (control || heading || style.display === 'inline') {
      const deep = mix(accent, luminance(accent) < .45 ? black : white, .18);
      return [
        pair('Accent', paper, accent),
        pair('Tint', mix(paper, accent, .16), accent),
        pair('Solid', deep, ink),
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

  function wraps() {
    return [variant('Natural', { 'text-wrap-style': 'auto' }),
      variant('Pretty', { 'text-wrap-style': 'pretty' }),
      variant('Balance', { 'text-wrap-style': 'balance' })];
  }
  const variants = focus === 'layout' ? layout() : focus === 'colorize' ? colorize() :
    focus === 'wrap' ? wraps() : typeset();
  return { selector, variants };
}
