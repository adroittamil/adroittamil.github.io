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

function contentsLink(page, file) {
  return page.locator(`.contents-list a[href="/${file}"]`);
}

async function atChapter(page, file) {
  await page.waitForURL(url => url.origin === base.origin && url.pathname === new URL(file, base).pathname);
  assert.equal(await page.locator('main h1').count(), 1, `${file} must open as its own document`);
  assert.equal(await page.locator('section[data-panel]').count(), 0);
}

async function openFromContents(page, file) {
  await page.goto(base.href);
  const link = contentsLink(page, file);
  assert.equal(await link.count(), 1, `Contents needs one entry for ${file}`);
  assert((await link.locator('small').innerText()).trim(), `${file} needs a description in the menu`);
  await link.click();
  await atChapter(page, file);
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
  assert.deepEqual(positions.map(item => item.label), ['Contents', '/', 'Expertise']);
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

// Hold the native turn halfway across the screen to inspect the revealed text
// before the outgoing sheet has disappeared.
function observeDestinationTurn() {
  addEventListener('pagereveal', event => {
    if (sessionStorage.getItem('inspect-turn') !== location.pathname) return;
    sessionStorage.removeItem('inspect-turn');
    const transition = event.viewTransition;
    if (!transition) return;
    transition.ready.then(() => {
      const animations = document.getAnimations().filter(a => a.effect?.pseudoElement?.startsWith('::view-transition'));
      if (!animations.length) return;
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = animation.effect.getComputedTiming().duration * 0.55;
      }
      window.heldTurn = transition;
    }).catch(() => {});
  });
}

async function revealedTextClip(page, direction) {
  return page.locator('main').evaluate((main, direction) => {
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (rect.top < 140 || rect.bottom > innerHeight - 40 || rect.height < 12) continue;
        const left = Math.ceil(Math.max(rect.left, direction === 'next' ? innerWidth * 0.72 : 20));
        const right = Math.floor(Math.min(rect.right, direction === 'prev' ? innerWidth * 0.28 : innerWidth - 20));
        if (right - left > 65) {
          return { x: left, y: Math.floor(rect.top), width: right - left, height: Math.ceil(rect.height) };
        }
      }
    }
    throw new Error('No visible destination text found on the revealed side of the page');
  }, direction);
}

async function pixelDifference(page, before, after) {
  return page.evaluate(async encoded => {
    const pixels = await Promise.all(encoded.map(async image => {
      const response = await fetch('data:image/png;base64,' + image);
      const bitmap = await createImageBitmap(await response.blob());
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext('2d');
      context.drawImage(bitmap, 0, 0);
      return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
    }));
    let changed = 0;
    for (let i = 0; i < pixels[0].length; i += 4) {
      if ([0, 1, 2].some(c => Math.abs(pixels[0][i + c] - pixels[1][i + c]) > 10)) changed++;
    }
    return changed / (pixels[0].length / 4);
  }, [before.toString('base64'), after.toString('base64')]);
}

async function verifyArrival(page, source, direction, destination) {
  await page.goto(new URL(source, base).href);
  const pager = page.locator(`.book-pager a[data-turn="${direction}"]`);
  await pager.scrollIntoViewIfNeeded();
  const startScroll = await page.evaluate(() => scrollY);
  await page.evaluate(path => sessionStorage.setItem('inspect-turn', path), new URL(destination, base).pathname);
  await pager.focus();
  await page.keyboard.press('Enter');
  await atChapter(page, destination);
  await page.waitForFunction(() => !!window.heldTurn, null, { timeout: 8000 });
  const heading = page.locator('main h1');
  const beforeBox = await heading.boundingBox();
  assert.equal(await page.evaluate(() => scrollY), 0, 'The incoming chapter must open at the top');
  const clip = await revealedTextClip(page, direction);
  const before = await page.screenshot({ clip });
  const header = page.locator('body > .wrap > header');
  const headerPixels = await header.screenshot();
  await page.evaluate(async () => {
    window.heldTurn.skipTransition();
    await window.heldTurn.finished;
  });
  const afterBox = await heading.boundingBox();
  assert.deepEqual(beforeBox, afterBox, 'The destination heading must stay in position at cutover');
  assert(await pixelDifference(page, headerPixels, await header.screenshot()) < 0.01,
    'The old sheet must not cover the destination header, even when turning at the bottom of a long chapter');
  const difference = await pixelDifference(page, before, await page.screenshot({ clip }));
  assert(difference < 0.01, `${source} → ${destination}: ${(difference * 100).toFixed(1)}% of exposed destination text pixels changed at cutover`);
  return startScroll;
}

async function verifyTouchTurn(context) {
  const page = await context.newPage();
  await page.goto(new URL('projects.html', base).href);
  const bounds = await page.locator('.book-surface').boundingBox();
  const x = bounds.x + bounds.width - 6;
  const y = bounds.y + 70;
  const client = await context.newCDPSession(page);
  const touch = (type, points) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  await touch('touchStart', [{ x, y }]);
  for (const distance of [12, 35, 65, 100, 135]) await touch('touchMove', [{ x: x - distance, y: y + 3 }]);
  await page.locator('.page-turn-corner').waitFor({ state: 'visible' });
  await touch('touchEnd', []);
  await atChapter(page, 'writing.html');
  await page.goBack();
  await atChapter(page, 'projects.html');
  await page.goForward();
  await atChapter(page, 'writing.html');
}

try {
  for (const width of [320, 390, 768, 1440]) {
    checkName = 'viewport-' + width;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await context.addInitScript(() => {
      addEventListener('pagereveal', event => { window.nativeTurnRequested = !!event.viewTransition; }, { once: true });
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
    assert.equal(await page.locator('.contents-list a').count(), chapters.length);
    await imagesLoad(page);
    const fullPhoto = await page.locator('.title-leaf img').evaluate(image => {
      const renderedHeight = image.clientWidth * image.naturalHeight / image.naturalWidth;
      return image.clientWidth > 0 && image.clientHeight > 0 && (getComputedStyle(image).objectFit === 'contain' || Math.abs(renderedHeight - image.clientHeight) < 2);
    });
    assert(fullPhoto, `${width}px: the complete original photo should fit in the opening leaf`);
    for (const file of chapters) {
      await openFromContents(page, file);
      await page.waitForFunction(() => typeof window.nativeTurnRequested === 'boolean');
      assert.equal(await page.evaluate(() => window.nativeTurnRequested), false, 'Reduced motion must use immediate navigation');
      await noOverflow(page, `${width}px ${file}`);
      if (file === 'expertise.html') await alignedBreadcrumb(page);
    }

    // Previous/next links are keyboard accessible and create native browser history.
    await openFromContents(page, 'overview.html');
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
      medium: 'writing.html', notes: 'writing.html', 'wallet-resources': 'writing.html',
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

  // Drag from a paper edge with normal motion. A short drag must put the leaf back.
  checkName = 'page-turn-gesture';
  const motionContext = await browser.newContext({ viewport: { width: 1100, height: 900 }, reducedMotion: 'no-preference' });
  await motionContext.addInitScript(observeDestinationTurn);
  const motionPage = currentPage = await motionContext.newPage();
  await motionPage.goto(base.href);
  const edge = await motionPage.locator('.book-surface').evaluate(surface => {
    const rect = surface.getBoundingClientRect();
    const x = rect.right - 6;
    for (let y = Math.max(0, rect.top) + 18; y < Math.min(rect.bottom, innerHeight) - 18; y += 12) {
      const el = document.elementFromPoint(x, y);
      if (el && surface.contains(el) && !el.closest('a, button, input, select, video')) return { x, y };
    }
    throw new Error('Could not find a draggable right page edge');
  });
  for (const distance of [24, 150]) {
    await motionPage.mouse.move(edge.x, edge.y);
    await motionPage.mouse.down();
    await motionPage.mouse.move(edge.x - distance, edge.y, { steps: 6 });
    await motionPage.locator('.page-turn-corner[aria-hidden="true"]').waitFor({ state: 'visible' });
    await motionPage.mouse.up();
    if (distance === 24) {
      await motionPage.locator('.page-turn-corner').waitFor({ state: 'detached' });
      assert.equal(motionPage.url(), base.href, 'Releasing a short drag should leave the current page open');
    }
  }
  await atChapter(motionPage, 'overview.html');
  await motionPage.locator('nav.book-pager a[data-turn="next"]').click();
  await atChapter(motionPage, 'projects.html');
  // Cover a short chapter forward and a lesson page backward from its distant bottom pager.
  await verifyArrival(motionPage, 'overview.html', 'next', 'projects.html');
  const lessonScroll = await verifyArrival(motionPage, 'learn-financial-security.html', 'prev', 'writing.html');
  assert(lessonScroll > 900, 'The long-chapter case must start well below the first viewport');
  await motionContext.close(); currentPage = null;
  const touchContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await verifyTouchTurn(touchContext);
  await touchContext.close();
  console.log('PASS real destination pixels and layout at cutover, touch navigation and canceled drag');

  // Progressive enhancement: all content and links must work without scripts.
  checkName = 'without-javascript';
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 900 } });
  const page = currentPage = await context.newPage();
  await page.goto(base.href);
  assert.equal(await page.locator('.contents-list a:visible').count(), chapters.length);
  assert.equal(await page.locator('#theme:visible').count(), 0);
  for (const file of chapters) {
    await page.goto(base.href);
    const link = contentsLink(page, file);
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
