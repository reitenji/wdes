'use strict';
const fs = require('node:fs'), path = require('node:path');
const {fileURLToPath} = require('node:url');
const {authoredPaint,paintGuard} = typeof embeddedPaint === 'undefined' ? require('./paint.cjs') : embeddedPaint;

function withinProject(url) {
  try {
    const relative=path.relative(process.cwd(),fs.realpathSync(fileURLToPath(url)));
    return !path.isAbsolute(relative)&&relative!=='..'&&!relative.startsWith('..'+path.sep);
  } catch {
    return false;
  }
}

// A brief chooses a family of directions. The actual selection is challenged
// at multiple widths, independently of these priors.
const families = {
  editorial: {font:'Georgia, "Times New Roman", serif',accent:'#943c29',scale:1.15,radius:2,motion:'calm',match:/magazine|editor|culture|journal|muse|art\b|essay|book|dergi|müze|kitap|kültür|article/},
  utility: {font:'system-ui, sans-serif',accent:'#086753',scale:.92,radius:6,motion:'brisk',match:/admin|payment|finance|operation|form\b|task|schedule|bank|b2b|data|gider|ödeme|takvim|ekip|vardiya|hizmet/},
  technical: {font:'"Segoe UI", Arial, sans-serif',accent:'#2855a0',scale:.98,radius:4,motion:'brisk',match:/dev\b|tool|analytics|scient|software|system|metric|technical|engineer|dashboard|yazılım|analiz|hesapla|veri|ölçüm/},
  craft: {font:'"Palatino Linotype", Georgia, serif',accent:'#8a4827',scale:1.07,radius:12,motion:'calm',match:/food|shop|handmade|bakery|cerami|restaurant|retail|local|boutique|ürün|sepet|sipariş|market|mağaza|kahve|zanaat|seramik/},
  expressive: {font:'"Trebuchet MS", system-ui, sans-serif',accent:'#983457',scale:1.17,radius:16,motion:'playful',match:/play|kid|festival|music|studio|game|dance|young|müzik|etkinlik|oyun|çocuk|eğlence/},
  neutral: {font:'system-ui, sans-serif',accent:'#285565',scale:1,radius:8,motion:'calm',match:/service|text|general|public|health|education|sağlık|eğitim/},
};
function ranked(config, signals = {}) {
  const sector = config.sector.toLowerCase(), audience = config.audience.toLowerCase();
  const plain = /accessib|senior|elder|low vision|yaşlı|erişilebilir|az gör/.test(audience);
  const votes = config.votes;
  return Object.entries(families).map(([name,profile]) => {
    const reasons = [];
    let weight = 0;
    function add(when,amount,reason) { if (when) { weight+=amount; reasons.push(reason); } }
    add(config.identity === name,100,'explicit identity');
    add(profile.match.test(sector),7,'sector');
    add(profile.match.test(audience),4,'audience');
    add(profile.match.test(signals.subject || ''),3,'subject');
    add(profile.match.test(signals.decision || ''),2,'decision');
    add(name==='craft' && signals.transaction,4,'product or booking');
    add(name==='utility' && signals.records>=4,2,'repeated facts');
    add(name==='technical' && signals.dataView,4,'structured data');
    add(name==='editorial' && signals.serif && !signals.transaction,2,'existing serif display');
    add(name==='utility' && signals.controls>=3,3,'task density');
    add(name==='technical' && signals.numbers>=12,2,'numeric content');
    add(name==='editorial' && signals.prose>350,2,'long reading');
    add(name==='neutral',1,'general fallback');
    const count=votes['identity:'+name]||0;
    if(count)add(true,Math.min(5,2+Math.log2(count)),'project votes');
    add(name==='editorial' && votes['typeset:editorial'],2,'editorial type preference');
    const keepDisplay=signals.displayToken && config.identity==='auto' && !sector && !audience && !count;
    const studio=config.studio;
    if(studio&&name===studio.identity)reasons.push('studio recipe');
    return {name,weight,reasons,font:studio?.display||(keepDisplay?'var(--display, '+profile.font+')':profile.font),scale:profile.scale,
      accent:config.accent || signals.brand || profile.accent, radius:studio?.radius??profile.radius,studioGap:studio?.gap,
      headingWeight:studio?.headingWeight,duration:config.motion==='auto'?studio?.duration:undefined,
      motion:config.motion && config.motion!=='auto'?config.motion:plain?'calm':profile.motion,
      bodyMin:plain?18:16, target:plain?48:44};
  }).sort((a,b)=>b.weight-a.weight);
}

function motion(mode,duration) {
  if(mode==='off')return '';
  const ms=duration??{calm:190,brisk:115,playful:230}[mode];
  const easing=mode==='playful'?'cubic-bezier(.24,1.32,.42,1)':'cubic-bezier(.22,.72,.32,1)';
  return `@media (prefers-reduced-motion:no-preference) {
  :where(button, [role="button"], [data-wdes-interactive]) {
    transition: background-color ${ms}ms ease, color ${ms}ms ease, translate ${ms}ms ${easing};
  }
  @media (hover:hover) {
    :where(button,[role="button"],[data-wdes-interactive]):not(:disabled,[aria-disabled=true]):hover { translate:0 -${mode==='playful'?2:1}px }
  }
  :where(button,[role="button"]):not(:disabled,[aria-disabled=true]):active { translate:0 1px }
  [data-wdes-enter] { animation:wdes-enter ${ms*2}ms ${easing} both }
  [aria-busy="true"][data-wdes-loading]::after {
    content:"";display:inline-block;inline-size:.8em;block-size:.8em;margin-inline-start:.55em;
    border:2px solid currentColor;border-inline-end-color:transparent;border-radius:50%;
    animation:wdes-wait 850ms linear infinite;
  }
  @keyframes wdes-wait { to { rotate:360deg } }
  @keyframes wdes-enter { from { opacity:0;translate:0 6px } to { opacity:1;translate:0 0 } }
}
@media (prefers-reduced-motion:reduce) {
  [aria-busy="true"][data-wdes-loading]::after { content:" …" }
}
`;
}

function contrastInk(color) {
  const [r,g,b]=[1,3,5].map(i=>{
    const f=parseInt(color.slice(i,i+2),16)/255;
    return f<=.04045?f/12.92:((f+.055)/1.055)**2.4;
  });
  return .2126*r+.7152*g+.0722*b>.179?'#000':'#fff';
}
function style(profile, role, base, votes) {
  const type=role!=='task', layout=role!=='voice';
  function favorite(category,options) {
    return options.slice().sort((a,b)=>(votes[category+':'+b]||0)-(votes[category+':'+a]||0))[0];
  }
  const size=favorite('typeset',['standard','compact','display']);
  const scale=profile.scale*(size==='compact'?.94:size==='display'?1.08:1);
  const headline=Math.max(32,Math.min(88,Math.round(base.headline*scale)));
  const wrap=favorite('wrap',['balance','pretty','natural']).replace('natural','auto');
  const gap=profile.studioGap??{compact:10,balanced:16,airy:24}[favorite('layout',['balanced','compact','airy'])];
  const control=base.control;
  return `/* WDES · ${profile.name} · ${role} */
:root {
  --wdes-accent:${profile.accent};
  --wdes-on-accent:${contrastInk(profile.accent)};
  --wdes-display:${profile.font};
  --wdes-radius:${profile.radius}px;
}
body { text-rendering:optimizeLegibility }
:where(main, article, section, fieldset, form, figure, [data-wdes-group]) { min-inline-size:0 }
main :where(img,svg,video), article :where(img,svg) { max-inline-size:100% }
body :is(h1,h2,h3, p, label,dt,dd) { overflow-wrap:break-word }
body :is(h1,h2,h3) { text-wrap:${wrap} }
body p { text-wrap:pretty }
body :is(td, time, output, [data-wdes-number]) { font-variant-numeric:tabular-nums }
body :is(button, input, a, select, textarea, [tabindex]):focus-visible {
  outline:3px solid CanvasText;outline-offset:3px;box-shadow:0 0 0 3px Canvas
}
${type?`
body h1 {
  font-family:var(--wdes-display);font-size:clamp(1.85rem,${Math.round(headline*.55)/16}rem + ${(headline/30).toFixed(2)}vw,${headline/16}rem);
  line-height:1.1;letter-spacing:${profile.name==='technical'?'0':'-.022em'};
  font-weight:${profile.headingWeight??(['editorial','craft'].includes(profile.name)?500:700)}
}
body :is(article, main) p:not([role]) { line-height:1.55 }
body :is(article, main) p:where(:not([class])) { max-inline-size:65ch;font-size:max(1em,${profile.bodyMin/16}rem) }
body :is(small,figcaption) { font-size:max(.8125rem,.84em);line-height:1.45 }
${profile.name==='technical'?'body :is(output,kbd,code){font-family:ui-monospace,Consolas,monospace}':''}
${profile.name==='editorial'?'body article > p:first-of-type{font-size:1.125rem;max-inline-size:54ch}':''}
${profile.name==='expressive'?'body :is(h1,h2) {font-weight:800;letter-spacing:-.035em}':''}
`:''}
${layout?`
body :is(button,select,textarea,input:not([type=checkbox],[type=radio],[type=range],[type=hidden])) {
  box-sizing:border-box;min-block-size:${profile.target}px;max-inline-size:100%;font-size:max(1rem,1em)
}
body :is(button, [role="button"]) { white-space:normal;overflow-wrap:anywhere;line-height:1.25 }
${control?`
${control} {
  box-sizing:border-box;min-block-size:${profile.target}px;min-inline-size:${profile.target}px;max-inline-size:100%;
  white-space:normal;overflow-wrap:anywhere;line-height:1.25;text-align:center;
  font-size:max(1rem,1em);border-radius:var(--wdes-radius);padding:.7em 1.1em;font-weight:650;
}
${base.inlineControl?`:where(${control}:is(a,span)) {display:inline-block}`:''}
${base.paintControl?`${control}${base.rest} {
  color:var(--wdes-on-accent);background-color:var(--wdes-accent);border-color:transparent
}`:''}
${control}:is([aria-pressed=true],[aria-checked=true],[aria-selected=true]),
body main :is(button,[role="option"],[role="radio"],[role="tab"]):is([aria-pressed=true],[aria-checked=true],[aria-selected=true]) {
  outline:2px solid currentColor;outline-offset:-5px
}
${control}:focus-visible, body main :is(button,[role="option"],[role="radio"],[role="tab"]):focus-visible {
  outline:3px solid CanvasText;outline-offset:3px;box-shadow:0 0 0 3px Canvas,inset 0 0 0 2px currentColor
}
@media(max-width:38rem) {
  ${control} { min-inline-size:min(100%,12rem) }
}
`:''}
body :is([itemprop="price"],[data-wdes-price], [data-wdes-selection],output,dd) {
  font-variant-numeric:tabular-nums;overflow-wrap:anywhere;font-weight:650
}
body :is([data-wdes-condition],[data-wdes-group] label,[data-wdes-actions] > *) {
  max-inline-size:100%;white-space:normal;overflow-wrap:anywhere
}
body :is(fieldset,[data-wdes-group]) { row-gap:${gap}px }
body :is(th,td) { padding-block:.65em }
body main :where([data-wdes-actions]) { display:flex;align-items:center;gap:${gap}px;flex-wrap:wrap }
@media(min-width:56rem) {
  body main:has(>figure:only-of-type):has(>section:only-of-type):has(>:nth-child(2):last-child),
  body [data-wdes-split] {
    display:grid;grid-template-columns:minmax(0,${role==='task'?'1.15fr':'1fr'}) minmax(0,1fr);
    gap:clamp(${gap}px,4vw,4rem);align-items:center
  }
}
@media(max-width:38rem) {
  body main { box-sizing:border-box;max-inline-size:100% }
  body :is(form,fieldset) { min-inline-size:0;max-inline-size:100%;box-sizing:border-box }
  body :is(p,dd) { overflow-wrap:anywhere }
}
`:''}
${motion(profile.motion,profile.duration)}`;
}

// Runs inside each isolated Chromium page. Return counts, never form values.
async function metrics({action, probe, ink, alternate, detailIds}) {
  function visible(el) {
    return el?.getClientRects().length && el.checkVisibility({opacityProperty:true,visibilityProperty:true});
  }
  // Never interpolate a user-supplied query or page attributes into a stylesheet.
  function selector(el){
    const path=[];
    for(let n=el;n!==document.body;n=n.parentElement){
      if(!n?.parentElement||path.length>=16||!/^[a-z][a-z0-9-]*$/.test(n.localName))return null;
      path.unshift(n.localName+':nth-child('+(Array.prototype.indexOf.call(n.parentElement.children,n)+1)+')');
    }
    return path.length?'body > '+path.join(' > '):null;
  }
  const heading=document.querySelector('h1');
  const targets=action?document.querySelectorAll(action):[];
  if(action && targets.length!==1)throw Error('The action must match one element on the page.');
  const cta=action?targets[0]:document.querySelector('[data-task],[data-wdes-primary]')||
    document.querySelector('main button[type=submit],main input[type=submit]')||
    document.querySelector('main button,main [role=button],main a[href]')||document.querySelector('button');
  const font=el=>parseFloat(getComputedStyle(el).fontSize);
  const controls=[...document.querySelectorAll('button,select,input:not([type=hidden]),[role=button]')].filter(visible);
  if(probe){
    const declared=getComputedStyle(document.documentElement);
    const brand=['--accent','--brand','--primary'].map(k=>declared.getPropertyValue(k).trim()).find(c=>/^#[a-f0-9]{6}$/i.test(c));
    const desc=document.querySelector('main p, article p');
    const decision=[desc?.textContent,cta?.textContent].join(' ').slice(0,360).toLowerCase();
    const headingStyle=visible(heading)?getComputedStyle(heading):null;
    const control=cta?.matches('button,[role=button],input[type=submit],input[type=button],a[href],[data-task],[data-wdes-primary]')&&
      (action||!cta.matches('a:not([data-task],[data-wdes-primary])'))&&visible(cta)?selector(cta):null;
    return {control,
      inlineControl:!!cta&&getComputedStyle(cta).display==='inline',
      paintControl:!!cta&&getComputedStyle(cta).backgroundImage==='none',
      headline:visible(heading)?font(heading):40,subject:(document.title+' '+(heading?.textContent||'')).slice(0,180).toLowerCase(),decision,
      transaction:/[₺€$£]|\b(?:TRY|TL|USD|EUR)\b/.test(document.body.innerText)||/checkout|add to cart|reservation|rezervasyon|sepete|satın al/.test(decision),
      records:document.querySelectorAll('dt, tbody tr, [role=row], main li').length,
      dataView:!!document.querySelector('table,main code,main pre,[role=grid],meter,progress,[data-wdes-number]'),
      displayToken:!!headingStyle?.getPropertyValue('--display').trim(),
      serif:/(?:^|,\s*)serif$/i.test(headingStyle?.fontFamily||''),
      prose:document.body.innerText.length,brand,controls:controls.length,numbers:document.querySelectorAll('time,td,output').length};
  }
  function lum(v) {
    const values=v.match(/[\d.]+/g)?.map(Number);
    if(!values || !v.startsWith('rgb') || (values.length===4 && values[3]<1))return null;
    return values.slice(0,3).reduce((sum,c,i)=>sum+[.2126,.7152,.0722][i]*(c<10.315?c/3294.6:((c/255+.055)/1.055)**2.4),0);
  }
  const ratio=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  const samples=[];
  let boxes;
  function sample(n,s,fg,bg,background,limit,weak){
    // Restrict changes to plain leaf text. Inherited color can also paint
    // icons, controls, links, decorations and state indicators.
    if(samples.length>=64||n.childElementCount||n.closest(alternate)||!n.matches('small,sup,sub,time,span,p,figcaption,dt,dd,li,td,th,caption')||
       n.closest('a,button,label,summary,select,textarea,output,mark,del,ins,form,[role],[tabindex],[inert],[hidden],[contenteditable],[onclick],[data-task],[data-wdes-interactive],[data-wdes-primary]')||
       cta?.contains(n)||s.webkitTextFillColor!==s.color||s.webkitTextStrokeWidth!=='0px'||
       s.textShadow!=='none'||s.textDecorationLine!=='none'||s.cursor==='pointer'||n.style.color)return;
    const path=selector(n);
    if(!path||!(ink==='scan'?weak:ink.includes(path)))return;
    const state=/(?:^|[-_\s])(active|current|selected|disabled|invalid|error|alert|warning|danger|success|status|badge|state|pending|failed|valid|checked|highlight|info|live)(?:$|[-_\s])/i;
    for(let a=n;a;a=a.parentElement){
      const t=getComputedStyle(a);
      if(a.onclick||state.test(a.className+' '+a.id)||a.getAttributeNames().some(k=>
        k!=='data-wdes-theme'&&/^aria-|^data-(state|status|active|selected|disabled|error|wdes-)/.test(k))||
        t.opacity!=='1'||t.filter!=='none'||t.backdropFilter!=='none'||t.mixBlendMode!=='normal'||
        t.clipPath!=='none'||t.maskImage!=='none'||t.backgroundImage!=='none'||t.backgroundClip==='text'||
        t.boxShadow!=='none'||t.animationName!=='none'||t.transitionDuration!=='0s'||t.position==='fixed'||
        ['::before','::after'].some(p=>getComputedStyle(a,p).content!=='none'))return;
    }
    // Reject text spilling off its background, clipping, and other boxes
    // covering the text, including off-screen and pointer-transparent layers.
    const range=document.createRange();
    range.selectNodeContents(n);
    const rects=[...range.getClientRects()];
    const surface=background.getBoundingClientRect();
    if(!rects.length||inspect(n).clipped||rects.some(r=>!r.width||!r.height||r.left<surface.left-1||
       r.top<surface.top-1||r.right>surface.right+1||r.bottom>surface.bottom+1))return;
    if(!boxes)boxes=[...document.querySelectorAll('body *')].filter(visible).map(el=>[el,el.getBoundingClientRect()]);
    if(boxes.some(([el,b])=>!el.contains(n)&&b.width&&b.height&&
      rects.some(r=>b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top)))return;
    // Moving all channels toward one neutral endpoint keeps the hue.
    // Stop at the first passing sRGB step without reversing polarity.
    let color=s.color;
    if(weak){
      const rgb=s.color.match(/\d+/g).map(Number),end=fg<bg?0:255;
      for(let i=1;i<=255;i++){
        color='rgb('+rgb.map(c=>Math.round(c+(end-c)*i/255)).join(', ')+')';
        if(ratio(lum(color),bg)>=limit)break;
      }
      if(ratio(lum(color),bg)<limit)return;
    }
    // Compare text identity across responsive renders without reporting text.
    let key=0;
    for(const c of n.id+'\n'+n.className+'\n'+n.textContent)key=(Math.imul(key,31)+c.codePointAt(0))|0;
    samples.push({path,key,bg,color,original:s.color,weak});
  }
  let small=0,clip=0,lowContrast=0,contrastUnmeasured=0,tails=0;
  const light=matchMedia('(prefers-color-scheme: light)').matches&&!matchMedia('(forced-colors: active)').matches;
  const letters=[...document.querySelectorAll('body *')].filter(n=>!n.closest('svg,[aria-hidden=true],script,style')&&
    [...n.childNodes].some(c=>c.nodeType===3&&c.data.trim())&&visible(n)).slice(0,600);
  for(const n of letters){
    const s=getComputedStyle(n);
    if(font(n)<12)small++;
    if((n.clientWidth&&/hidden|clip/.test(s.overflowX)&&n.scrollWidth>n.clientWidth+1)||
       (n.clientHeight&&/hidden|clip/.test(s.overflowY)&&n.scrollHeight>n.clientHeight+1))clip++;
    const fg=lum(s.color);
    let bg=null,background;
    for(let a=n;a;a=a.parentElement){
      const color=getComputedStyle(a);
      if(color.backgroundImage!=='none')break;
      bg=lum(color.backgroundColor);
      if(bg!==null){background=a;break}
      if(!color.backgroundColor.endsWith(', 0)'))break;
      // Only an uninterrupted transparent chain reaches the default light canvas.
      if(a===document.documentElement&&light&&/^(normal|(?:only )?light(?: only)?)$/.test(color.colorScheme)){
        bg=1; background=a;
      }
    }
    if(fg!==null&&bg!==null){
      const limit=font(n)>=24?3:4.5,weak=ratio(fg,bg)<limit;
      if(weak)lowContrast++;
      if(light&&ink&&(weak||ink!=='scan'))sample(n,s,fg,bg,background,limit,weak);
    }else contrastUnmeasured++;
    if(n.matches('p,h1,h2')&&n.childElementCount===0&&n.textContent.length>18){
      const range=document.createRange();range.selectNodeContents(n);
      const lines=[...range.getClientRects()].filter(r=>r.width);
      if(lines.length>=2&&lines.at(-1).width<.28*lines.at(-2).width)tails++;
    }
  }
  // Separate viewport position, clipping by containers, and hit testing. A
  // button behind a fixed footer can have a perfect bounding rectangle.
  function inspect(el,hitTest=false){
    const r=el.getBoundingClientRect();
    let {left,right,top,bottom}=r;
    for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){
      const s=getComputedStyle(p);
      if(s.display==='contents'||s.display==='inline'||(s.overflowX==='visible'&&s.overflowY==='visible'))continue;
      const b=p.getBoundingClientRect();
      if(s.overflowX!=='visible'){
        left=Math.max(left,b.left+p.clientLeft);right=Math.min(right,b.left+p.clientLeft+p.clientWidth);
      }
      if(s.overflowY!=='visible'){
        top=Math.max(top,b.top+p.clientTop);bottom=Math.min(bottom,b.top+p.clientTop+p.clientHeight);
      }
    }
    const style=getComputedStyle(el);
    const clipped=left>r.left+1||right<r.right-1||top>r.top+1||bottom<r.bottom-1||
      (style.overflowX!=='visible'&&el.clientWidth&&el.scrollWidth>el.clientWidth+1)||
      (style.overflowY!=='visible'&&el.clientHeight&&el.scrollHeight>el.clientHeight+1);
    left=Math.max(0,left);right=Math.min(innerWidth,right);top=Math.max(0,top);bottom=Math.min(innerHeight,bottom);
    const area=Math.max(0,right-left)*Math.max(0,bottom-top);
    const percent=visible(el)&&area?Math.round(100*area/(r.width*r.height)):0;
    let blocked=0;
    if(hitTest&&percent&&!el.matches(':disabled,[aria-disabled=true]')){
      for(const [u,v] of [[.5,.5],[.15,.5],[.85,.5],[.5,.2],[.5,.8]]){
        const hit=document.elementFromPoint(left+u*(right-left),top+v*(bottom-top));
        if(!el.contains(hit))blocked++;
      }
    }
    return {percent,clipped:Number(!!clipped),blocked};
  }
  const box=cta?.getBoundingClientRect();
  const state=cta?inspect(cta,true):null;
  // Follow authored descriptions and structured decision facts. Do not
  // serialize their contents, selected values or field names into the report.
  const details=new Set();
  const scope=cta?.closest('form')||cta?.closest('main,article');
  for(const id of (cta?.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean)){
    const el=document.getElementById(id);
    if(visible(el))details.add(el);
  }
  if(scope){
    for(const n of scope.querySelectorAll('dd,output,select,[itemprop=price],[data-wdes-price],[data-wdes-selection],[data-wdes-condition],[aria-selected=true],[aria-checked=true],[aria-pressed=true],input:checked')){
      if(n!==cta&&visible(n))details.add(n);
    }
    for(const n of letters){
      if(!scope.contains(n)||n===cta||cta.contains(n))continue;
      if(/[$€£₺¥]|\b(?:TRY|TL|USD|EUR|GBP)\b/.test(n.innerText)||n.matches('p,small')&&
        (n.previousElementSibling===cta||n.nextElementSibling===cta))details.add(n);
    }
  }
  let detailClipped=0,detailBelow=0;
  const visibleDetailIds=[],verifyDetails=[];
  // Separate loads cannot share node identity. Anchor anonymous facts to
  // same-tag siblings, independent of unrelated nodes elsewhere in the page.
  async function fingerprint(n){
    const location=[];
    for(let a=n;a&&a!==document.body;a=a.parentElement){
      let index=0;
      if(!a.id)for(let p=a.previousElementSibling;p;p=p.previousElementSibling)if(p.localName===a.localName)index++;
      location.push([a.localName,a.id,index]);
      if(a.id)break;
    }
    const value=n.matches('input,textarea')&&!['password','file'].includes(n.type)?n.value:null;
    const selected=n.matches('select')?[...n.selectedOptions].map(option=>[option.index,option.value]):null;
    const data=JSON.stringify([location,n.textContent,n.getAttribute('name'),n.getAttribute('itemprop'),
      n.matches('input:checked'),value,selected]);
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));
    return btoa(String.fromCharCode(...new Uint8Array(hash)));
  }
  for(const n of details){
    const info=inspect(n);
    if(info.percent===100&&!info.clipped){
      if(!detailIds.ids.has(n))detailIds.ids.set(n,detailIds.next++);
      visibleDetailIds.push(detailIds.ids.get(n));
      verifyDetails.push(fingerprint(n));
    }
    detailClipped+=info.clipped;
    detailBelow=Math.max(detailBelow,Math.round(n.getBoundingClientRect().bottom-innerHeight));
  }
  const media=[...document.querySelectorAll('main img,main svg,article img,article svg')].filter(visible)
    .filter(e=>{const r=e.getBoundingClientRect();return r.width>=96&&r.height>=72;});
  return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),clip,small,lowContrast,contrastUnmeasured,tails,media:media.length,
    lostAction:cta&&(!visible(cta)||!box.width||!box.height)?1:0,actionVisible:state?.percent??null,
    actionClipped:state?.clipped||0,actionOccluded:state?.blocked||0,
    actionTooSmall:box&&(box.width<44||box.height<44)?1:0,
    actionWidth:box?Math.floor(box.width):null,actionHeight:box?Math.floor(box.height):null,
    detailCount:details.size,detailVisible:visibleDetailIds.length,visibleDetailIds,detailClipped,detailBelow,
    actionBelow:box?Math.max(0,Math.round(box.bottom-innerHeight)):0,
    short:controls.filter(n=>!n.matches('[type=radio],[type=checkbox]')&&n.getBoundingClientRect().height<44).length,
    heading:visible(heading)?font(heading):null,visibleText:letters.length,samples,verifyDetails:await Promise.all(verifyDetails)};
}

async function measure(page,action,ink,detailIds) {
  const result=await page.evaluate(metrics,{action,ink,alternate,detailIds});
  const stress=await page.evaluate(()=>{
    const sheet=new CSSStyleSheet(),old=document.adoptedStyleSheets.slice();
    try {
      document.adoptedStyleSheets=[...old,sheet];
      function trial(rule){
        sheet.replaceSync('*{transition:none!important}'+rule);
        return Math.max(0,document.documentElement.scrollWidth-innerWidth);
      }
      return [trial('html{font-size:200%!important}'),
        trial('body *{letter-spacing:.12em!important;word-spacing:.16em!important;line-height:1.5!important}p{margin-block-end:2em!important}')];
    } finally{document.adoptedStyleSheets=old}
  });
  return {...result,rootOverflow:stress[0],spacingOverflow:stress[1]};
}

// Identify excess whitespace above a nearby decision. Avoid reordering content,
// shrinking type, cropping an image or trying to compress a long article.
function fitPlan({action,compact=false,detailBelow=0,bodyMin=16}){
  const button=action?document.querySelector(action):document.querySelector('[data-task],[data-wdes-primary]')||
    document.querySelector('main button[type=submit],main input[type=submit]')||
    document.querySelector('main button,main [role=button],main a[href]')||document.querySelector('button');
  const main=button?.closest('main')||button?.closest('article,form');
  if(!main)return '';
  const actionEdge=button.getBoundingClientRect().bottom;
  const nearby=detailBelow>0&&detailBelow<=innerHeight*.5;
  const edge=nearby?Math.max(actionEdge,innerHeight+detailBelow):actionEdge;
  if(edge<=innerHeight*.9||edge>innerHeight*1.8||compact&&innerWidth>600)return '';
  const rules=[];
  const selector=e=>{
    const parts=[];
    while(e&&e!==document.body){
      const p=e.parentElement;
      if(!p||parts.length>10)return '';
      if(!/^[a-z][a-z0-9-]*$/.test(e.localName))return '';
      parts.unshift(e.localName+':nth-child('+(Array.prototype.indexOf.call(p.children,e)+1)+')');
      e=p;
    }
    return 'html body > '+parts.join(' > ');
  };
  const candidates=[document.querySelector('body > header'),main,...main.querySelectorAll('*')].filter(Boolean).slice(0,160);
  for(const e of candidates){
    if(e!==button&&(button.contains(e)||e.closest('svg, button, [role=button], [hidden], [aria-hidden=true]')))continue;
    const r=e.getBoundingClientRect();
    if(!r.width||!r.height||r.top>=edge||r.width<innerWidth*.18)continue;
    const style=getComputedStyle(e);
    if(['fixed','absolute','sticky'].includes(style.position)||style.writingMode!=='horizontal-tb')continue;
    const sel=selector(e);
    if(!sel)continue;
    const changes=[];
    for(const key of ['margin-block-start','margin-block-end','padding-block-start','padding-block-end','row-gap']){
      if(e===button&&key!=='margin-block-start')continue;
      const space=style.getPropertyValue(key);
      if(!space.endsWith('px')||parseFloat(space)<(compact?6:12))continue;
      if(e.contains(button)&&key.endsWith('end'))continue;
      if(key==='row-gap'&&!/flex|grid/.test(style.display))continue;
      const pair=e.children.length===2&&/flex|grid/.test(style.display)&&
        e.firstElementChild.matches('dt,span,label')&&e.lastElementChild.matches('dd,strong,b,output');
      const dense=compact&&(pair||e.matches('dl > div,li,figcaption,small'));
      const limit=compact?(dense?4:e.matches('header,main')||e===button?8:6):e.matches('h1,h2,p,dt,dd,li,dl > div')?8:10;
      if(parseFloat(space)>limit)changes.push(key+':'+limit/16+'rem');
    }
    if(compact&&e===button)changes.push('padding-block:.58em');
    if(compact&&e!==button){
      // Respect the phone's original display scale instead of deriving a
      // second oversized mobile headline from its desktop measurement.
      if(e.matches('h1')&&parseFloat(style.fontSize)>=28){
        const rem=parseFloat(style.fontSize)/parseFloat(getComputedStyle(document.documentElement).fontSize);
        changes.push('font-size:clamp('+rem.toFixed(3)+'rem,8vw,'+Math.max(2.25,rem).toFixed(3)+'rem)');
      }
      if(e.matches('p,li')&&parseFloat(style.lineHeight)>parseFloat(style.fontSize)*1.4)
        changes.push('line-height:1.4');
      if(e.matches('article > p:first-of-type')&&parseFloat(style.fontSize)>=bodyMin){
        const rem=parseFloat(style.fontSize)/parseFloat(getComputedStyle(document.documentElement).fontSize);
        changes.push('font-size:'+rem.toFixed(3)+'rem');
      }
      if(e.matches('li')&&e.children.length===2&&e.firstElementChild.matches('b,strong')&&
        e.lastElementChild.matches('span')&&!e.querySelector('a,button,input')&&getComputedStyle(e.lastElementChild).display==='block'){
        rules.push(sel+' > span:last-child{display:inline;margin-inline-start:.35em}');
      }
      if((e.matches('div')&&style.display==='block'||e.matches('header')&&style.display==='grid')&&e.children.length===2&&
        e.firstElementChild.matches('strong')&&e.lastElementChild.matches('span')&&!e.querySelector('a,button,input')){
        changes.push('display:flex','align-items:baseline','flex-wrap:wrap','column-gap:.625rem');
      }
    }
    if(changes.length)rules.push(sel+'{'+changes.join(';')+'}');
    if(e.matches('figure')&&r.top<innerHeight&&r.height>innerHeight*.24){
      const art=e.querySelector(':scope > img:only-of-type,:scope > svg[viewBox]:only-of-type');
      if(art&&!art.querySelector('text,a,foreignObject')&&!e.querySelector('picture,button,[tabindex]')&&
        getComputedStyle(e).display==='block'&&getComputedStyle(art).position==='static'){
        const el=selector(art);
        if(el)rules.push(el+'{display:block;inline-size:auto;max-inline-size:100%;block-size:clamp(8rem,20svh,15rem);object-fit:contain;margin-inline:auto}');
      }
    }
    if(rules.length>=28)break;
  }
  return rules.join('\n');
}

const hard=['overflow','rootOverflow','spacingOverflow','lostAction','clip','lowContrast','small','short',
  'actionClipped','actionOccluded','actionTooSmall','detailClipped'];
function challenge(checks,baseline,verifyDetails) {
  let penalty=0;
  const rejected=[];
  for(const [i,s] of checks.entries()){
    const prev=baseline[i];
    for(const key of hard)if(s[key]>prev[key])rejected.push(s.width+'px '+key);
    if(s.visibleText<prev.visibleText || (prev.heading && !s.heading) || s.media<prev.media)rejected.push(s.width+'px lost content');
    if(s.actionVisible!==null&&s.actionVisible<prev.actionVisible)rejected.push(s.width+'px action moved');
    const visible=new Set(verifyDetails?s.verifyDetails:s.visibleDetailIds);
    const expected=verifyDetails?verifyDetails[i]:prev.visibleDetailIds;
    if(s.detailCount<prev.detailCount||expected.some(id=>!visible.delete(id)))
      rejected.push(s.width+'px lost decision detail');
    penalty+=hard.reduce((t,k)=>t+s[k],0)*10+s.tails*3+(100-(s.actionVisible??100))*.16+
      Math.min(600,s.actionBelow)/60+Math.min(8,s.detailCount-s.detailVisible)*2+Math.min(600,s.detailBelow)/120;
  }
  return {rejected,penalty:Math.round(penalty*10)/10};
}

// The app may switch palettes independently of the OS. Stop the light
// correction at an alternate theme boundary, including nested components.
const alternate=[
  '.dark','.dark-mode','.theme-dark','.dark-theme','[data-dark="true" i]',
  ...['wdes-theme','theme','bs-theme','color-scheme','color-mode'].map(key=>
    '[data-'+key+']:not([data-'+key+'="light" i])'),
].join(',');
function contrastCSS(repairs) {
  return '\n@media (prefers-color-scheme: light) {\n'+
    '@scope (:root:not('+alternate+')) to ('+alternate+') {\n'+
    repairs.map(r=>r.path+' { color:'+r.color+' }').join('\n')+'\n}\n}';
}

function report(dir,results) {
  const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const order=results.attempts.map((r,i)=>i);
  for(let i=order.length-1;i>0;i--){
    const j=require('node:crypto').randomInt(i+1);
    [order[i],order[j]]=[order[j],order[i]];
  }
  const gallery=order.map((i,k)=>{
    const name=String.fromCharCode(65+k);
    return `<figure><figcaption>${name} <span hidden>${safe(results.attempts[i].id)}</span></figcaption>
      <a href="${i}-390.png"><img src="${i}-390.png" alt="${name}, mobile"></a>
      <a href="${i}-1280.png"><img src="${i}-1280.png" alt="${name}, desktop"></a></figure>`;
  }).join('');
  fs.writeFileSync(path.join(dir,'blind.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WDES · Blind review</title>
    <style>body{margin:3%;background:#f5f4ee;color:#132a27;font:16px/1.5 system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px}figure{margin:0;background:white;padding:12px}img{display:block;max-width:100%;margin:16px auto}button{font:inherit;padding:10px;margin:0 0 24px}figcaption{font-weight:700}span{margin-left:12px}</style>
    <h1>WDES · Blind review</h1><p>Pick a treatment for reading, character and task clarity across both views. Open any image at full size.</p>
    <button onclick="document.querySelectorAll('span,a[hidden]').forEach(el=>el.hidden=false);this.hidden=true">Reveal directions</button>
    <a hidden href="index.html">Review measurements</a><main>${gallery}</main></html>`,{flag:'wx'});
  const cards=results.attempts.map((r,i)=>{
    const label=r.id===results.selected.id?' · Selected':'';
    return `<article><h2>${safe(r.id+label)}</h2><p>${safe(r.rejected.join(', ')||'No new measured regressions')}</p>
      <table><tr><th>Width</th><th>Overflow</th><th>Root 200%</th><th>Spacing</th></tr>
      ${r.checks.map(s=>`<tr><td>${s.width}</td><td>${s.overflow}px</td><td>${s.rootOverflow}px</td><td>${s.spacingOverflow}px</td></tr>`).join('')}</table>
      <table><tr><th>Width</th><th>Low contrast</th><th>Unmeasured</th><th>Action</th></tr>
      ${r.checks.map(s=>`<tr><td>${s.width}</td><td>${s.lowContrast}</td><td>${s.contrastUnmeasured}</td><td>${s.actionVisible==null?'–':s.actionVisible+'%'}</td></tr>`).join('')}</table>
      <table><tr><th>Width</th><th>Target (px)</th><th>Clipped</th><th>Blocked points</th><th>Visible details</th></tr>
      ${r.checks.map(s=>`<tr><td>${s.width}</td><td>${s.actionWidth==null?'–':s.actionWidth+' × '+s.actionHeight}</td><td>${s.actionClipped?'Yes':'No'}</td><td>${s.actionOccluded}</td><td>${s.detailVisible} / ${s.detailCount}</td></tr>`).join('')}</table>
      <a href="${i}-390.png"><img loading="lazy" src="${i}-390.png" alt="Phone"></a><a href="${i}-1280.png"><img loading="lazy" src="${i}-1280.png" alt="Wide"></a></article>`;
  }).join('');
  fs.writeFileSync(path.join(dir,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WDES design review</title>
    <style>body{margin:4%;background:#f5f4ee;color:#132a27;font:16px/1.5 system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:24px}article{background:white;padding:16px;overflow:auto;border-top:4px solid #166859}h1{font:500 44px/1.1 Georgia}h2{font-size:21px}table{width:100%;font-size:12px;text-align:left}td,th{padding:5px 2px}img{max-width:100%;display:block;margin:20px auto}</style>
    <h1>WDES · Design review</h1><p><a href="blind.html">Blind comparison</a> · Selected <strong>${safe(results.selected.id)}</strong>. Compare the first screen and the full composition at both widths. Measurements support visual review. They cannot predict human preferences.</p>
    <p>Unmeasured counts sampled text with unresolved contrast. Action measures visible area. Blocked points count up to five hit tests on the visible part of an enabled action. Details count detected prices, descriptions and choices fully in view. Review the wording and order before confirmation. No action was triggered.</p><main>${cards}</main></html>`,{flag:'wx'});
}

async function main(config,runtime={}) {
  const send=runtime.send||(value=>process.stdout.write(JSON.stringify(value)));
  if(config.mode==='motion')return send({css:motion(config.motion)});
  if(config.mode==='identity')return send({directions:ranked(config).slice(0,3)});
  const chromium=runtime.chromium||require('playwright').chromium;
  const browser=await chromium.launch({executablePath:runtime.executable||process.env.WDES_CHROMIUM||undefined});
  const sizes=[[390,844],[1280,800],[320,700],[768,1024]];
  const pages=[];
  const detailIds=new Map();
  // Validate the original document even if it changed after its last measurement.
  const checkDocuments=()=>Promise.all(pages.map(page=>detailIds.get(page).evaluate(()=>true)));
  try {
    for(const [width,height] of sizes){
      const context=await browser.newContext({
        viewport:{width,height},reducedMotion:'reduce',serviceWorkers:'block',offline:true,acceptDownloads:false,
      });
      await context.route('**/*',route=>{
        const request=route.request();
        return ['GET','HEAD'].includes(request.method())&&withinProject(request.url())?route.continue():route.abort();
      });
      await context.routeWebSocket(/.*/,socket=>socket.close());
      const page=await context.newPage();
      page.setDefaultTimeout(10000);
      await page.goto(config.url);
      pages.push(page);
    }
    // An inline startup script can outlast network idle. Require the current
    // document to finish loading first. A reload restarts this check in-page.
    await Promise.all(pages.map(async page=>{
      await page.waitForFunction(()=>{
        const end=performance.getEntriesByType('navigation')[0]?.loadEventEnd;
        return end>0 && performance.now()-end>=500;
      });
      await page.waitForLoadState('networkidle');
      if(page.url().split('#')[0]!==config.url)throw Error('Unexpected page navigation');
      await page.evaluate(()=>document.fonts.ready);
      detailIds.set(page,await page.evaluateHandle(()=>({ids:new WeakMap(),next:0})));
    }));
    const read=async (page,ink)=>({width:page.viewportSize().width,
      ...await measure(page,config.action,ink,detailIds.get(page))});
    if(config.mode==='verify'){
      const verified=await Promise.all(pages.map(page=>read(page)));
      if(challenge(verified,config.expected,config.verifyDetails).rejected.length ||
         verified.some((s,i)=>s.heading!==config.expected[i].heading || s.short!==config.expected[i].short || s.actionVisible!==config.expected[i].actionVisible)){
        throw Error('Saved styles differ from the selected preview');
      }
      for(const page of pages.slice(0,2)){
        const ok=await page.evaluate(()=>[...document.querySelectorAll('style[data-wdes-refine]')].some(el=>el.sheet?.cssRules.length));
        if(!ok)throw Error('The page did not load the stylesheet');
      }
      await checkDocuments();
      return send({ok:true});
    }
    const probes=await Promise.all(pages.map(page=>page.evaluate(metrics,{probe:true,action:config.action})));
    const probe=probes[1];
    // A responsive template can move the target or change what is behind its text.
    if(probes.some(p=>p.control!==probe.control))probe.control=null;
    probe.inlineControl=probes.every(p=>p.inlineControl);
    probe.paintControl=probes.every(p=>p.paintControl);
    if(probe.control&&probe.paintControl){
      const masks=await Promise.all(pages.map(page=>page.evaluate(authoredPaint,[probe.control])));
      probe.rest=paintGuard(...masks.flat());
    }
    const rankedDirections=ranked(config,probe);
    const directions=config.identity==='auto'?rankedDirections.slice(0,3):Array(3).fill(rankedDirections[0]);
    const attempts=[], styles=new Map(),plans=new Map();
    async function attempt(id,css,base,repairs){
      const index=attempts.length;
      const observed=[];
      const checks=await Promise.all(pages.map(async(page,i)=>{
        const node=css?await page.addStyleTag({content:css}):null;
        try {
          if(node && !await node.evaluate(el=>el.sheet?.cssRules.length))throw Error('Preview styles blocked');
          await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
          const {samples,...result}=await read(page,repairs?repairs.map(r=>r.path):'scan');
          observed[i]=samples;
          if(i<2)await page.screenshot({path:path.join(config.out,index+'-'+result.width+'.png'),animations:'disabled',fullPage:true});
          return result;
        } finally { if(node)await node.evaluate(el=>el.remove()); }
      }));
      const candidate={id,checks,...challenge(checks,attempts[0]?.checks||checks)};
      if(repairs){
        const diff=challenge(checks,base.checks);
        for(const reason of diff.rejected)if(!candidate.rejected.includes(reason))candidate.rejected.push(reason);
        for(const [i,s] of checks.entries()){
          if(s.lowContrast!==base.checks[i].lowContrast-repairs.length||
             repairs.some(r=>!observed[i].some(t=>!t.weak&&t.path===r.path&&t.key===r.key&&t.bg===r.bg&&t.original===r.color)))
            candidate.rejected.push(s.width+'px contrast repair unconfirmed');
        }
      }else{
        plans.set(candidate,observed[0].filter(r=>observed.every(view=>view.some(t=>
          t.path===r.path&&t.key===r.key&&t.bg===r.bg&&t.original===r.original&&t.color===r.color))));
      }
      attempts.push(candidate);styles.set(candidate,css);
      return candidate;
    }
    const before=await attempt('original','');
    const roles=['voice','task','complete'];
    for(const [i,profile] of directions.entries()){
      await attempt(profile.name+'-'+roles[i],style(profile,roles[i],probe,config.votes));
    }
    // Select the strongest reading treatment separately from control visibility.
    const reading=[0,2].sort((a,b)=>{
      const cost=i=>attempts[i+1].rejected.length*1000+attempts[i+1].checks.reduce((n,c)=>n+c.tails,0)*4-directions[i].weight;
      return cost(a)-cost(b);
    })[0];
    const chosen=directions[reading];
    const hybrid=style(chosen,'complete',probe,config.votes);
    // A locked family or a winning third direction can reproduce the
    // complete treatment exactly. Keep one set of measurements and images.
    const same=attempts.find(r=>styles.get(r)===hybrid);
    const next=same||await attempt('combined',hybrid);
    if(same){
      same.alias=same.id;
      same.id='combined';
    }
    if(next.rejected.length){
      const smaller={...chosen,scale:Math.min(1,chosen.scale)};
      await attempt('adjusted',style(smaller,'complete',probe,config.votes)+
        '\n@media(max-width:420px){body h1{font-size:clamp(1.6rem,8vw,2.15rem);margin-block:.35em}body main{padding-block:.6rem}body p{margin-block:.6em}}');
    }
    if(before.checks.some(s=>s.actionVisible!==null&&(s.actionVisible<100||s.detailBelow>0))){
      const regions=['(min-width:361px) and (max-width:600px)','(min-width:961px)','(max-width:360px)','(min-width:601px) and (max-width:960px)'];
      const options=i=>({action:config.action,detailBelow:before.checks[i].detailBelow,bodyMin:chosen.bodyMin});
      const plans=await Promise.all(pages.map((page,i)=>page.evaluate(fitPlan,options(i))));
      const css=plans.map((s,i)=>s?'@media '+regions[i]+'{\n'+s+'\n}':'').join('\n');
      if(css.trim()&&css.length<40000){
        const fit=await attempt('fit',hybrid+'\n'+css);
        if(fit.rejected.length)await attempt('spacing',css+'\n'+motion(chosen.motion,chosen.duration));
        if(fit.checks.some(s=>s.width<=600&&(s.actionVisible<100||s.detailBelow>0))){
          const dense=await Promise.all(pages.map(async(page,i)=>{
            const check=fit.checks[i];
            if(check.width>600||check.actionVisible===100&&!check.detailBelow)return plans[i];
            return await page.evaluate(fitPlan,{...options(i),compact:true})||plans[i];
          }));
          const concise=dense.map((s,i)=>s?'@media '+regions[i]+'{\n'+s+'\n}':'').join('\n');
          if(concise!==css&&concise.length<40000)await attempt('compact',hybrid+'\n'+concise);
        }
      }
    }
    const eligible=s=>!s.rejected.length&&s.penalty<=before.penalty;
    const preferCombined=r=>Number(r.id==='combined'||(!!config.studio&&r.id==='contrast-combined'));
    const rank=(a,b)=>a.penalty-b.penalty || preferCombined(b)-preferCombined(a);
    const best=attempts.slice(1).filter(eligible).sort(rank)[0]||before;
    // First isolate the color change. Also preserve a winning layout if
    // exactly the same text and colors can be repaired on that treatment.
    for(const base of new Set([before,best])){
      const repairs=plans.get(base).filter(r=>plans.get(before).some(t=>
        t.path===r.path&&t.key===r.key&&t.bg===r.bg&&t.original===r.original));
      if(!repairs.length)continue;
      const css=styles.get(base)+contrastCSS(repairs);
      if(css.length<60000)await attempt(base===before?'contrast':'contrast-'+base.id,css,base,repairs);
    }
    await checkDocuments();
    const finalists=attempts.slice(1).filter(eligible);
    for(const [candidate,css] of styles){
      if(css)fs.writeFileSync(path.join(config.out,candidate.id+'.css'),css,{flag:'wx'});
    }
    const selected=config.choose?finalists.find(r=>r.id===config.choose||r.alias===config.choose):
      finalists.sort(rank)[0]||before;
    if(!selected)throw Error('Unknown candidate or a measured regression. Choose a finalist.');
    const verifyDetails=selected.checks.map(s=>s.verifyDetails);
    for(const row of attempts)for(const check of row.checks)delete check.verifyDetails;
    const result={eligible:selected!==before,selected,attempts,directions,finalists:finalists.map(f=>f.id)};
    if(result.eligible)fs.writeFileSync(path.join(config.out,'chosen.css'),styles.get(selected),{flag:'wx'});
    report(config.out,result);
    send({...result,verifyDetails});
  } catch(error) {
    if(/execution context was destroyed|JSHandle is disposed|JSHandles can be evaluated only|cannot find context with specified id|waitFor(?:LoadState|Function): Timeout/i.test(error.message))
      throw Error('Page reloaded or navigated during measurement. Disable automatic navigation and retry.');
    throw error;
  } finally { await browser.close(); }
}

if (module.parent) module.exports = { main };
