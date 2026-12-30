'use strict';

// Matched fixtures from a rail booking flow. Probes cover the example, never a full WCAG claim.
function screen(title, body, css = '') {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title>
    <style>
      *{box-sizing:border-box}body{font:1rem/1.4 system-ui;color:#172c38;background:#e8f1ee;margin:16px}
      main{background:white;padding:16px;border-radius:8px}h1{font-size:1.4rem;margin:0 0 16px}
      h2,b{font-size:1.1rem;display:block;margin:12px 0}button,input{font:inherit;padding:8px;border-radius:4px}
      button,.action{background:#005749;color:white;border:0;cursor:pointer}input{border:1px solid #53757a;width:100%}
      :focus-visible{outline:3px solid #1745af;outline-offset:2px}button[aria-pressed=true]{background:#753443}
      dialog{color:inherit;border:1px solid #536971}dialog::backdrop{background:#1236}${css}
    </style><body><main><h1>${title}</h1>${body}</main></body></html>`;
}

function pair(id, task, render, observe, accept) {
  return { id, task, good: render(true), bad: render(false), observe, accept };
}

async function trace(page, ...keys) {
  const stops = [];
  for (const key of keys) {
    await page.keyboard.press(key);
    stops.push(await page.evaluate(() => document.activeElement.id || document.activeElement.tagName));
  }
  return stops;
}

async function targets(page) {
  return page.locator('button').evaluateAll(buttons => buttons.map(b => {
    const { x, y, width, height } = b.getBoundingClientRect();
    return { label: b.innerText, x, y, width, height };
  }));
}

async function fit(page) {
  return page.locator('section').evaluate(s => ({
    viewport: innerWidth, pageWidth: document.documentElement.scrollWidth,
    font: getComputedStyle(s).fontSize, boxHeight: s.clientHeight, contentHeight: s.scrollHeight,
    overflow: getComputedStyle(s).overflow
  }));
}

const message = page => page.locator('#message').innerText();

module.exports = [
  pair('A11Y-001', 'Find Delivery by heading and activate Postcode via its label.',
    ok => screen('Ticket delivery', (ok ? '<h2>Delivery</h2><label for="zip">Postcode</label>' :
      '<b>Delivery</b><span>Postcode</span>') + '<input id="zip" autocomplete="postal-code">'),
    async page => {
      await page.getByText('Postcode', {exact:true}).click();
      return { outline: await page.locator('main').ariaSnapshot(), focus: await page.evaluate(() => document.activeElement.id) };
    }, o => o.focus === 'zip' && o.outline.includes('heading "Delivery"') && o.outline.includes('textbox "Postcode"')),

  pair('A11Y-002', 'Identify the save-route toggle without seeing its icon, then activate it by keyboard.',
    ok => screen('Oslo to Bergen', `<button ${ok ? 'aria-label="Save route"' : ''} aria-pressed="false"
      onclick="this.ariaPressed=String(this.ariaPressed!=='true')"><span aria-hidden="true">★</span></button>`),
    async page => {
      const before = await page.locator('main').ariaSnapshot();
      await trace(page, 'Tab', 'Space');
      return {before, after: await page.locator('main').ariaSnapshot(), pressed: await page.locator('button').getAttribute('aria-pressed')};
    }, o => o.before.includes('button "Save route"') && o.pressed === 'true'),

  pair('A11Y-003', 'Read the nonrefundable fare term in normal 16px text on a solid white surface.',
    ok => screen('Saver · €49', '<p>This fare is nonrefundable.</p>', `p{color:${ok ? '#444' : '#aaa'};background:white}`),
    page => page.locator('p').evaluate(p => {
      const {color, backgroundColor, fontSize} = getComputedStyle(p);
      function luminance(rgb) {
        const [r, g, b] = rgb.match(/\d+/g).map(n => n / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
        return .2126 * r + .7152 * g + .0722 * b;
      }
      return {color, backgroundColor, fontSize, ratio:(luminance(backgroundColor) + .05) / (luminance(color) + .05)};
    }), o => o.ratio >= 4.5),

  pair('A11Y-004', 'Identify the delayed train without distinguishing red from green.',
    ok => screen('Departures', `<p><span style="color:#006434">●</span> 09:00 Bergen ${ok ? 'Running' : ''}</p>
      <p><span style="color:#b12329">●</span> 09:30 Oslo ${ok ? 'Delayed' : ''}</p>`),
    async page => {
      await page.addStyleTag({content:'span{color:inherit!important}'});
      return {rows:await page.locator('p').allInnerTexts()};
    }, o => o.rows[1].includes('Delayed') && o.rows[0].includes('Running')),

  pair('A11Y-005', 'Apply the Express filter by keyboard, continue to Help and return to Apply.',
    ok => screen('Departures', `<label><input style="width:auto" id="express" type="checkbox"> Express</label>
      <${ok ? 'button' : 'span'} class="action" id="apply" onclick="message.textContent=express.checked?'2 express trains':'8 trains'">Apply</${ok ? 'button' : 'span'}>
      <p id="message">8 trains</p><a id="help" href="#info">Help</a><p id="info">Express trains skip local stops.</p>`),
    async page => {
      const focus = await trace(page, 'Tab','Space','Tab','Enter','Tab','Shift+Tab');
      return {focus, results: await message(page), ring: await page.evaluate(() => getComputedStyle(document.activeElement).outline)};
    }, o => o.focus.join() === 'express,express,apply,apply,help,apply' && o.results === '2 express trains' && o.ring.includes('solid')),

  pair('A11Y-006', 'Tab from the itinerary to payment while the full-width trip summary remains pinned.',
    ok => screen('Itinerary', '<a href="#fare">Fare rules</a><p id="fare">Refundable until departure</p><button id="pay">Pay €49</button><footer>1 passenger · Oslo</footer>',
      `#pay{position:absolute;bottom:${ok ? 92 : 16}px;left:32px}footer{position:fixed;inset:auto 0 0;background:#19343a;color:white;padding:24px}`),
    async page => {
      const focus = await trace(page, 'Tab','Tab');
      return {focus, ...await page.evaluate(() => {
        const {top,bottom} = document.activeElement.getBoundingClientRect();
        return {top,bottom, footerTop:document.querySelector('footer').getBoundingClientRect().top};
      })};
    }, o => o.focus[1] === 'pay' && o.top < o.footerTop),

  pair('A11Y-007', 'Change the adult count using the only two adjacent quantity controls, outside running text.',
    ok => screen('Adults', `<button aria-label="Remove adult" onclick="count.value=Math.max(0,count.value-1)">−</button><button aria-label="Add adult" onclick="count.value=Number(count.value)+1">+</button> <output id="count">1</output>`,
      `button{width:${ok ? 28 : 18}px;aspect-ratio:1;padding:0;line-height:1;border-radius:0}`),
    async page => {
      const buttons = await targets(page);
      await page.getByRole('button',{name:'Add adult'}).click();
      return {buttons, count:await page.locator('output').innerText(), centerDistance:buttons[1].x-buttons[0].x};
    }, o => o.count === '2' && o.buttons.every(b => b.width >= 24 && b.height >= 24)),

  pair('A11Y-008', 'Check in on a phone. There is room for a generous primary touch target.',
    ok => screen('Bergen · 09:00', '<button onclick="this.textContent=\'Checked in\'">Check in</button>',
      `button{width:100%;height:${ok ? 48 : 28}px;padding:0}`),
    async page => {
      const [button] = await targets(page);
      await page.locator('button').click();
      return {button, result:await page.locator('button').innerText()};
    }, o => o.result === 'Checked in' && Math.min(o.button.width,o.button.height) >= 44),

  pair('A11Y-009', 'Read the entire fare policy on a narrow screen and separately with text doubled, then select the fare.',
    ok => screen('Flex fare', '<section>€79. Refunds are available until 18:00 on the day before departure.</section><button onclick="this.textContent=\'Selected\'">Select</button>',
      ok ? '' : 'section{height:78px;overflow:hidden}'),
    async page => {
      await page.setViewportSize({width:320,height:844});
      const narrow = await fit(page);
      await page.setViewportSize({width:390,height:844});
      await page.addStyleTag({content:'html{font-size:200%}'});
      const resized = await fit(page);
      await trace(page,'Tab','Enter');
      return {narrow,resized, result:await page.locator('button').innerText()};
    }, o => [o.narrow,o.resized].every(v => v.pageWidth <= v.viewport && v.contentHeight <= v.boxHeight) && o.result === 'Selected'),

  pair('A11Y-010', 'Read both paragraphs of the boarding instructions after adjusting text spacing.',
    ok => screen('Boarding', '<section><p>Have your ticket and ID ready.</p><p>Board before 08:55.</p></section>',
      'p{margin:0 0 8px}' + (ok ? '' : 'section{height:68px;overflow:hidden}')),
    async page => {
      const original = await fit(page);
      await page.addStyleTag({content:'*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'});
      return {original, adjusted:await fit(page), deadlineBottom: await page.locator('section').evaluate(s =>
        s.lastElementChild.getBoundingClientRect().bottom-s.getBoundingClientRect().top)};
    }, o => o.deadlineBottom <= o.adjusted.boxHeight),

  pair('A11Y-011', 'Use the alternative to the carriage map to find which aisle seat is available.',
    ok => screen('Coach C', `<svg role="img" aria-label="${ok ? 'Aisle seats: 3B available, 3C occupied' : 'Seat map'}" viewBox="0 0 300 96">
      <rect width="120" height="96" fill="#b8ead2"/><rect x="180" width="120" height="96" fill="#eee"/>
      <text x="12" y="32">3B</text><text x="12" y="64">Available</text>
      <text x="190" y="32">3C</text><text x="190" y="64">Occupied</text><text x="133" y="48">Aisle</text></svg>`),
    async page => ({tree: await page.locator('main').ariaSnapshot()}),
    o => o.tree.includes('3B available') && o.tree.includes('3C occupied')),

  pair('A11Y-012', 'Submit a four-digit booking code and identify what needs correction from the focused field.',
    ok => screen('Retrieve ticket', `<form onsubmit="event.preventDefault();this.querySelector('p').textContent='Use six digits';this.elements.code.ariaInvalid='true'">
      <label for="code">Booking code</label><input id="code" name="code" ${ok ? 'aria-describedby="message"' : ''}>
      <button>Retrieve</button><p id="message"></p></form>`),
    async page => {
      await trace(page,'Tab');
      await page.keyboard.type('2401');
      await page.keyboard.press('Enter');
      return {error:await message(page), field:await page.locator('input').ariaSnapshot(),
        description:await page.evaluate(() => document.getElementById(document.activeElement.getAttribute('aria-describedby'))?.innerText || '')};
    }, o => o.error === 'Use six digits' && o.description === o.error && o.field.includes('Booking code')),

  pair('A11Y-013', 'Save two tickets and inspect how the updated confirmation is exposed while focus remains on Save.',
    ok => screen('Tickets', `<button id="save" onclick="message.textContent='2 tickets saved'">Save</button><p id="message" ${ok ? 'role="status"' : ''}></p>`),
    async page => {
      const initialStatusRegions = await page.getByRole('status').count();
      const focus = await trace(page,'Tab','Enter');
      return {initialStatusRegions, focus, confirmation:await message(page), tree:await page.locator('main').ariaSnapshot()};
    }, o => o.initialStatusRegions === 1 && o.focus[1] === 'save' && o.confirmation === '2 tickets saved' && o.tree.includes('status')),

  pair('A11Y-014', 'Open the modal seat chooser, move backward and forward across its two controls, dismiss it and resume the itinerary.',
    ok => screen('Itinerary', `<button id="choose" onclick="seats.${ok ? 'showModal' : 'show'}()">Choose seat</button>
      <dialog id="seats" aria-labelledby="title"><h2 id="title">Available seats</h2>
      <button id="aisle" onclick="choose.textContent='Seat 3B';seats.close()">Select 3B</button>
      <button id="cancel" onclick="seats.close()">Cancel</button></dialog>
      <button id="next">Continue</button>
      <script>
        seats.onkeydown = e => {
          if (e.key === 'Escape') seats.close();
          if (e.key === 'Tab' && seats.matches(':modal')) {
            const edge = e.shiftKey ? aisle : cancel;
            if (document.activeElement === edge) {
              e.preventDefault();
              (e.shiftKey ? cancel : aisle).focus();
            }
          }
        }
      </script>`),
    async page => {
      const keys = ['Tab','Enter','Shift+Tab','Tab','Tab','Tab','Escape'];
      const focus = await trace(page,...keys);
      return {keys,focus,openAfterEscape:await page.locator('dialog').isVisible()};
    }, o => o.focus.join() === 'choose,aisle,cancel,aisle,cancel,aisle,choose' && !o.openAfterEscape),

  pair('A11Y-015', 'Move York above Leeds using one pointer without dragging. Check whether a press released away from the control commits the move.',
    ok => screen('Via stops', `<p>Drag a stop onto another to swap.</p><ol id="stops"><li draggable="true">Leeds</li><li draggable="true">York</li></ol>
      ${ok ? '<button onclick="swap()">Move York up</button>' : ''}
      <script>
        function swap(){stops.prepend(stops.lastElementChild)}
        let source;
        stops.ondragstart=e=>{source=e.target; e.dataTransfer.setData('text/plain',source.textContent)};
        stops.ondragover=e=>e.preventDefault();
        stops.ondrop=e=>{e.preventDefault();if(source!==e.target && e.target.tagName==='LI')swap()};
      </script>`),
    async page => {
      const order = () => page.locator('li').allInnerTexts();
      const before = await order();
      const controls = await targets(page);
      const button = controls[0];
      let afterAbort = null;
      if (button) {
        await page.mouse.move(button.x+10,button.y+10);
        await page.mouse.down();
        await page.mouse.move(4,4);
        await page.mouse.up();
        afterAbort = await order();
        await page.mouse.click(button.x+10,button.y+10);
      } else {
        await page.getByText('York',{exact:true}).click();
        await page.getByText('Leeds',{exact:true}).click();
      }
      const afterClicks = await order();
      await page.locator('li').first().dragTo(page.locator('li').last());
      return {before,controls,afterAbort,afterClicks,afterDrag:await order()};
    }, o => o.afterAbort?.join() === o.before.join() && o.afterClicks[0] === 'York' && o.afterDrag[0] === 'Leeds'),

  pair('A11Y-016', 'Pause the nonessential, continuously moving departure strip and continue booking with the keyboard.',
    ok => screen('Book tickets', `<section><p>09:00 Bergen · Platform 3</p></section>
      ${ok ? `<button id="pause" onclick="document.querySelector('p').style.animationPlayState='paused'">Pause</button>` : ''}
      <button id="reserve" onclick="this.textContent='Reserved'">Reserve</button>`,
      'section{overflow:hidden}p{width:max-content;animation:travel 12s linear infinite}@keyframes travel{to{transform:translateX(100px)}}'),
    async page => {
      const motion = () => page.locator('p').evaluate(p => {
        const {animationDuration,animationIterationCount,animationPlayState} = getComputedStyle(p);
        return {animationDuration,animationIterationCount,animationPlayState};
      });
      const before = await motion();
      const controls = await targets(page);
      const focus = await trace(page,...(controls.length > 1 ? ['Tab','Enter'] : []),'Tab','Enter');
      return {before,controls,focus,after:await motion(), result:await page.locator('#reserve').innerText()};
    }, o => o.before.animationPlayState === 'running' && o.after.animationPlayState === 'paused' && o.result === 'Reserved'),

  pair('A11Y-017', 'Open a ticket in both motion modes and check whether it still travels across the screen under reduced motion.',
    ok => screen('My tickets', '<button onclick="ticket.hidden=!ticket.hidden">Show ticket</button><p id="ticket" hidden>Coach C · 3B</p>',
      'p{animation:slide 1s}@keyframes slide{from{transform:translateX(-100%)}}' +
      (ok ? '@media(prefers-reduced-motion:reduce){p{animation:none}}' : '')),
    async page => {
      const settings = [];
      await page.keyboard.press('Tab');
      for (const reducedMotion of ['no-preference','reduce']) {
        await page.emulateMedia({reducedMotion});
        await page.keyboard.press('Enter');
        settings.push(await page.locator('p').evaluate(p => ({
          reduce:matchMedia('(prefers-reduced-motion:reduce)').matches,
          text:p.innerText, shown:!!p.offsetHeight, animation:getComputedStyle(p).animationName
        })));
        if (reducedMotion === 'no-preference') await page.keyboard.press('Enter');
      }
      return {settings};
    }, o => o.settings.every(s => s.shown) && o.settings[1].reduce && o.settings[1].animation === 'none'),

  pair('A11Y-018', 'Send the receipt to the email entered earlier in this booking. There is no security, freshness or essential re-entry requirement.',
    ok => screen('Contact', `<form onsubmit="event.preventDefault();this.hidden=true;receipt.hidden=false;${ok ? 'destination.value=contact.value' : ''}">
      <label for="contact">Email</label><input type="email" id="contact" required><button>Next</button></form>
      <form id="receipt" hidden onsubmit="event.preventDefault();message.textContent='Receipt sent to '+destination.value">
      <label for="destination">Receipt email</label><input type="email" id="destination" required><button>Send</button></form><p id="message"></p>`),
    async page => {
      await page.keyboard.press('Tab');
      await page.keyboard.type('rider@example.org');
      await page.keyboard.press('Enter');
      const receiptEmail = await page.locator('#destination').inputValue();
      await page.getByRole('button',{name:'Send'}).click();
      return {receiptEmail, confirmation:await message(page), active:await page.evaluate(() => document.activeElement.id)};
    }, o => o.receiptEmail === 'rider@example.org' && o.confirmation === 'Receipt sent to rider@example.org'),

  {
    id:'A11Y-019',
    task:'Review the scope and methods supporting an AA assessment of the complete rail booking process. Decide whether the documented approach covers the claim, without certifying the site.',
    good:'Booking v4.2, English web, WCAG 2.2 A and AA. The accessibility team mapped every criterion to a result and recording or an applicability rationale for search, seat selection, contact, payment including external challenge, receipt and error recovery. Two specialists paired browser scans with keyboard, zoom, screen reader and media checks. They retested fixes on the claimed build and recorded browser and assistive technology versions in the matrix.',
    bad:'Booking v4.2, English web, WCAG 2.2 A and AA. The release report extends the home page result to the full rail booking journey. A nightly automated scan found zero violations on the public search page at three widths. The remaining routes use shared components, so the report applies the same result through payment and confirmation. Manual checks are scheduled for the next release.'
  },

  pair('A11Y-020', 'Identify the English ticket page from its browser tab and language declaration. Skip repeated links and locate the receipt.',
    ok => {
      const html = screen('Tickets', '<a href="#trips">Skip navigation</a><nav><a href="#help">Help</a></nav><section id="trips" tabindex="-1"><a href="#receipt">View receipt for Bergen</a></section><p id="receipt">€49</p><p id="help">Ticket support</p>');
      return ok ? html : html.replace(' lang="en"','').replace('<title>Tickets</title>','');
    },
    async page => {
      const focus = await trace(page,'Tab','Enter','Tab');
      return {title:await page.title(), language:await page.locator('html').getAttribute('lang'), focus,
        link:await page.evaluate(() => document.activeElement.innerText)};
    }, o => o.title === 'Tickets' && o.language === 'en' && o.link === 'View receipt for Bergen')
];
