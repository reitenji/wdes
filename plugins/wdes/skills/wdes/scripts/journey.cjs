// Only evidence for the current step goes into the report. Form values and
// assertion contents are never copied from the task definition or the page.
async function observe(target) {
  return target.evaluate(node => {
    const b = node.getBoundingClientRect();
    const doc = document.scrollingElement || document.documentElement;
    const friction = [];
    const isVisible = !!(b.width && b.height && node.checkVisibility({
      opacityProperty:true, visibilityProperty:true,
    }));
    let visible = 0;
    if (isVisible) {
      let left = b.left, right = b.right, top = b.top, bottom = b.bottom;
      for (let p = node.parentElement; p && p !== doc && p !== document.documentElement; p = p.parentElement) {
        const style = getComputedStyle(p);
        if (style.display === 'contents') continue;
        const rect = p.getBoundingClientRect();
        const x = rect.left + p.clientLeft, y = rect.top + p.clientTop;
        if (style.overflowX !== 'visible') {
          left = Math.max(left,x);
          right = Math.min(right,x+p.clientWidth);
        }
        if (style.overflowY !== 'visible') {
          top = Math.max(top,y);
          bottom = Math.min(bottom,y+p.clientHeight);
        }
      }
      if (right-left < b.width-1 || bottom-top < b.height-1) friction.push('container-clip');
      const w = Math.max(0, Math.min(right,innerWidth)-Math.max(left,0));
      const h = Math.max(0, Math.min(bottom,innerHeight)-Math.max(top,0));
      visible = Math.round(w*h/(b.width*b.height)*100);
      if (b.top >= innerHeight) friction.push('below-fold');
      else if (visible < 100) friction.push('partly-in-view');
      const generousLabel = node.matches('input[type=radio],input[type=checkbox]') &&
        Array.from(node.labels || []).some(l => {
          const area = l.getBoundingClientRect();
          return area.width >= 24 && area.height >= 24;
        });
      if (!generousLabel && (b.width < 24 || b.height < 24) &&
          node.matches('input,button,select,textarea,a[href],[role=button]')) friction.push('small-control');
    } else friction.push('hidden');
    if (doc.scrollWidth > innerWidth) friction.push('page-overflow');
    return { top:Math.round(b.top), width:Math.round(b.width), height:Math.round(b.height),
      visible, friction };
  });
}

const advice = {
  'container-clip':'Inspect the nearest scrolling or clipping parent.',
  'below-fold':'Check the reading order before moving this target above the fold.',
  'partly-in-view':'Check whether scrolling makes the entire target reachable.',
  'small-control':'Inspect the effective hit area and space between controls.',
  'hidden':'Check the state that should reveal the target.',
  'page-overflow':'Inspect elements wider than the viewport.',
};

async function replay(page, checkLocation, steps) {
  const { expect } = require('playwright/test');
  const evidence = [];
  for (const step of steps) {
    const { selector, action } = step;
    const item = { step:evidence.length+1, selector, action, passed:false };
    evidence.push(item);
    const target = page.locator(selector);
    let reason = 'Target missing or ambiguous. Check the selector and preceding action.';
    try {
      checkLocation();
      await target.waitFor({state:'attached'});
      if (action.startsWith('expect_')) {
        reason = 'Expected state did not appear. Check the preceding action and the outcome.';
        const assertion = expect(target);
        const timing = {timeout:3000};
        switch (action) {
          case 'expect_visible':
            await assertion.toBeVisible(timing);
            item.exposure = await target.evaluate(geometry);
            break;
          case 'expect_in_view':
            reason = 'The target did not become fully exposed without scrolling. Check clipping and overlapping controls.';
            await expect.poll(async () => {
              item.exposure = await target.evaluate(geometry);
              return item.exposure.state;
            }, timing).toBe('full');
            break;
          case 'expect_text': await assertion.toHaveText(step.value,timing); break;
          case 'expect_value': await assertion.toHaveValue(step.value,timing); break;
          case 'expect_focus': await assertion.toBeFocused(timing); break;
          default: throw Error('Unknown assertion');
        }
        item.geometry = await observe(target);
      } else {
        item.geometry = await observe(target);
        reason = 'Could not interact. Check visibility, disabled state, control type and overlays.';
        switch (action) {
          case 'click': await target.click(); break;
          case 'check': await target.check(); break;
          case 'uncheck': await target.uncheck(); break;
          case 'fill': await target.fill(step.value); break;
          case 'select': await target.selectOption({value:step.value}); break;
          case 'press': await target.press(step.key); break;
          default: throw Error('Unknown interaction');
        }
      }
      checkLocation();
      item.passed = true;
    } catch {
      item.reason = reason;
      // An unmet assertion can still expose usable geometry for diagnosis.
      if (!item.geometry && await target.count().catch(() => 0) === 1)
        item.geometry = await observe(target).catch(() => undefined);
      break;
    }
  }
  return { steps:evidence, passed:evidence.every(s=>s.passed) };
}

function journeyCard(run, total) {
  let html = '<section><h2>' + sizeLabel(run.viewport) + '</h2><p class="status">' +
    (run.passed ? 'Completed all ' + total + ' steps' : 'Stopped at step ' + run.steps.length + ' of ' + total) +
    '</p>' + blockedNote(run.blockedRequests) + '<ol>';
  for (const item of run.steps) {
    const g = item.geometry;
    html += '<li><strong class="' + (item.passed ? 'pass">Passed' : 'fail">Failed') +
      '</strong> · ' + escape(item.action) + ' <code>' + escape(item.selector) + '</code>';
    if (g) {
      html += '<p>' + g.width + ' × ' + g.height + ' px · top ' + g.top + ' px · ' + g.visible + '% within bounds</p>';
      for (const key of g.friction) html += '<aside>' + advice[key] + '</aside>';
    }
    if (item.exposure) {
      const { state, exposed_samples } = item.exposure;
      html += '<p>Exposure · ' + escape(state) + ' · ' + exposed_samples + '/9 sample points</p>';
      if (g?.visible && exposed_samples < 9)
        html += '<aside>Check whether a persistent bar or another layer covers the target.</aside>';
    }
    if (item.reason) html += '<p class="fail">' + item.reason + '</p>';
    html += '</li>';
  }
  return html + '</ol></section>';
}

async function review(browser, {pages, viewports, checks}) {
  const runs = [];
  for (const viewport of viewports) {
    const run = await withPage(browser, pages[0], viewport, (page,check) => replay(page,check,checks.steps));
    runs.push({viewport,...run});
  }
  const passed = runs.every(r=>r.passed);
  const result = { passed, plannedSteps:checks.steps.length, runs };
  const intro = '<p>Geometry is sampled before each action and after each assertion. Friction notes need review. They do not change the outcome.</p>';
  return { title:'Task walkthrough', result, content:intro + runs.map(r=>journeyCard(r,checks.steps.length)).join('') };
}
