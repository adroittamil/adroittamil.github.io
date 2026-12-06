import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const profile = JSON.parse(await readFile(new URL('data/profile.json', root), 'utf8'));
const verificationFiles = new Set(['google8442042a9c7b67bb.html']);
const files = (await readdir(root)).filter(name => name.endsWith('.html') && !verificationFiles.has(name)).sort();
const sections = ['overview', 'projects', 'medium', 'learn-financial-security', 'certifications', 'expertise', 'resume', 'contact'];
const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8000/');
const artifacts = new URL('test-artifacts/', root);
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch();
let currentPage;
let checkName = 'startup';

async function panel(page, id, focused = false) {
  await page.waitForFunction(id => {
    const item = document.getElementById(id);
    const tab = document.querySelector(`#tabs a[data-tab="${id}"]`);
    return item && !item.hidden && item.getAttribute('role') === 'tabpanel' && tab?.getAttribute('aria-selected') === 'true';
  }, id);
  assert.equal(await page.locator('section[data-panel]:visible').count(), 1, `Only ${id} should be visible`);
  assert.equal(await page.locator('#tabs [tabindex="0"]').count(), 1, 'One tab in the keyboard tab order');
  const active = page.locator(`#tabs a[data-tab="${id}"]`);
  assert.equal(await active.getAttribute('aria-controls'), id, 'Tab controls its content panel');
  assert.equal(await page.locator('#' + id).getAttribute('aria-labelledby'), await active.getAttribute('id'), 'Panel has its tab label');
  if (focused) assert(await active.evaluate(el => el === document.activeElement), `Focus should be on the ${id} tab`);
}

async function select(page, id) {
  await page.locator(`#tabs a[data-tab="${id}"]`).click();
  await panel(page, id, true);
}

async function noOverflow(page, label) {
  const overflow = await page.evaluate(() => ({
    viewport: innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth
  }));
  assert(overflow.document <= overflow.viewport + 1 && overflow.body <= overflow.viewport + 1,
    `${label}: horizontal overflow ${JSON.stringify(overflow)}`);
}

async function imagesLoad(page) {
  for (const img of await page.locator('img').all()) {
    if (!(await img.isVisible())) continue;
    await img.scrollIntoViewIfNeeded();
    await img.evaluate(async image => {
      await image.decode();
      if (image.naturalWidth < 1) throw new Error('Image did not decode: ' + image.currentSrc);
    });
  }
}

async function theme(page, target) {
  await page.waitForFunction(value => document.documentElement.dataset.theme === value, target);
  const button = page.locator('#theme');
  await button.waitFor({ state: 'visible' });
  assert.equal(await button.getAttribute('aria-label'), `Switch to ${target === 'light' ? 'dark' : 'light'} theme`);
  assert.equal(await button.getAttribute('aria-pressed'), String(target === 'dark'), 'Theme control state matches the displayed palette');
}

async function accessibility(page, label) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  await writeFile(new URL(`axe-${label}.json`, artifacts), JSON.stringify(result, null, 2));
  const failures = result.violations.map(v => ({
    id: v.id, impact: v.impact, description: v.description, helpUrl: v.helpUrl,
    nodes: v.nodes.map(n => ({ target: n.target, summary: n.failureSummary }))
  }));
  assert.deepEqual(failures, [], `Accessibility violations in ${label}: ${JSON.stringify(failures, null, 2)}`);
  console.log(`PASS axe ${label}; ${result.incomplete.length} items need manual review`);
}

try {
  for (const width of [320, 390, 768, 1440]) {
    checkName = 'viewport-' + width;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = currentPage = await context.newPage();
    page.setDefaultTimeout(10000);
    const failures = [];
    page.on('pageerror', error => failures.push(error.stack || error.message));
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.origin === base.origin && response.status() >= 400 && !(url.pathname.endsWith('/404.html') && response.status() === 404)) {
        failures.push(response.status() + ' ' + response.url());
      }
    });
    await page.goto(base.href);
    await theme(page, 'light');
    await panel(page, 'overview');
    assert.equal(await page.locator('#tabs').getAttribute('role'), 'tablist');
    assert.equal(await page.locator('#tabs [role="tab"]').count(), sections.length);
    await imagesLoad(page);

    for (const id of sections) {
      await select(page, id);
      await noOverflow(page, `${width}px ${id}`);
    }

    await page.goto(new URL('#learn-financial-security', base).href);
    await panel(page, 'learn-financial-security');
    await page.getByRole('link', { name: 'Open the video guide' }).click();
    await page.waitForURL(new URL('learn-financial-security.html', base).href);
    assert.equal(await page.getByRole('heading', { level: 1 }).innerText(), 'Learn Financial Security');
    await page.goBack();
    await panel(page, 'learn-financial-security');

    // Keyboard focus, wraparound, Home/End, and native vertical scrolling.
    await select(page, 'overview');
    await page.keyboard.press('ArrowRight'); await panel(page, 'projects', true);
    await page.keyboard.press('ArrowLeft'); await panel(page, 'overview', true);
    await page.keyboard.press('ArrowLeft'); await panel(page, 'contact', true);
    await page.keyboard.press('Home'); await panel(page, 'overview', true);
    await page.keyboard.press('End'); await panel(page, 'contact', true);
    await page.keyboard.press('Home'); await panel(page, 'overview', true);
    await page.evaluate(() => {
      window.__verticalKeys = [];
      document.addEventListener('keydown', event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') window.__verticalKeys.push({ key: event.key, prevented: event.defaultPrevented });
      });
    });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await panel(page, 'overview', true);
    assert.deepEqual(await page.evaluate(() => window.__verticalKeys), [
      { key: 'ArrowDown', prevented: false }, { key: 'ArrowUp', prevented: false }
    ], 'Horizontal tab navigation must preserve vertical scrolling');

    // Verify same-document history and legacy deep links without timing races.
    await select(page, 'projects');
    await select(page, 'medium');
    await page.goBack(); await panel(page, 'projects');
    await page.goForward(); await panel(page, 'medium');
    for (const [hash, id] of Object.entries({ notes: 'medium', 'wallet-resources': 'medium', credentials: 'certifications', about: 'overview', home: 'overview' })) {
      await page.goto(new URL('#' + hash, base).href);
      await panel(page, id);
    }
    await page.goto(new URL('#certifications', base).href);
    await panel(page, 'certifications');
    assert.equal(await page.locator('#certifications .cert-card:visible').count(), profile.certifications.length);
    assert.equal(await page.locator('#certifications .cert-expired').count(), profile.certifications.filter(c => c.expired).length);
    const aiCount = profile.certifications.filter(c => c.category === 'AI').length;
    await page.locator('#filters [data-filter="AI"]').click();
    assert.equal(await page.locator('#certifications .cert-card:visible').count(), aiCount);
    assert.equal(await page.locator('#filters [data-filter="AI"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#filters [data-filter="All"]').click();
    assert.equal(await page.locator('#certifications .cert-card:visible').count(), profile.certifications.length);

    await page.locator('#theme').click(); await theme(page, 'dark');
    await page.reload(); await theme(page, 'dark');
    await page.goto(new URL('writing.html', base).href); await theme(page, 'dark');
    await page.locator('#theme').click(); await theme(page, 'light');
    for (const file of files) {
      checkName = `${width}px-${file}`;
      const response = await page.goto(new URL(file === 'index.html' ? '' : file, base).href);
      assert(response?.ok() || (file === '404.html' && response?.status() === 404), `Page response: ${file}`);
      await theme(page, 'light');
      await imagesLoad(page);
      await noOverflow(page, `${width}px ${file}`);
      assert.equal(await page.locator('main h1, .hero h1').count(), 1, `${file} needs a clear page heading`);
    }

    // Inspect important reading journeys in both palettes at a narrow and wide width.
    if (width === 390 || width === 1440) {
      for (const palette of ['light', 'dark']) {
        await page.goto(base.href);
        if ((await page.locator('html').getAttribute('data-theme')) !== palette) await page.locator('#theme').click();
        await theme(page, palette);
        for (const id of ['overview', 'medium', 'certifications']) {
          checkName = `axe-${width}-${palette}-${id}`;
          await select(page, id);
          await accessibility(page, `${width}-${palette}-${id}`);
        }
        await page.goto(new URL('writing.html', base).href);
        await theme(page, palette);
        await accessibility(page, `${width}-${palette}-writing`);
      }
    }

    await page.goto(base.href);
    if ((await page.locator('html').getAttribute('data-theme')) !== 'light') await page.locator('#theme').click();
    await theme(page, 'light'); await panel(page, 'overview');
    assert.equal(await page.locator('#repo-grid,#refresh-repos').count(), 0);
    assert.deepEqual(failures, [], 'JavaScript and same-origin resource failures');
    await page.screenshot({ path: new URL(`frost-royal-${width}.png`, artifacts).pathname, fullPage: true, animations: 'disabled' });
    await context.close(); currentPage = null;
    console.log(`PASS viewport ${width}px: navigation, keyboard, history, themes, credentials and all page layouts`);
  }

  // Progressive enhancement: all content and links must work without scripts.
  checkName = 'without-javascript';
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = currentPage = await context.newPage();
  await page.goto(base.href);
  assert.equal(await page.locator('section[data-panel]:visible').count(), sections.length);
  assert.equal(await page.locator('#tabs [role="tab"]').count(), 0);
  assert.equal(await page.locator('#theme:visible').count(), 0);
  assert.equal(await page.locator('#filters:visible').count(), 0);
  for (const id of sections) {
    const link = page.locator(`#tabs a[data-tab="${id}"]`);
    assert.equal(await link.evaluate(el => el.tabIndex), 0, `${id} link must be keyboard accessible without scripting`);
    await link.focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(url => url.hash === '#' + id);
    assert(await page.locator('#' + id).isVisible());
  }
  await noOverflow(page, '390px without JavaScript');
  await context.close(); currentPage = null;
  console.log('PASS without JavaScript: all sections, focusable section links and no dead controls');
} catch (error) {
  console.error(`FAIL ${checkName}\n${error.stack || error}`);
  if (currentPage && !currentPage.isClosed()) {
    await currentPage.screenshot({ path: new URL('failure.png', artifacts).pathname, fullPage: true }).catch(screenshotError => console.error('Could not save failure screenshot:', screenshotError.message));
  }
  throw error;
} finally {
  await browser.close();
}
