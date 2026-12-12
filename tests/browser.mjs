import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const profile = JSON.parse(await readFile(new URL('data/profile.json', root), 'utf8'));
const verificationFiles = new Set(['google8442042a9c7b67bb.html']);
const files = (await readdir(root)).filter(name => name.endsWith('.html') && !verificationFiles.has(name)).sort();
const chapters = ['overview.html', 'projects.html', 'writing.html', 'learn-financial-security.html', 'credentials.html', 'expertise.html', 'resume.html', 'contact.html'];
const base = new URL(process.env.SITE_URL || 'http://127.0.0.1:8000/');
const artifacts = new URL('test-artifacts/', root);
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
let currentPage;
let checkName = 'startup';

function primaryLink(page, file) {
  return page.locator(`.site-nav a[href="/${file}"]`);
}

async function atChapter(page, file) {
  await page.waitForURL(url => url.origin === base.origin && url.pathname === new URL(file, base).pathname);
  assert.equal(await page.locator('main h1').count(), 1, `${file} must open as its own document`);
  assert.equal(await page.locator('section[data-panel]').count(), 0);
  assert.equal(await primaryLink(page, file).getAttribute('aria-current'), 'page', `${file} should be highlighted`);
}

async function openFromMenu(page, file) {
  await page.goto(base.href);
  const toggle = page.locator('#menu-toggle');
  if (await toggle.isVisible()) await toggle.click();
  const link = primaryLink(page, file);
  assert.equal(await link.count(), 1, `Primary menu needs one entry for ${file}`);
  await link.click();
  await atChapter(page, file);
}

async function checkMenu(page, width) {
  const nav = page.locator('.site-nav');
  const toggle = page.locator('#menu-toggle');
  const isCompact = width < 1120;
  assert.equal(await toggle.isVisible(), isCompact, `${width}px: unexpected mobile menu control visibility`);
  if (isCompact) {
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert.equal(await nav.isVisible(), false);
    await toggle.focus();
    await page.keyboard.press('Enter');
    assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
  }
  await nav.waitFor({ state: 'visible' });
  assert.deepEqual(await nav.locator('a:visible').evaluateAll(links => links.map(a => a.textContent.trim())),
    ['Overview', 'Projects', 'Medium', 'Learn Financial Security', 'Credentials', 'Expertise', 'Résumé', 'Contact']);
  await noOverflow(page, `${width}px primary navigation`);
  if (isCompact) {
    await primaryLink(page, 'contact.html').focus();
    await page.keyboard.press('Escape');
    await nav.waitFor({ state: 'hidden' });
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
    assert(await toggle.evaluate(button => button === document.activeElement), 'Escape should return focus to the menu button');
  }
}

async function checkHome(page) {
  assert.equal((await page.locator('.hero h1').textContent()).trim().replace(/\s+/g, ' '), profile.name);
  const art = page.locator('.hero-art');
  assert(await art.isVisible(), 'Hero artwork should have a visible area');
  const actions = page.locator('.hero-actions');
  const work = actions.getByRole('link', { name: 'Explore My Work', exact: true });
  const linkedin = actions.getByRole('link', { name: /LinkedIn/ });
  assert(await work.isVisible() && await linkedin.isVisible(), 'Both hero actions must be visible');
  assert.equal(await work.getAttribute('href'), '/projects.html');
  assert.equal(await linkedin.getAttribute('href'), profile.linkedin);
  await work.focus();
  await page.keyboard.press('Enter');
  await atChapter(page, 'projects.html');

  const cards = page.locator('.feature-links a.feature-link');
  for (const [index, file] of ['projects.html', 'writing.html', 'learn-financial-security.html'].entries()) {
    await page.goto(base.href);
    assert.equal(await cards.count(), 3);
    await cards.nth(index).click();
    await atChapter(page, file);
    assert.equal(await page.evaluate(() => scrollY), 0, `${file} should open at the top`);
  }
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

async function alignedBreadcrumb(page) {
  const positions = await page.getByRole('navigation', { name: 'Breadcrumb' }).evaluate(nav => {
    const walker = document.createTreeWalker(nav, NodeFilter.SHOW_TEXT);
    const result = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const firstLine = range.getClientRects()[0];
      result.push({ label: node.textContent.trim(), baseline: firstLine.bottom });
    }
    return result;
  });
  assert.deepEqual(positions.map(item => item.label), ['Home', '/', 'Expertise']);
  const baselines = positions.map(item => item.baseline);
  assert(Math.max(...baselines) - Math.min(...baselines) <= 1, `Breadcrumb baseline drift: ${JSON.stringify(positions)}`);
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
    await context.addInitScript(() => {
      addEventListener('pagereveal', event => { window.nativeTransitionRequested = !!event.viewTransition; }, { once: true });
    });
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
    await checkMenu(page, width);
    await checkHome(page);
    for (const file of chapters) {
      await openFromMenu(page, file);
      await page.waitForFunction(() => typeof window.nativeTransitionRequested === 'boolean');
      assert.equal(await page.evaluate(() => window.nativeTransitionRequested), false, 'Reduced motion must use immediate navigation');
      await noOverflow(page, `${width}px ${file}`);
      if (file === 'expertise.html') await alignedBreadcrumb(page);
    }

    // Previous/next links are keyboard accessible and create native browser history.
    await openFromMenu(page, 'overview.html');
    const next = page.locator('nav.book-pager a[data-turn="next"]');
    await next.focus();
    await page.keyboard.press('Enter');
    await atChapter(page, 'projects.html');
    await page.goBack();
    await atChapter(page, 'overview.html');
    await page.goForward();
    await atChapter(page, 'projects.html');
    await page.locator('nav.book-pager a[data-turn="prev"]').click();
    await atChapter(page, 'overview.html');

    // Old section URLs still take visitors to the corresponding new chapter.
    const aliases = {
      overview: 'overview.html', about: 'overview.html', home: 'overview.html', projects: 'projects.html',
      writing: 'writing.html', medium: 'writing.html', notes: 'writing.html', 'wallet-resources': 'writing.html',
      certifications: 'credentials.html', credentials: 'credentials.html', expertise: 'expertise.html',
      'learn-financial-security': 'learn-financial-security.html', resume: 'resume.html', contact: 'contact.html'
    };
    for (const [hash, file] of Object.entries(aliases)) {
      await page.goto(new URL('#' + hash, base).href);
      await atChapter(page, file);
      if (hash === 'wallet-resources') {
        assert.equal(new URL(page.url()).hash, '#wallet-resources');
        assert.equal(await page.locator('#wallet-resources').count(), 1);
      }
    }
    await page.goto(new URL('credentials.html', base).href);
    assert.equal(await page.locator('.cert-card:visible').count(), profile.certifications.length);
    assert.equal(await page.locator('.cert-expired').count(), profile.certifications.filter(c => c.expired).length);
    const aiCount = profile.certifications.filter(c => c.category === 'AI').length;
    await page.locator('#filters [data-filter="AI"]').click();
    assert.equal(await page.locator('.cert-card:visible').count(), aiCount);
    assert.equal(await page.locator('#filters [data-filter="AI"]').getAttribute('aria-pressed'), 'true');
    await page.locator('#filters [data-filter="All"]').click();
    assert.equal(await page.locator('.cert-card:visible').count(), profile.certifications.length);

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
      if (file === 'overview.html' || file === 'resume.html') {
        const path = profile.photos[file === 'overview.html' ? 'travel' : 'portrait'].replace(/^\//, '');
        const fullPhoto = await page.locator(`main img[src="/${path}"]`).evaluate(image => {
          const renderedHeight = image.clientWidth * image.naturalHeight / image.naturalWidth;
          return image.clientWidth > 0 && image.clientHeight > 0 &&
            (getComputedStyle(image).objectFit === 'contain' || Math.abs(renderedHeight - image.clientHeight) < 2);
        });
        assert(fullPhoto, `${width}px: ${file} should display the complete original photo`);
      }
      await noOverflow(page, `${width}px ${file}`);
      assert.equal(await page.locator('main h1').count(), 1, `${file} needs a clear page heading`);
    }

    // Inspect important reading journeys in both palettes at a narrow and wide width.
    if (width === 390 || width === 1440) {
      for (const palette of ['light', 'dark']) {
        await page.goto(base.href);
        if ((await page.locator('html').getAttribute('data-theme')) !== palette) await page.locator('#theme').click();
        await theme(page, palette);
        for (const file of ['index.html', 'overview.html', 'writing.html', 'credentials.html']) {
          checkName = `axe-${width}-${palette}-${file}`;
          await page.goto(new URL(file, base).href);
          await theme(page, palette);
          await accessibility(page, `${width}-${palette}-${file}`);
          if (width === 390 && file === 'index.html') {
            await page.locator('#menu-toggle').click();
            await accessibility(page, `${width}-${palette}-open-menu`);
          }
        }
      }
    }

    await page.goto(base.href);
    if ((await page.locator('html').getAttribute('data-theme')) !== 'light') await page.locator('#theme').click();
    await theme(page, 'light');
    assert.equal(await page.locator('#repo-grid,#refresh-repos').count(), 0);
    assert.deepEqual(failures, [], 'JavaScript and same-origin resource failures');
    await page.screenshot({ path: new URL(`frost-royal-${width}.png`, artifacts).pathname, fullPage: true, animations: 'disabled' });
    await context.close(); currentPage = null;
    console.log(`PASS viewport ${width}px: navigation, keyboard, history, themes, credentials and all page layouts`);
  }

  // Confirm the exact breakpoint and exercise regular navigation from the bottom of a long page.
  checkName = 'responsive-navigation';
  const desktop = await browser.newContext({ viewport: { width: 1119, height: 900 }, reducedMotion: 'no-preference' });
  const widePage = currentPage = await desktop.newPage();
  await widePage.goto(base.href);
  await checkMenu(widePage, 1119);
  await widePage.setViewportSize({ width: 1120, height: 900 });
  await checkMenu(widePage, 1120);
  await primaryLink(widePage, 'learn-financial-security.html').click();
  await atChapter(widePage, 'learn-financial-security.html');
  const previous = widePage.locator('.book-pager a[data-turn="prev"]');
  await previous.scrollIntoViewIfNeeded();
  assert(await widePage.evaluate(() => scrollY > 900), 'Begin well down the lesson page');
  await previous.focus();
  await widePage.keyboard.press('Enter');
  await atChapter(widePage, 'writing.html');
  assert.equal(await widePage.evaluate(() => scrollY), 0, 'A new page must open at the top');
  await desktop.close(); currentPage = null;

  checkName = 'touch-menu';
  const touch = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const touchPage = currentPage = await touch.newPage();
  await touchPage.goto(new URL('projects.html', base).href);
  await touchPage.locator('#menu-toggle').tap();
  await primaryLink(touchPage, 'writing.html').tap();
  await atChapter(touchPage, 'writing.html');
  await touchPage.goBack();
  await atChapter(touchPage, 'projects.html');
  await touchPage.goForward();
  await atChapter(touchPage, 'writing.html');
  await touch.close(); currentPage = null;
  console.log('PASS responsive navigation, long-page arrival, touch menu and browser history');

  // Progressive enhancement: all content and links must work without scripts.
  checkName = 'without-javascript';
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = currentPage = await context.newPage();
  await page.goto(base.href);
  assert.equal(await page.locator('.site-nav a:visible').count(), chapters.length);
  assert.equal(await page.locator('#theme:visible, #menu-toggle:visible').count(), 0);
  await noOverflow(page, '390px homepage without JavaScript');
  for (const file of chapters) {
    await page.goto(base.href);
    const link = primaryLink(page, file);
    assert.equal(await link.evaluate(el => el.tabIndex), 0, `${file} must be keyboard accessible without scripting`);
    await link.focus();
    await page.keyboard.press('Enter');
    await atChapter(page, file);
    assert.equal(await page.locator('#theme:visible, #filters:visible').count(), 0, 'Script-only controls must be hidden');
    if (file === 'credentials.html') assert.equal(await page.locator('.cert-card:visible').count(), profile.certifications.length);
    await noOverflow(page, `390px without JavaScript: ${file}`);
  }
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
