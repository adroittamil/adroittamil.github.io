'use strict';

(() => {
  const root = document.documentElement;
  const themeButton = document.querySelector('#theme');
  function setTheme(theme) {
    root.dataset.theme = theme;
    if (themeButton) {
      themeButton.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
      themeButton.setAttribute('aria-pressed', String(theme === 'dark'));
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#0b1428' : '#e9edff';
  }
  setTheme(root.dataset.theme === 'dark' ? 'dark' : 'light');
  themeButton?.addEventListener('click', () => {
    const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(theme);
    try { localStorage.setItem('portfolio-theme', theme); } catch (_) { /* Preference is optional. */ }
  });

  const toggle = document.querySelector('#menu-toggle');
  const header = document.querySelector('.header');
  if (toggle && header) {
    const isOpen = () => toggle.getAttribute('aria-expanded') === 'true';
    const close = () => toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(!isOpen())));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && isOpen()) {
        close();
        toggle.focus();
      }
    });
    for (const type of ['focusin', 'click']) {
      document.addEventListener(type, event => {
        if (isOpen() && !header.contains(event.target)) close();
      });
    }
    header.querySelector('.site-nav').addEventListener('click', event => {
      if (event.target.closest('a')) close();
    });
    window.matchMedia('(min-width: 1120px)').addEventListener('change', close);
    window.addEventListener('pageshow', close);
  }

  // Old bookmarks used a section hash on the landing page.
  const contents = document.querySelector('.home-view .site-nav');
  if (contents) {
    function followBookmark() {
      let section;
      try { section = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
      if (!section) return;
      for (const link of contents.querySelectorAll('a[data-legacy]')) {
        if (link.dataset.legacy.split(' ').includes(section)) {
          const target = new URL(link.href);
          target.search = location.search;
          if (section === 'wallet-resources') target.hash = section;
          location.replace(target.href);
          return;
        }
      }
    }
    window.addEventListener('hashchange', followBookmark);
    followBookmark();
  }

  const filters = document.querySelector('#filters');
  filters?.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button || !filters.contains(button)) return;
    for (const filter of filters.querySelectorAll('[data-filter]')) filter.setAttribute('aria-pressed', String(filter === button));
    const cards = [...document.querySelectorAll('#certifications .cert-card')];
    let visible = 0;
    for (const card of cards) {
      card.hidden = button.dataset.filter !== 'All' && card.dataset.category !== button.dataset.filter;
      if (!card.hidden) visible++;
    }
    document.querySelector('#credential-count').textContent = visible + ' of ' + cards.length + ' earned credentials' + (button.dataset.filter === 'All' ? '' : ' · ' + button.dataset.filter);
  });

  document.querySelector('[data-print]')?.addEventListener('click', () => window.print());
  for (const button of document.querySelectorAll('[data-share]')) {
    button.addEventListener('click', async () => {
      const feedback = button.closest('.share-row')?.querySelector('[role="status"]');
      const canonical = document.querySelector('link[rel="canonical"]')?.href || location.href.split('#')[0];
      const url = button.dataset.share ? new URL(button.dataset.share, canonical).href : canonical;
      if (feedback) feedback.textContent = '';
      try {
        if (navigator.share) {
          await navigator.share({ title: document.title, url });
          if (feedback) feedback.textContent = 'Sharing options opened.';
        } else {
          await navigator.clipboard.writeText(url);
          if (feedback) feedback.textContent = 'Link copied. Ready to share.';
        }
      } catch (error) {
        if (error.name !== 'AbortError' && feedback) feedback.textContent = 'Copy this page address from your browser to share it.';
      }
    });
  }
  root.classList.add('enhanced');
})();
