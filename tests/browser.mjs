import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const browser=await chromium.launch();
const base=process.env.SITE_URL||'http://127.0.0.1:8000/';
await mkdir('test-artifacts',{recursive:true});
try{
 for(const width of [320,390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
  const failures=[];page.on('pageerror',e=>failures.push(e.message));page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)failures.push(r.status()+' '+r.url())});
  await page.goto(base);
  assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
  assert.equal(await page.locator('[role=tabpanel]:visible').count(),1);
  await page.locator('.portrait').evaluate(i=>i.decode());await page.locator('.bay').evaluate(i=>i.decode());
  for(const id of ['projects','medium','certifications','expertise','resume','contact','overview']){
   await page.locator('#tab-'+id).click();
   assert.equal(await page.locator('[role=tabpanel]:visible').count(),1);
   assert(await page.locator('#'+id).isVisible(),id);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No overflow '+width+' '+id);
  }
  await page.locator('#tab-overview').focus();await page.keyboard.press('ArrowRight');assert(await page.locator('#projects').isVisible());
  await page.goto(new URL('#notes',base).href);assert(await page.locator('#medium').isVisible());
  assert((await page.locator('.story-card').count())>=2);
  await page.getByRole('link',{name:'Explore visual guide'}).first().click();assert(page.url().endsWith('wallet-security.html'));
  await page.goto(new URL('#certifications',base).href);assert.equal(await page.locator('.cert:visible').count(),15);assert.equal(await page.locator('.cert-expired').count(),2);
  await page.locator('[data-filter=AI]').click();assert.equal(await page.locator('.cert:visible').count(),2);
  await page.locator('[data-filter=All]').click();assert.equal(await page.locator('.cert:visible').count(),15);
  await page.locator('#theme').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.locator('#theme').click();
  for(const path of ['pavilionops.html','siprhythm.html','mobile-framework.html','agentic-ai.html','resume.html','privacy.html','wallet-security.html'])assert((await page.goto(new URL(path,base).href)).ok(),path);
  await page.goto(new URL('#overview',base).href);
  assert.equal(await page.locator('#repo-grid,#refresh-repos').count(),0);
  assert.deepEqual(failures,[]);
  await page.screenshot({path:'test-artifacts/frost-royal-'+width+'.png',fullPage:true,animations:'disabled'});
  await page.close();console.log('PASS viewport',width);
 }
 const nojs=await browser.newPage({javaScriptEnabled:false});await nojs.goto(base);assert.equal(await nojs.locator('[role=tabpanel]:visible').count(),7);await nojs.close();
}finally{await browser.close();}
