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

  const tabList = document.querySelector('#tabs');
  const tabs = [...document.querySelectorAll('#tabs [data-tab]')];
  const panels = [...document.querySelectorAll('[data-panel]')];
  const aliases = { notes: 'medium', 'wallet-resources': 'medium', credentials: 'certifications', about: 'overview', home: 'overview' };
  if (tabList && tabs.length && panels.length) {
    tabList.setAttribute('role', 'tablist');
    tabList.setAttribute('aria-orientation', 'horizontal');
    for (const tab of tabs) {
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', tab.dataset.tab);
    }
    for (const panel of panels) {
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', 'tab-' + panel.id);
      panel.tabIndex = 0;
    }
    function resolve(id) {
      if (id === 'main' || id === 'tabs') return tabs.find(tab => tab.getAttribute('aria-selected') === 'true')?.dataset.tab || 'overview';
      const target = aliases[id] || id;
      if (panels.some(panel => panel.id === target)) return target;
      return document.getElementById(target)?.closest('[data-panel]')?.id || 'overview';
    }
    function show(id, { focus = false, update = false, scroll = false } = {}) {
      const selected = resolve(id);
      const focusWasHidden = panels.some(panel => panel.id !== selected && panel.contains(document.activeElement));
      for (const tab of tabs) {
        const active = tab.dataset.tab === selected;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        if (active && (focus || focusWasHidden)) tab.focus({ preventScroll: true });
      }
      for (const panel of panels) panel.hidden = panel.id !== selected;
      if (update && location.hash !== '#' + selected) history.pushState(null, '', '#' + selected);
      if (scroll) tabList.scrollIntoView({ block: 'start', behavior: 'auto' });
    }
    function route() {
      let hash = location.hash.slice(1);
      try { hash = decodeURIComponent(hash); } catch (_) { /* Unknown hashes show the overview. */ }
      show(hash);
    }
    const plainClick = event => !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey && event.button === 0;
    for (const tab of tabs) {
      tab.addEventListener('click', event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        show(tab.dataset.tab, { focus: true, update: true, scroll: window.scrollY > tabList.offsetTop });
      });
    }
    tabList.addEventListener('keydown', event => {
      const index = tabs.indexOf(document.activeElement);
      if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else if (event.key === ' ') next = index;
      else return; // Up/Down retain normal scrolling for horizontal tabs.
      event.preventDefault();
      show(tabs[next].dataset.tab, { focus: true, update: true });
    });
    for (const link of document.querySelectorAll('[data-go]')) {
      link.addEventListener('click', event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        show(link.dataset.go, { focus: true, update: true, scroll: true });
      });
    }
    window.addEventListener('hashchange', route);
    window.addEventListener('popstate', route);
    route();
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
      const url = canonical + (tabList ? location.hash : '');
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
