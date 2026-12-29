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
  [t('Layout','Yerleşim'),['task','layout'],'screen'],
  [t('Character','Karakter'),['signature','type'],'style'],
  [t('Checks','Kontrol'),['avoid','test'],'flow']
];
const headings = tr ? {task:'Görev',layout:'Düzen',signature:'İmza',type:'Tipografi',avoid:'Risk',test:'Deneme'} :
  {task:'Task',layout:'Structure',signature:'Signature',type:'Typography',avoid:'Risk',test:'Try it'};

// Fictitious examples demonstrate content, interaction and reading order locally.
// The mast supplies context that isn't already in the product selector.
const examples = {
  booking:['Kıyı Evleri',t('2 guests','2 kişi'),t('Lake house','Göl evi'),
    t('Choose your boat to the private pier.','Özel iskeleye giden teknenin saatini seçin.')],
  commerce:['Terra',t('Stoneware  /  04','Seramik  /  04'),t('Dune vase','Kum vazo'),
    t('Hand-thrown, satin glaze. Ships in 3 days.','El yapımı, saten sırlı. 3 günde kargoda.'),
    t('Add to bag','Sepete ekle'),t('Added · Undo','Eklendi · Geri al')],
  menu:['Pasta Vera',t('Lunch  /  12–15','Öğle  /  12–15'),t('Fresh pasta','Taze makarna'),
    t('Choose a dish to see allergens.','Alerjenler için bir yemek seçin.'),
    t('Save dish','Yemeği kaydet'),t('Saved · Undo','Kaydedildi · Geri al')],
  dashboard:['Volt',t('Home  /  Meter 01','Ev  /  Sayaç 01'),t('Energy use','Enerji tüketimi'),'',
    t('Pin report','Raporu sabitle'),t('Unpin report','Sabitlemeyi kaldır')],
  editorial:[t('Field Notes','Saha Notları'),t('Issue 09  /  Summer','Sayı 09  /  Yaz'),t('The quiet shore','Sessiz kıyı'),
    t('A walk through the old fishing villages where the sea meets the forest.','Ormanla denizin buluştuğu eski balıkçı köylerinde bir yürüyüş.'),
    t('Read later','Sonra oku'),t('Remove bookmark','Listeden çıkar')],
  portfolio:['Mina Ada',t('Graphic design','Grafik tasarım'),t('Negative space','Negatif alan'),
    t('I used the gallery arch to tie the signage and printed guides together.','Tabelalarda ve basılı rehberlerde galerinin kemer formunu kullandım.'),
    t('Save project','Projeyi kaydet'),t('Remove project','Kayıttan çıkar')],
  learning:[t('Orbit','Yörünge'),t('Lesson 4 of 8','Ders 4 / 8'),t('Planetary rings','Gezegen halkaları'),
    t('Which planet has the most prominent rings?','En belirgin halkalara sahip gezegen hangisi?'),
    t('Check answer','Yanıtı kontrol et'),t('Try again','Yeniden dene')],
  saas:['Orsa',t('Team  /  5 seats','Ekip  /  5 kişi'),t('A shared calendar','Ortak takvim'),
    t('Book client meetings when the whole team is free.','Müşteri görüşmelerini ekibin ortak boş saatlerine planlayın.'),
    t('Select plan','Planı seç'),t('Change plan','Planı değiştir')],
  'public-service':[t('City Library','Kent Kütüphanesi'),t('Membership','Üyelik'),t('Reader card','Okur kartı'),
    t('Residents can apply at any branch.','Şehir sakinleri tüm şubelerde başvurabilir.'),
    t('Save checklist','Listeyi kaydet'),t('Remove checklist','Kaydı kaldır')],
  event:[t('Echo','Yankı'),t('12 August  /  Pier','12 Ağustos  /  İskele'),t('Open air','Açık hava'),
    t('Waterfront stage · Doors at 18.00','Sahil sahnesi · Kapı açılışı 18.00'),
    t('Add to schedule','Programıma ekle'),t('Remove from schedule','Programımdan çıkar')],
  support:['Meridyen',t('Orders  /  Help','Siparişler  /  Yardım'),t('A delayed parcel','Geciken kargo'),'',
    t('This helped','Yararlı buldum'),t('Undo feedback','Oyu geri al')],
  checkout:['Forma',t('Step 2 of 3','Adım 2 / 3'),t('Delivery day','Teslim günü'),'',
    t('Confirm delivery','Teslimatı onayla'),t('Change delivery','Teslimatı değiştir')],
  docs:['Signal API',t('v3  /  Events','v3  /  Olaylar'),t('Delivery webhook','Teslimat bildirimi'),
    t('On delivery, return 204 with an empty body to acknowledge the event.','Teslimat olayını aldığınızı bildirmek için gövdesi boş bir 204 yanıtı döndürün.'),
    t('Save reference','Belgeyi kaydet'),t('Remove reference','Kaydı kaldır')],
  studio:['Folio',t('Studio  /  25','Stüdyo  /  25'),t('Museum of form','Biçim Müzesi'),
    t('A sun motif travels from the museum sign to its printed programmes.','Müzenin tabelasındaki güneş motifini sergi broşürlerine taşıdık.'),
    t('Save case study','Çalışmayı kaydet'),t('Remove case study','Kaydı kaldır')],
  directory:[t('Near','Yakınımda'),t('Riverside  /  2 results','Nehir  /  2 sonuç'),t('Workspaces','Çalışma alanları'),
    t('On foot from the station','İstasyondan yürüyerek'),
    t('Save location','Konumu kaydet'),t('Remove location','Kaydı kaldır')],
  general:['Rota',t('3 stops  /  45 min','3 durak  /  45 dk'),t('A weekend walk','Hafta sonu rotası'),
    t('Walk from the old station to the waterfront.','Eski gardan sahile uzanan kısa bir yürüyüş.'),
    t('Save route','Rotayı kaydet'),t('Remove route','Kaydı kaldır')]
};
const money = amount => tr ? amount.toLocaleString('tr-TR')+' TL' : '£'+amount;
const subtotal=tr?1260:42;
const choices = {
  dashboard:[[t('Day','Gün')],[t('Week','Hafta')],[t('Month','Ay')]],
  commerce:[['18 cm',money(tr?1080:36)],['26 cm',money(tr?1620:54)]],
  checkout:[[t('Friday','Cuma'),0],[t('Tuesday','Salı'),tr?90:3]],
  saas:[[t('Monthly','Aylık'),money(tr?600:20)+t(' / month',' / ay')],[t('Yearly','Yıllık'),money(tr?5760:192)+t(' / year',' / yıl')]],
  menu:[[t('Lemon tagliatelle','Limonlu tagliatelle'),money(tr?420:14),t('Wheat, egg, milk','Buğday, yumurta, süt')],
    [t('Basil pesto','Fesleğenli pesto'),money(tr?390:13),t('Wheat, pine nuts, milk','Buğday, çam fıstığı, süt')]],
  event:[['Sera','19.00'],['Atlas','21.00'],[t('North','Kuzey'),'23.00']],
  docs:[[t('Request','İstek')],[t('Response','Yanıt')]],
  learning:[['Mars'],[t('Saturn','Satürn')],[t('Earth','Dünya')]],
  directory:[[t('River studio','Nehir atölyesi'),'850 m',t('Step-free · Open until 18.00','Basamaksız giriş · 18.00’e kadar açık')],
    [t('Mill office','Değirmen ofis'),'1 km',t('Bike racks · Open until 21.00','Bisiklet parkı · 21.00’e kadar açık')]]
};
const facts = {
  editorial:t('Ada Yalın  /  7 min read','Ada Yalın  /  7 dk okuma'),
  portfolio:t('01  /  Visual identity  /  2025','01  /  Görsel kimlik  /  2025'),
  'public-service':t('Mon–Fri · 09.00–17.00','Hafta içi · 09.00–17.00'),
  studio:t('Art direction  +  Print','Sanat yönetimi  +  Baskı')
};
let choice=0, saved=false, day=0, sorted=false;
function group(parent,text){
  const box=add(parent,'div');
  box.className='choices';
  box.setAttribute('role','group');
  box.setAttribute('aria-label',text);
  return box;
}
function booking(details){
  const dates=[t('8 Jun','8 Haz'),t('9 Jun','9 Haz'),t('10 Jun','10 Haz')];
  const times=[['10.30','13.00','16.30'],[],['11.00','15.00']];
  const days=group(details,t('Arrival date','Giriş günü'));
  const slots=group(details,t('Boat departure','Tekne saati'));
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
// Chart, summary and rows use one series. Sorting never changes chronological order.
const periods=[
  [t('30 June','30 Haziran'),['00–06','06–12','12–18','18–24'],[1,2,3,2]],
  [t('24–30 June','24–30 Haziran'),['24','25','26','27','28','29','30'],[6,8,5,12,7,10,8]],
  [t('June','Haziran'),['01–07','08–14','15–21','22–28','29–30'],[53,54,62,54,18]]
];
function energy(art,details){
  const total=add(art,'p');
  total.className='fact';
  total.setAttribute('aria-live','polite');
  const plot=add(art,'div');
  const axis=add(art,'div');
  axis.className='axis';
  const table=add(details,'table');
  const head=table.createTHead().insertRow();
  const range=add(head,'th');
  const consumption=add(head,'th');
  const sort=add(consumption,'button');
  const body=table.createTBody();
  function renderRows(){
    const [,labels,values]=periods[choice];
    const rows=labels.map((name,i)=>[name,values[i]]);
    if(sorted)rows.sort((a,b)=>b[1]-a[1]);
    sort.textContent=sorted?'kWh ↓':'kWh ↕';
    sort.setAttribute('aria-label',sorted?t('Restore time order','Zamana göre sırala'):t('Sort by usage','Tüketime göre sırala'));
    consumption.setAttribute('aria-sort',sorted?'descending':'none');
    body.replaceChildren();
    for(const [name,value] of rows){
      const row=body.insertRow();
      add(row,'th',name).scope='row';
      add(row,'td',value);
    }
  }
  sort.onclick=()=>{sorted=!sorted;renderRows()};
  return ()=>{
    const [date,labels,values]=periods[choice];
    total.textContent=values.reduce((sum,v)=>sum+v,0)+' kWh';
    add(total,'span',date);
    range.textContent=choice?t('June · Day','Haziran · Gün'):t('Hour','Saat');
    const max=Math.max(...values);
    const bars=values.map((v,i)=>{
      const h=v/max*100;
      return '<rect x="'+(i*40+7)+'" y="'+(100-h)+'" width="26" height="'+h+'" rx="2" fill="var(--link)" opacity="'+(v===max?1:.65)+'"/>';
    });
    const width=values.length*40;
    const lines=[25,50,75,100].map(y=>'<path d="M0 '+(100-y)+'h'+width+'" stroke="var(--line)" opacity=".35" vector-effect="non-scaling-stroke"/>');
    plot.innerHTML='<svg aria-hidden="true" viewBox="0 0 '+width+' 100" preserveAspectRatio="none">'+lines.join('')+bars.join('')+'</svg>';
    axis.replaceChildren();
    for(const name of labels)add(axis,'span',name);
    renderRows();
  };
}
function breakdown(parent,rows){
  const list=add(parent,'dl');
  for(const [label,value] of rows){
    add(list,'dt',label);
    add(list,'dd',value);
  }
}
function example(){
  const id=entry().system.recipe.profile, root=el('example');
  const [name,context,title,description,verb,undo]=examples[id]||examples.general;
  root.replaceChildren();
  root.dataset.profile=id;
  const mast=add(root,'div');mast.className='mast';
  add(mast,'strong',name);
  add(mast,'span',context);
  const scene=add(root,'div');scene.className='scene';
  const art=add(scene,'div');art.className='picture';
  if(id!=='dashboard')art.innerHTML=studioArt(id);
  const details=add(scene,'div');details.className='copy';
  const heading=add(details,'h3',title);
  if(description)add(details,'p',description);
  if(id==='event'&&entry().system.recipe.direction==='signature'){
    art.append(mast.firstChild,mast.lastChild);
    mast.remove();
  }
  if(id==='booking')return booking(details);
  if(id==='public-service')breakdown(details,[
    [t('Document','Belge'),t('Photo ID','Fotoğraflı kimlik')],
    [t('Fee','Ücret'),t('Free','Ücretsiz')],[t('Processing','İşlem süresi'),t('Same day','Aynı gün')]]);
  if(id==='checkout')breakdown(details,[[t('2 × linen cover','2 × keten kılıf'),money(subtotal)]]);
  if(id==='support'||id==='general'){
    const steps=add(details,'ol');
    const labels=id==='support'?
      [t('Open your order to see the tracking link.','Takip bağlantısı için siparişinizi açın.'),
       t('Check when the parcel last moved.','Son kargo hareketinin tarihine bakın.'),
       t('No update for 48 hours? Request a trace.','48 saattir hareket yoksa inceleme isteyin.')]:
      [t('Old station','Eski gar'),t('Market','Çarşı'),t('Pier','İskele')];
    for(const text of labels)add(steps,'li',text);
  }
  const items=choices[id];
  const dashboard=id==='dashboard';
  const buttons=items&&group(dashboard?mast:details,title);
  const report=dashboard&&energy(art,details);
  if(dashboard)art.prepend(heading);
  const code=id==='docs'&&add(add(art,'pre'),'code');
  const fact=(!dashboard&&!code&&(items||facts[id]))?add(details,'p',facts[id]):null;
  if(fact){
    fact.className='fact';
    fact.setAttribute('aria-live','polite');
  }
  if(code)code.setAttribute('aria-live','polite');
  const action=add(details,'button');action.className='commit';
  const refresh=()=>{
    if(items){
      Array.from(buttons.children).forEach((btn,k)=>btn.setAttribute('aria-pressed',k===choice));
      const [item,value,info]=items[choice];
      if(dashboard)report();
      else if(code){
        code.textContent=choice?'HTTP/1.1 204 No Content':'POST /events HTTP/1.1\nContent-Type: application/json\n\n{\n  "event": "delivered",\n  "id": "PK-482"\n}';
      }else if(id==='checkout')fact.textContent=t('Total ','Toplam ')+money(subtotal+value);
      else if(id==='learning')fact.textContent=saved?(choice===1?t('Correct! Saturn has icy rings.','Doğru! Satürn’ün halkaları buz içerir.'):
        t('Try Saturn, the planet with icy rings.','Buz halkalı Satürn’ü deneyin.')):t('Selected · ','Seçiminiz · ')+item;
      else if(id==='event')fact.textContent=item+' · '+value;
      else fact.textContent=info||value;
      if(id==='directory')art.querySelector('.pin').setAttribute('transform',choice?'translate(75 46)':'translate(0 24)');
      if(id==='commerce')art.querySelector('.vase').setAttribute('transform',choice?'scale(1)':'translate(60 77) scale(.75)');
    }
    action.setAttribute('aria-pressed',saved);
    action.textContent=saved?undo:verb;
  };
  items?.forEach(([item,value],i)=>{
    const button=add(buttons,'button',item);
    if(id==='checkout')add(button,'span',value?'+'+money(value):t('Free','Ücretsiz'));
    if(['event','directory','menu'].includes(id))add(button,'span',value);
    button.onclick=()=>{if(choice!==i){choice=i;saved=false;refresh()}};
  });
  action.onclick=()=>{saved=!saved;refresh()};
  refresh();
}
function guidance(){
  const s=entry().system;
  el('advice').replaceChildren();
  Array.from(document.querySelector('.tablist').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
  const [,keys,topic]=groups[tab];
  add(el('advice'),'p',data.research[index][topic]);
  for(const key of keys){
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
el('product').onchange=e=>{index=Number(e.target.value);choice=0;day=0;saved=false;sorted=false;show()};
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
// Keep keyboard navigation in the same order as the stacked mobile layout.
const compact=matchMedia('(max-width:725px)');
function placeSettings(){
  const focused=document.activeElement;
  if(compact.matches)el('workspace').after(el('match'),el('settings'));
  else{
    el('product').after(el('match'));
    el('directions').after(el('settings'));
  }
  if(el('settings').contains(focused))focused.focus({preventScroll:true});
}
compact.addEventListener('change',placeSettings);
placeSettings();
show();
