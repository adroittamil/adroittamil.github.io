import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const browser = await chromium.launch();
const base = process.env.SITE_URL || 'http://127.0.0.1:8000/';
await mkdir('test-artifacts',{recursive:true});
try {
  for (const viewport of [{width:390,height:844},{width:1440,height:900}]) {
    const page = await browser.newPage({viewport, reducedMotion:'reduce'});
    const failures=[];
    page.on('pageerror',e=>failures.push(e.message));
    page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)failures.push(r.status()+' '+r.url())});
    await page.goto(base);
    await page.locator('.hero-portrait img').waitFor();
    assert(await page.locator('.hero-portrait img').evaluate(i=>i.complete&&i.naturalWidth>0),'Portrait must load');
    await page.locator('.travel img').scrollIntoViewIfNeeded();
    await page.locator('.travel img').evaluate(i=>i.decode());
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');
    const theme=await page.locator('html').getAttribute('data-theme');
    await page.locator('#theme').click();
    const next=await page.locator('html').getAttribute('data-theme');
    assert.notEqual(theme,next);
    await page.reload();
    assert.equal(await page.locator('html').getAttribute('data-theme'),next,'Theme persists');
    await page.locator('#notes summary').first().click();
    assert(await page.locator('#notes details').first().evaluate(d=>d.open),'Note expands');
    await page.locator('#notes summary').first().click();
    await page.locator('#projects .project-link').first().click();
    assert(page.url().endsWith('pavilionops.html'));
    await page.getByRole('link',{name:'All projects'}).click();
    assert(page.url().includes('index.html#projects'));
    for(const path of ['siprhythm.html','mobile-framework.html','agentic-ai.html','resume.html','privacy.html']){
      assert((await page.goto(new URL(path,base).href)).ok(),path+' responds');
      assert(await page.locator('h1').count()===1,path+' has one heading');
    }
    await page.goto(base);
    assert.equal(await page.locator('#github, #repo-grid, #refresh-repos').count(),0,'No public repository dashboard');
    assert.equal(await page.locator('#certifications .cert-card').count(),15,'All credentials shown');
    assert.equal(await page.locator('#certifications .cert-expired').count(),2,'Known expired credentials labeled');
    await page.locator('#cert-filter').selectOption('AI');
    assert.equal(await page.locator('#certifications .cert-card:visible').count(),2,'AI filter');
    await page.locator('#cert-filter').selectOption('all');
    assert.equal(await page.locator('#certifications .cert-card:visible').count(),15,'Reset filter');
    assert.equal(await page.locator('#notes .story-card').count(),2,'Two Medium stories');
    assert.equal(await page.locator('#notes a[href^="https://medium.com/@adroittamil/"]').count(),2,'Article links');
    await page.getByRole('link',{name:'Explore visual guide'}).click();
    assert(page.url().endsWith('wallet-security.html'));
    assert.equal(await page.locator('.guide-list article').count(),7);
    await page.getByRole('link',{name:'Knowledge hub'}).click();
    assert(page.url().includes('index.html#notes'));
    assert.deepEqual(failures,[]);
    await page.goto(base);
    await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:'test-artifacts/portfolio-'+viewport.width+'.png',fullPage:true,animations:'disabled'});
    await page.close();
    console.log('PASS viewport',viewport.width);
  }
} finally {await browser.close();}
