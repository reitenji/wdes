'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const dir=process.argv[2];

async function run(){
  const browser=await chromium.launch(process.env.WDES_BALLOT_SHELL==='1'
    ?{headless:true}:{executablePath:process.env.WDES_CHROMIUM});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:930},reducedMotion:'reduce'});
    const errors=[];
    page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.join(dir,'index.html')).href);
    const count=await page.locator('#product option').count();
    assert(count>=16);
    for(const width of [320,390,768,1280]){
      await page.setViewportSize({width,height:844});
      const problems=await page.evaluate(()=>{
        const failures=[];
        const select=document.querySelector('#product');
        for(let i=0;i<select.length;i++){
          select.selectedIndex=i;select.dispatchEvent(new Event('change'));
          for(const button of document.querySelectorAll('#directions button')){
            button.click();
            const mock=document.querySelector('#sample');
            const art=mock.querySelector('.picture svg');
            const cta=mock.querySelector('.commit');
            const tooSmall=Array.from(mock.querySelectorAll('button')).some(b=>b.offsetWidth<44||b.offsetHeight<44);
            if(tooSmall||!art||art.getBoundingClientRect().width<80||document.documentElement.scrollWidth>innerWidth||
                mock.scrollWidth>mock.clientWidth+1||!cta) failures.push([i,button.innerText]);
          }
        }
        return failures;
      });
      assert.deepEqual(problems,[]);
    }
    await page.setViewportSize({width:320,height:844});
    const enlarged=await page.addStyleTag({content:'html{font-size:200%}'});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await enlarged.evaluate(style=>style.remove());
    await page.setViewportSize({width:390,height:844});
    // The media query listener moves the settings after the preview on the next render.
    await page.locator('main > #settings').waitFor({state:'attached'});
    const product=page.locator('#product');
    await page.locator('#directions button').last().focus();
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(()=>document.activeElement.id),'theme');
    await page.locator('#directions button').first().click();
    await product.selectOption({label:'İzleme ve analiz paneli'});
    const dashboard=JSON.parse(fs.readFileSync(path.join(__dirname,'../../references/studio/products.json'),'utf8'))
      .find(p=>p.id==='dashboard').tr.research;
    for(const [i,key] of ['screen','style','flow'].entries()){
      await page.locator('.tablist button').nth(i).click();
      assert((await page.locator('#advice').innerText()).includes(dashboard[key]));
    }
    await page.getByRole('button',{name:'Hafta'}).press('Enter');
    const bars=page.locator('.picture svg rect');
    assert.equal(await bars.count(),7);
    assert.match(await page.locator('.fact').innerText(),/56 kWh/);
    const readings=page.locator('#example tbody td:last-child');
    assert.equal((await readings.allTextContents()).reduce((n,x)=>n+Number(x),0),56);
    await page.locator('#example th button').press('Enter');
    assert.equal(await readings.first().textContent(),'12');
    await page.getByRole('button',{name:'Gün',exact:true}).click();
    assert.equal(await readings.count(),4);
    assert.equal(await bars.count(),4);
    await product.selectOption({label:'Sipariş ve ödeme'});
    await page.locator('.commit').click();
    await page.locator('.choices button').last().press('Enter');
    assert.match(await page.locator('.fact').innerText(),/1.350 TL/);
    assert.equal(await page.locator('.commit').getAttribute('aria-pressed'),'false');
    await product.selectOption({label:'Restoran ve kafe menüsü'});
    await page.locator('.choices button').last().click();
    assert.match(await page.locator('.fact').innerText(),/süt/);
    await product.selectOption({label:'Geliştirici belgeleri'});
    await page.locator('.choices button').last().press('Enter');
    assert.match(await page.locator('#example code').innerText(),/204 No Content/);
    await product.selectOption({label:'Kurs ve ders ortamı'});
    await page.getByRole('button',{name:'Satürn'}).press('Enter');
    await page.locator('.commit').press('Enter');
    assert.match(await page.locator('.fact').innerText(),/Doğru/);
    await product.selectOption({label:'Etkinlik ve program'});
    await page.locator('#theme').click();
    if(process.env.WDES_AXE_JS){
      await page.addScriptTag({content:fs.readFileSync(process.env.WDES_AXE_JS,'utf8')});
      const contrast=await page.evaluate(async()=>(
        await axe.run(document.querySelector('#example'),{runOnly:['color-contrast']})
      ).violations.map(v=>v.nodes.map(n=>n.target)));
      assert.deepEqual(contrast,[]);
    }
    await page.locator('#theme').click();
    await page.setViewportSize({width:1280,height:844});
    await product.selectOption({label:'Randevu ve rezervasyon'});
    await page.locator('#directions button').first().click();
    await page.locator('#theme').click();
    await page.locator('#narrow').click();
    assert.equal(await page.locator('#sample').getAttribute('data-dark'),'true');
    assert((await page.locator('#sample').boundingBox()).width<=390);
    const commit=page.locator('.commit');
    await commit.press('Enter');
    assert.equal(await commit.getAttribute('aria-pressed'),'true');
    await page.getByRole('button',{name:'9 Haz',exact:true}).click();
    assert(await commit.isDisabled());
    assert.equal(await commit.getAttribute('aria-pressed'),'false');
    assert.doesNotMatch(await page.locator('.fact').innerText(),/10\.30/);
    await page.getByRole('button',{name:/İlk uygun gün/}).press('Enter');
    assert(await commit.isDisabled());
    await page.keyboard.press('Enter');
    assert(await commit.isEnabled());
    assert.match(await page.locator('.fact').innerText(),/10 Haz .*11\.00/);
    await page.locator('#accent').evaluate(input=>{
      input.value='#f0eafd';input.dispatchEvent(new Event('input'));
    });
    await page.locator('#space').selectOption('open');
    await page.locator('#export').click();
    for(const name of ['tokens.css','system.json','DESIGN.md']){
      const [file]=await Promise.all([page.waitForEvent('download'),
        page.locator('#downloads button').filter({hasText:name}).click({noWaitAfter:true})]);
      assert.equal(await file.failure(),null);
      assert.equal(file.suggestedFilename(),name);
      const got=await require('node:stream/consumers').text(await file.createReadStream());
      const expected=fs.readFileSync(path.join(dir,'..','expected',name),'utf8');
      if(name.endsWith('.json'))assert.deepEqual(JSON.parse(got),JSON.parse(expected));
      else assert.equal(got,expected);
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#files').isVisible(),false);
    assert.equal(await page.evaluate(()=>document.activeElement.id),'export');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
