'use strict';
const fs = require('node:fs'), path = require('node:path');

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
    return {name,weight,reasons,font:keepDisplay?'var(--display, '+profile.font+')':profile.font,scale:profile.scale,
      accent:config.accent || signals.brand || profile.accent, radius:profile.radius,
      motion:config.motion && config.motion!=='auto'?config.motion:plain?'calm':profile.motion,
      bodyMin:plain?18:16, target:plain?48:44};
  }).sort((a,b)=>b.weight-a.weight);
}

function motion(mode) {
  if(mode==='off')return '';
  const ms={calm:190,brisk:115,playful:230}[mode];
  const easing=mode==='playful'?'cubic-bezier(.24,1.32,.42,1)':'cubic-bezier(.22,.72,.32,1)';
  return `@media (prefers-reduced-motion:no-preference) {
  :where(button, [role="button"], [data-wdes-interactive]) {
    transition: background-color ${ms}ms ease, color ${ms}ms ease, translate ${ms}ms ${easing};
  }
  @media (hover:hover) {
    :where(button,[role="button"],[data-wdes-interactive]):not(:disabled,[aria-disabled=true]):hover { translate:0 -${mode==='playful'?2:1}px }
  }
  :where(button,[role="button"]):active { translate:0 1px }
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
  const gap={compact:10,balanced:16,airy:24}[favorite('layout',['balanced','compact','airy'])];
  const control='main button[type="submit"], button[data-task], [data-wdes-primary]';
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
  outline:3px solid currentColor;outline-offset:3px;box-shadow:0 0 0 3px Canvas
}
${type?`
body h1 {
  font-family:var(--wdes-display);font-size:clamp(1.85rem,${Math.round(headline*.55)/16}rem + ${(headline/30).toFixed(2)}vw,${headline/16}rem);
  line-height:1.1;letter-spacing:${profile.name==='technical'?'0':'-.022em'};
  font-weight:${['editorial','craft'].includes(profile.name)?500:700}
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
${control} {
  color:var(--wdes-on-accent);background:var(--wdes-accent);border-radius:var(--wdes-radius);
  border:1px solid transparent;padding:.72em 1.2em;font-weight:650;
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
  body :is(button[data-task],button[type="submit"],[data-wdes-primary]) { min-inline-size:min(100%,12rem) }
}
`:''}
${motion(profile.motion)}`;
}

// Runs inside each isolated Chromium page. Return counts, never form values.
function metrics({action, probe}) {
  function visible(el) {
    return el?.getClientRects().length && el.checkVisibility({opacityProperty:true,visibilityProperty:true});
  }
  const heading=document.querySelector('h1');
  const targets=action?document.querySelectorAll(action):[];
  if(action && targets.length!==1)throw Error('The action must match one element on the page.');
  const cta=action?targets[0]:document.querySelector('[data-task],[data-wdes-primary]')||
    document.querySelector('main button,main a[href],button');
  const font=el=>parseFloat(getComputedStyle(el).fontSize);
  const controls=[...document.querySelectorAll('button,select,input:not([type=hidden]),[role=button]')].filter(visible);
  if(probe){
    const declared=getComputedStyle(document.documentElement);
    const brand=['--accent','--brand','--primary'].map(k=>declared.getPropertyValue(k).trim()).find(c=>/^#[a-f0-9]{6}$/i.test(c));
    const desc=document.querySelector('main p, article p');
    const decision=[desc?.textContent,cta?.textContent].join(' ').slice(0,360).toLowerCase();
    const headingStyle=visible(heading)?getComputedStyle(heading):null;
    return {headline:visible(heading)?font(heading):40,subject:(document.title+' '+(heading?.textContent||'')).slice(0,180).toLowerCase(),decision,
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
  let small=0,clip=0,lowContrast=0,tails=0;
  const letters=[...document.querySelectorAll('body *')].filter(n=>!n.closest('svg,[aria-hidden=true],script,style')&&
    [...n.childNodes].some(c=>c.nodeType===3&&c.data.trim())&&visible(n)).slice(0,600);
  for(const n of letters){
    const s=getComputedStyle(n);
    if(font(n)<12)small++;
    if((n.clientWidth&&/hidden|clip/.test(s.overflowX)&&n.scrollWidth>n.clientWidth+1)||
       (n.clientHeight&&/hidden|clip/.test(s.overflowY)&&n.scrollHeight>n.clientHeight+1))clip++;
    const fg=lum(s.color);
    let bg=null;
    for(let a=n;a;a=a.parentElement){
      const color=getComputedStyle(a);
      if(color.backgroundImage!=='none')break;
      bg=lum(color.backgroundColor);
      if(bg!==null)break;
      if(!color.backgroundColor.endsWith(', 0)'))break;
    }
    if(fg!==null&&bg!==null&&(Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)<(font(n)>=24?3:4.5))lowContrast++;
    if(n.matches('p,h1,h2')&&n.childElementCount===0&&n.textContent.length>18){
      const range=document.createRange();range.selectNodeContents(n);
      const lines=[...range.getClientRects()].filter(r=>r.width);
      if(lines.length>=2&&lines.at(-1).width<.28*lines.at(-2).width)tails++;
    }
  }
  const box=cta?.getBoundingClientRect();
  const visiblePct=visible(cta)&&box.height&&box.width?
    Math.round(100*Math.max(0,Math.min(innerHeight,box.bottom)-Math.max(0,box.top))/box.height*
      Math.max(0,Math.min(innerWidth,box.right)-Math.max(0,box.left))/box.width):0;
  const media=[...document.querySelectorAll('main img,main svg,article img,article svg')].filter(visible)
    .filter(e=>{const r=e.getBoundingClientRect();return r.width>=96&&r.height>=72;});
  return {overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),clip,small,lowContrast,tails,media:media.length,
    lostAction:cta&&!visible(cta)?1:0,actionVisible:cta?visiblePct:null,
    actionBelow:box?Math.max(0,Math.round(box.bottom-innerHeight)):0,
    short:controls.filter(n=>!n.matches('[type=radio],[type=checkbox]')&&n.getBoundingClientRect().height<40).length,
    heading:visible(heading)?font(heading):null,visibleText:letters.length};
}

async function measure(page,action) {
  const result=await page.evaluate(metrics,{action});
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
function fitPlan(action){
  const button=action?document.querySelector(action):document.querySelector('[data-task],[data-wdes-primary]')||
    document.querySelector('main button,main a[href],button');
  const main=button?.closest('main')||button?.closest('article');
  if(!main)return '';
  const edge=button.getBoundingClientRect().bottom;
  if(edge<=innerHeight*.9||edge>innerHeight*1.8)return '';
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
      if(!space.endsWith('px')||parseFloat(space)<12)continue;
      if(e.contains(button)&&key.endsWith('end'))continue;
      if(key==='row-gap'&&!/flex|grid/.test(style.display))continue;
      const limit=e.matches('h1,h2,p,dt,dd,li,dl > div')?8:10;
      if(parseFloat(space)>limit)changes.push(key+':'+limit/16+'rem');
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

const hard=['overflow','rootOverflow','spacingOverflow','lostAction','clip','lowContrast','small','short'];
function challenge(checks,baseline) {
  let penalty=0;
  const rejected=[];
  for(const [i,s] of checks.entries()){
    const prev=baseline[i];
    for(const key of hard)if(s[key]>prev[key])rejected.push(s.width+'px '+key);
    if(s.visibleText<prev.visibleText || (prev.heading && !s.heading) || s.media<prev.media)rejected.push(s.width+'px lost content');
    if(s.actionVisible!==null&&s.actionVisible<prev.actionVisible)rejected.push(s.width+'px action moved');
    penalty+=hard.reduce((t,k)=>t+s[k],0)*10+s.tails*3+(100-(s.actionVisible??100))*.1+Math.min(600,s.actionBelow)/80;
  }
  return {rejected,penalty:Math.round(penalty*10)/10};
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
      <table><tr><th>Width</th><th>Overflow</th><th>Root 200%</th><th>Spacing</th><th>Action</th></tr>
      ${r.checks.map(s=>`<tr><td>${s.width}</td><td>${s.overflow}px</td><td>${s.rootOverflow}px</td><td>${s.spacingOverflow}px</td><td>${s.actionVisible==null?'–':s.actionVisible+'%'}</td></tr>`).join('')}</table>
      <a href="${i}-390.png"><img loading="lazy" src="${i}-390.png" alt="Phone"></a><a href="${i}-1280.png"><img loading="lazy" src="${i}-1280.png" alt="Wide"></a></article>`;
  }).join('');
  fs.writeFileSync(path.join(dir,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WDES design review</title>
    <style>body{margin:4%;background:#f5f4ee;color:#132a27;font:16px/1.5 system-ui}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,360px),1fr));gap:24px}article{background:white;padding:16px;overflow:auto;border-top:4px solid #166859}h1{font:500 44px/1.1 Georgia}h2{font-size:21px}table{width:100%;font-size:12px;text-align:left}td,th{padding:5px 2px}img{max-width:100%;display:block;margin:20px auto}</style>
    <h1>WDES · Design review</h1><p><a href="blind.html">Blind comparison</a> · Selected <strong>${safe(results.selected.id)}</strong>. Compare the first screen and the full composition at both widths. Measurements support visual review. They cannot predict human preferences.</p><main>${cards}</main></html>`,{flag:'wx'});
}

async function main(config) {
  const send=value=>process.stdout.write(JSON.stringify(value));
  if(config.mode==='motion')return send({css:motion(config.motion)});
  if(config.mode==='identity')return send({directions:ranked(config).slice(0,3)});
  const {chromium}=require('playwright');
  const browser=await chromium.launch({executablePath:process.env.WDES_CHROMIUM||undefined});
  const sizes=[[390,844],[1280,800],[320,700],[768,1024]];
  const pages=[];
  try {
    for(const [width,height] of sizes){
      const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
      page.setDefaultTimeout(10000);
      await page.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
      await page.goto(config.url);
      if(page.url()!==config.url)throw Error('Unexpected page navigation');
      await page.evaluate(()=>document.fonts.ready);
      pages.push(page);
    }
    const read=async page=>({width:page.viewportSize().width,...await measure(page,config.action)});
    if(config.mode==='verify'){
      const verified=await Promise.all(pages.map(read));
      if(challenge(verified,config.expected).rejected.length ||
         verified.some((s,i)=>s.heading!==config.expected[i].heading || s.short!==config.expected[i].short || s.actionVisible!==config.expected[i].actionVisible)){
        throw Error('Saved styles differ from the selected preview');
      }
      for(const page of pages.slice(0,2)){
        const ok=await page.evaluate(()=>[...document.querySelectorAll('style[data-wdes-refine]')].some(el=>el.sheet?.cssRules.length));
        if(!ok)throw Error('The page did not load the stylesheet');
      }
      return send({ok:true});
    }
    const probe=await pages[1].evaluate(metrics,{probe:true,action:config.action});
    const rankedDirections=ranked(config,probe);
    const directions=config.identity==='auto'?rankedDirections.slice(0,3):Array(3).fill(rankedDirections[0]);
    const attempts=[], styles=new Map();
    async function attempt(id,css){
      const index=attempts.length;
      const checks=await Promise.all(pages.map(async(page,i)=>{
        const node=css?await page.addStyleTag({content:css}):null;
        try {
          if(node && !await node.evaluate(el=>el.sheet?.cssRules.length))throw Error('Preview styles blocked');
          await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
          const result=await read(page);
          if(i<2)await page.screenshot({path:path.join(config.out,index+'-'+result.width+'.png'),animations:'disabled',fullPage:true});
          return result;
        } finally { if(node)await node.evaluate(el=>el.remove()); }
      }));
      const candidate={id,checks,...challenge(checks,attempts[0]?.checks||checks)};
      attempts.push(candidate);styles.set(id,css);
      if(css)fs.writeFileSync(path.join(config.out,id+'.css'),css,{flag:'wx'});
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
    const next=await attempt('combined',hybrid);
    if(next.rejected.length){
      const smaller={...chosen,scale:Math.min(1,chosen.scale)};
      await attempt('adjusted',style(smaller,'complete',probe,config.votes)+
        '\n@media(max-width:420px){body h1{font-size:clamp(1.6rem,8vw,2.15rem);margin-block:.35em}body main{padding-block:.6rem}body p{margin-block:.6em}}');
    }
    if(before.checks.some(s=>s.actionVisible!==null&&s.actionVisible<100)){
      const regions=['(min-width:361px) and (max-width:600px)','(min-width:961px)','(max-width:360px)','(min-width:601px) and (max-width:960px)'];
      const plans=await Promise.all(pages.map(page=>page.evaluate(fitPlan,config.action)));
      const css=plans.map((s,i)=>s?'@media '+regions[i]+'{\n'+s+'\n}':'').join('\n');
      if(css.trim()&&css.length<40000){
        const fit=await attempt('fit',hybrid+'\n'+css);
        if(fit.rejected.length)await attempt('spacing',css+'\n'+motion(chosen.motion));
      }
    }
    const finalists=attempts.slice(1).filter(s=>!s.rejected.length&&s.penalty<=before.penalty);
    const selected=config.choose?finalists.find(r=>r.id===config.choose):
      finalists.sort((a,b)=>a.penalty-b.penalty || Number(b.id==='combined')-Number(a.id==='combined'))[0]||before;
    if(!selected)throw Error('Unknown candidate or a measured regression. Choose a finalist.');
    const result={eligible:selected!==before,selected,attempts,directions,finalists:finalists.map(f=>f.id)};
    if(result.eligible)fs.writeFileSync(path.join(config.out,'chosen.css'),styles.get(selected.id),{flag:'wx'});
    report(config.out,result);
    send(result);
  } finally { await browser.close(); }
}
