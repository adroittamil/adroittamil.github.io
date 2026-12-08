// The browser navigates immediately. On supported browsers it captures the old
// sheet separately, so it can peel away above the destination at its real size.
(() => {
  'use strict';

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const interactive = 'a, button, input, select, textarea, video, audio, summary, iframe, [contenteditable], [role="slider"]';
  let intent = null;
  let gesture = null;
  let corner = null;

  function bookURL(href) {
    if (!href) return null;
    const target = new URL(href, location.href);
    if (target.origin !== location.origin || !/^https?:$/.test(target.protocol)) return null;
    if (target.pathname !== '/' && !target.pathname.endsWith('.html')) return null;
    return target.pathname !== location.pathname ? target : null;
  }

  function clearGesture() {
    corner?.remove();
    corner = null;
    gesture = null;
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link) return;
    intent = null;
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') ||
        (link.target && link.target.toLowerCase() !== '_self')) return;
    const url = bookURL(link.href);
    if (url) intent = { url, direction: link.dataset.turn === 'prev' ? 'prev' : 'next' };
  });

  window.addEventListener('pageswap', event => {
    clearGesture();
    const sheet = document.querySelector('.book-surface');
    const requested = intent;
    intent = null;
    if (!event.viewTransition || !sheet) return;
    if (reduceMotion.matches || !requested ||
        event.activation?.navigationType === 'traverse' ||
        (event.activation?.entry && event.activation.entry.url !== requested.url.href)) {
      event.viewTransition.skipTransition();
      return;
    }

    // Only the outgoing document names a sheet. No paired element exists in
    // the destination, so the browser never scales one layout to fit another.
    sheet.style.viewTransitionName = requested.direction === 'prev' ? 'leaf-prev' : 'leaf-next';
    event.viewTransition.finished.then(() => sheet.style.removeProperty('view-transition-name'));
  });

  window.addEventListener('pagereveal', event => {
    const sheet = document.querySelector('.book-surface');
    sheet?.style.removeProperty('view-transition-name');
    const transition = event.viewTransition;
    if (!transition || !sheet) return;
    if (reduceMotion.matches || window.navigation?.activation?.navigationType === 'traverse') {
      transition.skipTransition();
      return;
    }

    // A bottom pager may be thousands of pixels below the incoming heading.
    // Clip the old capture to the intersection of both pages' paper interiors,
    // keeping the new binding, header and footer stationary even in that case.
    transition.ready.then(() => {
      const root = document.documentElement;
      const next = sheet.getBoundingClientRect();
      for (const name of ['leaf-next', 'leaf-prev']) {
        const style = getComputedStyle(root, '::view-transition-group(' + name + ')');
        if (style.transform === 'none' || style.width === 'auto') continue;
        const origin = new DOMMatrixReadOnly(style.transform);
        const inner = 10;
        const inset = [
          Math.max(inner, next.top + inner - origin.f),
          Math.max(inner, origin.e + parseFloat(style.width) - next.right + inner),
          Math.max(inner, origin.f + parseFloat(style.height) - next.bottom + inner),
          Math.max(inner, next.left + inner - origin.e),
        ];
        root.style.setProperty('--leaf-bounds', inset.map(n => n + 'px').join(' '));
        transition.finished.then(() => root.style.removeProperty('--leaf-bounds'));
        break;
      }
    }, () => { /* The browser can skip a transition when the tab is hidden. */ });
  });

  document.addEventListener('DOMContentLoaded', () => {
    const sheet = document.querySelector('.book-surface');
    if (!sheet) return;

    sheet.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0 || event.target.closest(interactive)) return;
      const rect = sheet.getBoundingClientRect();
      const edge = Math.min(42, rect.width * 0.1);
      const direction = event.clientX >= rect.right - edge ? 'next' : event.clientX <= rect.left + edge ? 'prev' : null;
      if (!direction) return;
      const href = direction === 'next' ? document.body.dataset.nextPage : document.body.dataset.previousPage;
      const url = bookURL(href);
      if (!url) return;
      const top = Math.max(0, rect.top);
      const bottom = Math.min(innerHeight, rect.bottom);
      gesture = { id: event.pointerId, startX: event.clientX, startY: event.clientY, dragging: false,
        url, direction, rect, top, bottom };
    });

    function distance(event) {
      const dx = event.clientX - gesture.startX;
      return gesture.direction === 'next' ? -dx : dx;
    }

    window.addEventListener('pointermove', event => {
      if (gesture?.id !== event.pointerId) return;
      const dx = distance(event);
      const dy = Math.abs(event.clientY - gesture.startY);
      if (!gesture.dragging) {
        if (dy > 8 && dy > Math.abs(dx)) { clearGesture(); return; }
        if (dx < 9 || dx <= dy * 1.3) return;
        gesture.dragging = true;
        sheet.setPointerCapture(event.pointerId);

        if (!reduceMotion.matches) {
          // A small, reversible crease indicates grip, without representing
          // any incoming content before navigation has committed.
          corner = document.createElement('i');
          corner.className = 'page-turn-corner';
          corner.setAttribute('aria-hidden', 'true');
          const right = gesture.direction === 'next';
          const top = gesture.startY < (gesture.top + gesture.bottom) / 2;
          corner.style[right ? 'right' : 'left'] = (right ? innerWidth - gesture.rect.right : gesture.rect.left) + 'px';
          corner.style[top ? 'top' : 'bottom'] = (top ? gesture.top : innerHeight - gesture.bottom) + 'px';
          corner.style.setProperty('--mirror-x', right ? '1' : '-1');
          corner.style.setProperty('--mirror-y', top ? '-1' : '1');
          document.body.append(corner);
        }
      }
      if (corner) {
        const size = Math.max(0, Math.min(42, dx / 2));
        corner.style.width = size + 'px';
        corner.style.height = size + 'px';
      }
    });

    window.addEventListener('pointerup', event => {
      if (gesture?.id !== event.pointerId) return;
      const { url, direction, dragging } = gesture;
      const commit = dragging && distance(event) >= Math.min(88, sheet.clientWidth * 0.16);
      clearGesture();
      if (commit) {
        intent = { url, direction };
        location.assign(url.href);
      }
    });
    window.addEventListener('pointercancel', event => {
      if (gesture?.id === event.pointerId) clearGesture();
    });
    window.addEventListener('pagehide', clearGesture);
  });
})();
