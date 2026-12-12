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
            if(!art||art.getBoundingClientRect().width<80||document.documentElement.scrollWidth>innerWidth||
                mock.scrollWidth>mock.clientWidth+1||cta.offsetHeight<44) failures.push([i,button.innerText]);
          }
        }
        return failures;
      });
      assert.deepEqual(problems,[]);
    }
    await page.locator('#product').selectOption({label:'Randevu ve rezervasyon'});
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
      const got=fs.readFileSync(await file.path(),'utf8');
      const expected=fs.readFileSync(path.join(dir,'..','expected',name),'utf8');
      if(name.endsWith('.json'))assert.deepEqual(JSON.parse(got),JSON.parse(expected));
      else assert.equal(got,expected);
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#files').isVisible(),false);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
