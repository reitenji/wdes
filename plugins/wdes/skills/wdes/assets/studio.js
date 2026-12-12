'use strict';
const el = id => document.getElementById(id);
const data = JSON.parse(el('data').textContent);
let index = data.index, direction = data.direction, tab = 0, dark = false;
let customAccent=null;
const entry = () => data.systems[index][direction];
const tr = entry().system.recipe.lang === 'tr';
const t = (en, turkish) => tr ? turkish : en;
const add = (parent, tag, text) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
};
document.documentElement.lang = tr ? 'tr' : 'en';
document.querySelectorAll('[data-text]').forEach(node => {
  node.textContent = t(...node.dataset.text.split('|'));
});
for (const [id,en,turkish] of [
  ['workspace','Preview','Önizleme'],['wide','Fit workspace','Alana sığdır'],
  ['narrow','Phone width','Telefon genişliği'],['close','Close','Kapat'],['theme','Dark theme','Koyu tema']
]) {
  el(id).setAttribute('aria-label', t(en,turkish));
  el(id).title = t(en,turkish);
}
const options = [
  [t('Signature','Özgün'),t('Start from the subject','Konuya özgü düzen'),'M1 4h18v29H1zM23 4h18v6H23zM23 14h16v3H23zM23 21h14v3H23zM23 28h16v5H23z'],
  [t('Focus','Odak'),t('Put the task first','Önce ana görev'),'M1 4h24v6H1zM1 14h19v3H1zM1 21h21v3H1zM1 28h18v5H1zM29 4h12v29H29z'],
  [t('Story','Anlatı'),t('Lead with an image','Görselle başlayan akış'),'M1 3h40v14H1zM9 21h24v5H9zM13 30h16v3H13z']
];
const groups = [
  [t('Layout','Yerleşim'),['task','layout']],
  [t('Character','Karakter'),['signature','type']],
  [t('Checks','Kontrol'),['avoid','test']]
];
const headings = tr ? {task:'Görev',layout:'Düzen',signature:'İmza',type:'Tipografi',avoid:'Risk',test:'Deneme'} :
  {task:'Task',layout:'Structure',signature:'Signature',type:'Typography',avoid:'Risk',test:'Try it'};

// Fictitious examples demonstrate content, interaction and reading order locally.
const examples = {
  booking:['Kıyı Evleri','Kıyı Evleri','Lake house','Göl evi','A cabin for two with a private pier. Choose a boat arrival time.','İki kişilik, özel iskeleli bir ev. Teknenin sizi alacağı saati seçin.','8 June · 2 guests','8 Haziran · 2 kişi','Check availability','Saati seç','Time selected','Saat seçildi'],
  commerce:['Terra','Terra','Dune vase','Kum vazo','Hand-thrown stoneware with a satin glaze. Choose a height.','Elde şekillendirilmiş, saten sırlı seramik. Yüksekliği seçin.','Ships in 3 days','3 günde kargoda','Add to bag','Sepete ekle','Added · Undo','Eklendi · Geri al'],
  menu:['Pasta Vera','Pasta Vera','Lemon tagliatelle','Limonlu tagliatelle','Fresh pasta with lemon zest and sage butter. Contains wheat, eggs and milk.','Limon kabuğu ve adaçaylı tereyağıyla taze makarna. Buğday, yumurta ve süt içerir.','Lunch · £14','Öğle menüsü · 420 TL','Save dish','Yemeği kaydet','Saved · Undo','Kaydedildi · Geri al'],
  dashboard:['Volt','Volt','Energy use','Enerji tüketimi','Grid usage is down 8% from the previous period. Select a period to review.','Şebekeden çekilen enerji önceki döneme göre %8 azaldı. İncelemek için dönem seçin.','Energy report','Enerji raporu','Pin report','Raporu sabitle','Unpin report','Sabitlemeyi kaldır'],
  editorial:['Field Notes','Saha Notları','The quiet shore','Sessiz kıyı','A walk through the old fishing villages where the sea meets the forest.','Ormanla denizin buluştuğu eski balıkçı köylerinde bir yürüyüş.','Fieldwork · 7 min read','Araştırma · 7 dk okuma','Read later','Sonra oku','Remove bookmark','Listeden çıkar'],
  portfolio:['Mina Ada','Mina Ada','Negative space','Negatif alan','An identity study for a public gallery. I designed the wayfinding and print system.','Bir kent galerisi için kimlik çalışması. Yönlendirme ve baskı sistemini tasarladım.','Identity · 2025','Kurumsal kimlik · 2025','Save project','Projeyi kaydet','Remove project','Kayıttan çıkar'],
  learning:['Aperture','Kadraj','Natural light','Doğal ışık','Learn to shape soft shadows with a single window and a sheet of paper.','Bir pencere ve bir kâğıtla yumuşak gölgeler oluşturmayı öğrenin.','Lesson 4 of 8 · 12 min','Ders 4 / 8 · 12 dk','Mark complete','Tamamlandı olarak işaretle','Mark incomplete','Tamamlamayı geri al'],
  saas:['Orsa','Orsa','A shared calendar','Ortak takvim','Schedule client meetings around the hours your team is available.','Müşteri görüşmelerini ekibinizin müsait olduğu saatlere göre planlayın.','Plan for 5 seats','5 kişilik ekip planı','Select plan','Planı seç','Change plan','Planı değiştir'],
  'public-service':['City Library','Kent Kütüphanesi','Reader card','Okur kartı','Bring your photo ID. Residents can apply at any branch at no cost.','Fotoğraflı kimliğinizi getirin. Şehir sakinleri tüm şubelerde ücretsiz başvurabilir.','Mon–Fri · 09.00–17.00','Hafta içi · 09.00–17.00','Save checklist','Listeyi kaydet','Remove checklist','Kaydı kaldır'],
  event:['Echo','Yankı','Open air sessions','Açık hava konserleri','An evening of local music on the waterfront. Doors open one hour before the show.','Sahil sahnesinde yerel müzisyenlerle bir akşam. Kapılar konserden bir saat önce açılır.','12 August · 20.00','12 Ağustos · 20.00','Add to my schedule','Programıma ekle','Remove from schedule','Programımdan çıkar'],
  support:['Meridyen','Meridyen','A delayed parcel','Geciken kargo','Check the last scan in your order. After 48 hours without an update, request a trace.','Siparişinizdeki son hareketi kontrol edin. 48 saat güncelleme gelmezse inceleme isteyin.','Orders · 2 min','Siparişler · 2 dk','This helped','Yararlı buldum','Undo feedback','Oyu geri al'],
  checkout:['Forma','Forma','Order summary','Sipariş özeti','Two linen cushion covers. Prices include delivery. Choose a delivery day.','İki keten yastık kılıfı. Teslimat ücrete dahil. Teslim gününü seçin.','Total £42','Toplam 1.260 TL','Confirm delivery day','Teslim gününü onayla','Change delivery day','Teslim gününü değiştir'],
  docs:['Signal API','Signal API','Webhook events','Webhook olayları','Review the structure of a delivery event and the expected response before connecting your app.','Uygulamanızı bağlamadan önce teslim olayının yapısını ve beklenen yanıtı inceleyin.','API v3 · Events','API v3 · Olaylar','Save reference','Belgeyi kaydet','Remove reference','Kaydı kaldır'],
  studio:['Folio','Folio','A new perspective','Yeni bir açı','A visual identity for a small museum, from its street sign to its printed programmes.','Küçük bir müzenin sokak tabelasından sergi broşürlerine uzanan görsel kimliği.','Art direction · Print','Sanat yönetimi · Baskı','Save case study','Çalışmayı kaydet','Remove case study','Kaydı kaldır'],
  directory:['Near','Yakınımda','Riverside workshop','Nehir atölyesi','A shared workspace with a step-free entrance and a bicycle rack by the gate.','Basamaksız girişi ve kapıda bisiklet parkı olan ortak çalışma alanı.','Open until 18.00 · 850 m','18.00’e kadar açık · 850 m','Save location','Konumu kaydet','Remove location','Konumu kaldır'],
  general:['Rota','Rota','A weekend away','Hafta sonu rotası','A short walk through the city, starting at the old station and ending at the waterfront.','Eski gar binasından başlayıp sahilde biten kısa bir şehir yürüyüşü.','3 stops · 45 min','3 durak · 45 dk','Save route','Rotayı kaydet','Remove route','Kaydı kaldır']
};
const choices = {
  booking:[['10.30','10.30 TRT'],['13.00','13.00 TRT'],['16.30','16.30 TRT']],
  dashboard:[[t('Day','Gün'),'8 kWh'],[t('Week','Hafta'),'56 kWh'],[t('Month','Ay'),'241 kWh']],
  commerce:[['18 cm',t('£36','1.080 TL')],['26 cm',t('£54','1.620 TL')]],
  checkout:[[t('Tuesday','Salı'),t('Tuesday','Salı')],[t('Friday','Cuma'),t('Friday','Cuma')]],
  saas:[[t('Monthly','Aylık'),t('£20 / month','600 TL / ay')],[t('Yearly','Yıllık'),t('£192 / year','5.760 TL / yıl')]]
};
let choice=0, saved=false, day=0;
function booking(details){
  const dates=[t('8 Jun','8 Haz'),t('9 Jun','9 Haz'),t('10 Jun','10 Haz')];
  const times=[['10.30','13.00','16.30'],[],['11.00','15.00']];
  function group(text) {
    const box=add(details,'div');
    box.className='choices';
    box.setAttribute('role','group');box.setAttribute('aria-label',text);
    return box;
  }
  const days=group(t('Arrival date','Giriş günü'));
  const slots=group(t('Boat departure','Tekne saati'));
  const summary=add(details,'p');
  summary.className='fact';summary.setAttribute('aria-live','polite');
  const action=add(details,'button');action.className='commit';
  const update=()=>{
    Array.from(days.children).forEach((b,i)=>b.setAttribute('aria-pressed',day===i));
    Array.from(slots.children).forEach((b,i)=>{
      if(times[day].length)b.setAttribute('aria-pressed',choice===i);
    });
    action.disabled=choice<0;
    action.setAttribute('aria-pressed',saved);
    action.textContent=saved?t('Time saved · Undo','Saat kaydedildi · Geri al'):t('Save time','Saati kaydet');
    const time=choice<0?t('Choose a time','Saat seçin'):times[day][choice]+' (UTC+3)';
    summary.textContent=dates[day]+' · '+(times[day].length?time+t(' · 2 guests',' · 2 kişi'):t('No departures left.','Boş sefer kalmadı.'));
  };
  function change(i,reset){
    day=i;
    if(reset){choice=-1;saved=false}
    slots.replaceChildren();
    times[i].forEach((hour,j)=>{
      add(slots,'button',hour).onclick=()=>{choice=j;saved=false;update()};
    });
    if(!times[i].length){
      add(slots,'button',t('Next opening · 10 Jun →','İlk uygun gün · 10 Haz →')).onclick=()=>{
        change(2,true);slots.firstChild.focus();
      };
    }
    update();
  }
  dates.forEach((name,i)=>{
    add(days,'button',name).onclick=()=>{if(i!==day)change(i,true)};
  });
  action.onclick=()=>{saved=!saved;update()};
  change(day,false);
}
function example(){
  const {recipe:r, notes} = entry().system, id=r.profile, root=el('example');
  const copy=examples[id]||examples.general, label=n=>copy[n*2+(tr?1:0)];
  root.replaceChildren();
  const mast=add(root,'div');mast.className='mast';
  const brand=add(mast,'strong');
  add(brand,'i').className='symbol';brand.append(label(0));add(mast,'span',notes.name);
  const scene=add(root,'div');scene.className='scene';
  const art=add(scene,'div');art.className='picture';art.innerHTML=studioArt(id);
  const details=add(scene,'div');details.className='copy';
  add(details,'h3',label(1));add(details,'p',label(2));
  if(id==='booking')return booking(details);
  const items=choices[id]||[];
  const buttons=add(details,'div');
  if(items.length)buttons.className='choices';
  const fact=add(details,'p');fact.className='fact';fact.setAttribute('aria-live','polite');
  const action=add(details,'button');action.className='commit';
  const refresh=()=>{
    Array.from(buttons.children).forEach((btn,k)=>btn.setAttribute('aria-pressed',k===choice));
    fact.textContent=label(3)+(items.length?' · '+items[choice][1]:'');
    action.setAttribute('aria-pressed',saved);
    action.textContent=label(saved?5:4)+(saved?' ✓':'');
  };
  items.forEach(([name],i)=>{
    add(buttons,'button',name).onclick=()=>{choice=i;saved=false;refresh()};
  });
  action.onclick=()=>{saved=!saved;refresh()};
  refresh();
}
function guidance(){
  const s=entry().system;
  el('advice').replaceChildren();
  Array.from(document.querySelector('.tablist').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
  for(const key of groups[tab][1]){
    const p=add(el('advice'),'p');
    add(p,'b',headings[key]);p.append(key==='layout'?s.layout:s.notes[key]);
  }
}
function luminance(hex){
  return hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255)
    .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
    .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
}
function ratio(a,b){
  const x=luminance(a),y=luminance(b);
  return (Math.floor(100*(Math.max(x,y)+.05)/(Math.min(x,y)+.05))/100).toFixed(2);
}
// Mirror the Rust palette resolver for in-browser color edits. The CLI always
// recomputes these values before using a recipe in a project.
function readable(accent,ink,paper,target){
  const bytes=h=>h.slice(1).match(/../g).map(c=>parseInt(c,16));
  const a=bytes(accent),b=bytes(ink);
  for(let n=0;n<=100;n++){
    const value='#'+a.map((v,i)=>Math.floor((v*(100-n)+b[i]*n)/100).toString(16).padStart(2,'0')).join('');
    if(Number(ratio(value,paper))>=target)return value;
  }
  return ink;
}
function configured(){
  const current=entry();
  const density=el('space').value;
  if(!customAccent&&density==='default')return current;
  const system=structuredClone(current.system);
  const {tokens,recipe}=system;
  if(density!=='default'){
    recipe.density=density;
    tokens.gap={compact:12,balanced:16,open:24}[density];
  }
  if(customAccent){
    recipe.accent=customAccent;
    for(const theme of [tokens.light,tokens.dark]){
      const x=luminance(customAccent);
      theme.accent=customAccent;
      theme['on-accent']=(x+.05)/.05>=1.05/(x+.05)?'#000000':'#ffffff';
      theme.link=readable(customAccent,theme.ink,theme.paper,4.5);
      theme.focus=readable(customAccent,theme.ink,theme.paper,3);
    }
  }
  const css=current.css.replace(/--wdes-(accent|on-accent|link|focus|gap): [^;]+;/g,(match,k,pos)=>{
    const mode=pos>current.css.indexOf('[data-wdes-theme')?'dark':'light';
    return '--wdes-'+k+': '+(k==='gap'?tokens.gap+'px':tokens[mode][k])+';';
  });
  return {system,css,markdown:current.markdown.replace(current.css,css)};
}
function show(){
  const s=configured().system,tokens=s.tokens,palette=tokens[dark?'dark':'light'];
  el('accent').value=s.recipe.accent;
  el('hex').textContent=s.recipe.accent.toUpperCase();
  el('space').options[0].textContent=t('Original','Başlangıç')+' · '+entry().system.tokens.gap+' px';
  const root=el('sample');
  root.dataset.dark=dark;root.dataset.direction=s.recipe.direction;
  for(const [k,v] of Object.entries(palette))root.style.setProperty('--'+k,v);
  for(const k of ['display','body','weight','gap','radius','target','duration']){
    const unit=['gap','radius','target'].includes(k)?'px':k==='duration'?'ms':'';
    root.style.setProperty('--'+k,tokens[k]+unit);
  }
  el('theme').setAttribute('aria-pressed',dark);
  el('swatches').replaceChildren();
  for(const k of ['paper','line','muted','ink','accent']){
    const chip=add(el('swatches'),'span');
    chip.title=k+' · '+palette[k];
    chip.setAttribute('role','img');chip.setAttribute('aria-label',chip.title);
    chip.style.background=palette[k];
  }
  el('ratio').textContent=t('Text ','Metin ')+ratio(palette.ink,palette.paper)+':1 · '+t('Button ','Düğme ')+ratio(palette.accent,palette['on-accent'])+':1';
  el('spec').replaceChildren();
  for(const row of [[t('Heading','Başlık'),tokens.display.split(',')[0].replaceAll("'","")],[t('Radius','Köşe'),tokens.radius+' px'],[t('Motion','Hareket'),tokens.duration+' ms']]){
    add(el('spec'),'span',row[0]);add(el('spec'),'strong',row[1]);
  }
  document.querySelectorAll('#directions button').forEach((btn,i)=>btn.setAttribute('aria-pressed',i===direction));
  const m=data.selection;
  el('match').textContent= index!==data.index||m.reason==='explicit'?t('Chosen manually','Elle seçildi'):
    m.reason==='fallback'?t('No clear match. Choose a product.','Eşleşme bulunamadı. Ürün türünü seçin.'):
    (m.ambiguous?t('Multiple matches · ','Birden çok eşleşme · '):t('Matched · ','Eşleşen · '))+m.matches[0].keywords.join(', ');
  example();guidance();
}
data.systems.forEach((views,i)=>add(el('product'),'option',views[0].system.notes.name).value=i);
el('product').value=index;
el('product').onchange=e=>{index=Number(e.target.value);choice=0;day=0;saved=false;show()};
options.forEach(([title,description,icon],i)=>{
  const btn=add(el('directions'),'button');
  btn.innerHTML='<svg viewBox="0 0 42 38" aria-hidden="true"><path d="'+icon+'"/></svg>';
  const text=add(btn,'span',title);add(text,'small',description);
  btn.onclick=()=>{direction=i;show()};
});
groups.forEach(([label],i)=>{
  add(document.querySelector('.tablist'),'button',label).onclick=()=>{tab=i;guidance()};
});
el('theme').onclick=()=>{dark=!dark;show()};
el('accent').oninput=e=>{customAccent=e.target.value;show()};
el('space').onchange=show;
el('reset').onclick=()=>{customAccent=null;el('space').value='default';show()};
for(const id of ['wide','narrow']){
  el(id).onclick=()=>{
    el('sample').classList.toggle('narrow',id==='narrow');
    for(const key of ['wide','narrow'])el(key).setAttribute('aria-pressed',key===id);
  };
}
new ResizeObserver(([box])=>{el('width').textContent=Math.round(box.contentRect.width)+' px'}).observe(el('sample'));
el('export').onclick=()=>{
  const {system,css,markdown}=configured();
  el('chosen').textContent=system.notes.name+' · '+options[direction][0];
  el('downloads').replaceChildren();
  for(const [file,content,description] of [
    ['tokens.css',css,t('CSS variables','CSS değişkenleri')],
    ['system.json',JSON.stringify(system,null,2),'WDES refine'],
    ['DESIGN.md',markdown,t('Design notes','Tasarım notları')]
  ]){
    const button=add(el('downloads'),'button',file);
    add(button,'small',description+' ↓');
    button.onclick=()=>{
      const url=URL.createObjectURL(new Blob([content],{type:'application/octet-stream'}));
      const a=document.createElement('a');a.href=url;a.download=file;a.click();
      setTimeout(()=>URL.revokeObjectURL(url),3000);
    };
  }
  el('files').showModal();
};
el('close').onclick=()=>el('files').close();
show();
