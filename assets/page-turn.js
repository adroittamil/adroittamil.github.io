// The document stays interactive and readable. A temporary, non-interactive
// canvas draws only the exposed sheet and its folded corner during a turn.
(() => {
  'use strict';

  const surface = document.querySelector('.book-surface');
  if (!surface) return;

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const controls = 'a, button, input, select, textarea, video, audio, summary, iframe, [contenteditable], [role="slider"]';
  let gesture = null;
  let turn = null;
  let frame = 0;

  function reset() {
    cancelAnimationFrame(frame);
    turn?.canvas.remove();
    gesture = null;
    turn = null;
  }

  function localPage(href) {
    if (!href) return null;
    const target = new URL(href, location.href);
    if (target.origin !== location.origin || !/^https?:$/.test(target.protocol)) return null;
    if (target.pathname === location.pathname && target.search === location.search) return null;
    return target;
  }

  function pageTitle(target) {
    const links = Array.from(document.querySelectorAll('a[data-page-title]'));
    const label = links.find(link => link.pathname === target.pathname)?.dataset.pageTitle;
    if (label) return label;
    const slug = target.pathname.split('/').pop().replace(/\.html$/, '');
    return !slug || slug === 'index' ? 'Contents' : slug.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
  }

  function startTurn(url, direction, fromTop) {
    const bounds = surface.getBoundingClientRect();
    const top = Math.max(0, bounds.top);
    const left = Math.max(0, bounds.left);
    const width = Math.min(innerWidth, bounds.right) - left;
    const height = Math.min(innerHeight, bounds.bottom) - top;
    if (width < 80 || height < 80 || reducedMotion.matches) return false;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    canvas.className = 'page-turn-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;pointer-events:none;z-index:1000;';
    Object.assign(canvas.style, {
      top: top + 'px', left: left + 'px', width: width + 'px', height: height + 'px',
      borderRadius: top === bounds.top ? getComputedStyle(surface).borderTopLeftRadius : '0',
    });
    document.body.append(canvas);
    ctx.scale(scale, scale);
    if (direction === 'prev') {
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
    }
    const dark = document.documentElement.dataset.theme === 'dark';
    turn = {
      url, canvas, ctx, width, height, direction, fromTop, progress: 0,
      leaf: width > 740 ? width / 2 : width,
      title: pageTitle(url),
      paper: dark ? '#192a47' : '#fafcff',
      back: dark ? '#233957' : '#ebf1ff',
      ink: dark ? '#bed1f3' : '#234ba2',
      edge: dark ? '#6d84a3' : '#afc2de',
    };
    return true;
  }

  // Clip the rectangular leaf against the crease. The crease bisects the
  // segment between the resting corner and the position of the lifted corner.
  function liftedPolygon(vertices, signedDistance) {
    const clipped = [];
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[i];
      const b = vertices[(i + 1) % vertices.length];
      const ad = signedDistance(a);
      const bd = signedDistance(b);
      if (ad >= 0) clipped.push(a);
      if ((ad >= 0) !== (bd >= 0)) {
        const t = ad / (ad - bd);
        clipped.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
    return clipped;
  }

  function polygon(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
    ctx.closePath();
  }

  function drawTitle(sheet) {
    const { ctx, width, height, leaf, title, ink, direction } = sheet;
    ctx.save();
    ctx.translate(width - leaf / 2, height * 0.45);
    if (direction === 'prev') ctx.scale(-1, 1);
    const size = Math.min(40, Math.max(22, leaf / 12));
    ctx.font = 'italic ' + size + 'px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    const words = title.split(/\s+/);
    const lines = [''];
    for (const word of words) {
      const i = lines.length - 1;
      const line = lines[i] ? lines[i] + ' ' + word : word;
      if (lines[i] && ctx.measureText(line).width > leaf * 0.76) lines.push(word);
      else lines[i] = line;
    }
    const lineHeight = size * 1.18;
    lines.forEach((line, i) => ctx.fillText(line, 0, (i - (lines.length - 1) / 2) * lineHeight, leaf * 0.85));
    ctx.restore();
  }

  function draw(progress, extraLift = 0) {
    if (!turn) return;
    const { ctx, width, height, leaf, fromTop, paper, back, edge } = turn;
    turn.progress = progress;
    ctx.clearRect(0, 0, width, height);
    if (progress <= 0) return;

    const cornerY = fromTop ? 0 : height;
    const dx = 2 * leaf * progress;
    const lift = Math.sin(progress * Math.PI) * Math.max(10, Math.min(height * 0.38, leaf * 0.27) + extraLift);
    const dy = fromTop ? -lift : lift;
    const length = Math.hypot(dx, dy);
    const nx = dx / length, ny = dy / length;
    const mx = width - dx / 2, my = cornerY - dy / 2;
    const distance = p => (p.x - mx) * nx + (p.y - my) * ny;
    const lifted = liftedPolygon([
      { x: width - leaf, y: 0 }, { x: width, y: 0 },
      { x: width, y: height }, { x: width - leaf, y: height },
    ], distance);
    if (lifted.length < 3) return;

    // The underlying page becomes visible exactly where the old leaf lifts.
    ctx.save();
    polygon(ctx, lifted);
    ctx.clip();
    ctx.fillStyle = paper;
    ctx.fillRect(width - leaf, 0, leaf, height);
    drawTitle(turn);
    ctx.restore();

    // Reflect the lifted section through the crease to get the paper's back.
    const flap = lifted.map(p => {
      const d = 2 * distance(p);
      return { x: p.x - d * nx, y: p.y - d * ny };
    });
    polygon(ctx, flap);
    const curve = Math.sin(progress * Math.PI);
    ctx.save();
    ctx.shadowBlur = 25 * curve;
    ctx.shadowOffsetX = (turn.direction === 'prev' ? -1 : 1) * 12 * curve;
    ctx.shadowOffsetY = 6 * curve;
    ctx.shadowColor = 'rgba(14,34,67,0.4)';
    ctx.fillStyle = back;
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.clip();
    const band = Math.max(2, Math.min(leaf * 0.38, length * 0.58)) * (0.55 + curve * 0.45);
    const shade = ctx.createLinearGradient(mx, my, mx - nx * band, my - ny * band);
    shade.addColorStop(0, 'rgba(24,46,85,0.22)');
    shade.addColorStop(0.18, 'rgba(67,89,128,0.12)');
    shade.addColorStop(0.48, 'rgba(255,255,255,0.24)');
    shade.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  function finish(commit) {
    if (!turn) return;
    const start = turn.progress;
    const end = commit ? 1 : 0;
    const begin = performance.now();
    const duration = reducedMotion.matches ? 0 : 110 + 370 * Math.abs(end - start);
    const step = now => {
      const t = duration ? Math.min(1, (now - begin) / duration) : 1;
      const eased = t * t * (3 - 2 * t);
      draw(start + (end - start) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
      else if (commit) location.assign(turn.url.href);
      else reset();
    };
    frame = requestAnimationFrame(step);
  }

  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[data-turn]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || link.hasAttribute('download') ||
        (link.target && link.target.toLowerCase() !== '_self')) return;
    const target = localPage(link.href);
    if (!target || reducedMotion.matches) return;
    if (turn) {
      event.preventDefault();
      return;
    }
    if (startTurn(target, link.dataset.turn, false)) {
      event.preventDefault();
      finish(true);
    }
  });

  // Reserve the narrow paper edges for deliberate horizontal drags. Vertical
  // scrolling, zooming, text selection and every embedded control stay native.
  surface.style.touchAction = 'pan-y pinch-zoom';
  surface.addEventListener('pointerdown', event => {
    if (turn || !event.isPrimary || event.button !== 0 || event.target.closest(controls)) return;
    const rect = surface.getBoundingClientRect();
    const margin = Math.min(42, rect.width * 0.1);
    let direction;
    if (event.clientX >= rect.right - margin) direction = 'next';
    else if (event.clientX <= rect.left + margin) direction = 'prev';
    else return;
    const href = direction === 'next' ? document.body.dataset.nextPage : document.body.dataset.previousPage;
    const url = localPage(href);
    if (!url) return;
    const middle = (Math.max(0, rect.top) + Math.min(innerHeight, rect.bottom)) / 2;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, url, direction,
      fromTop: event.clientY < middle, dragging: false };
  });

  function displacement(event) {
    const dx = event.clientX - gesture.x;
    return gesture.direction === 'prev' ? dx : -dx;
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerId !== gesture?.id) return;
    const dx = displacement(event);
    const dy = event.clientY - gesture.y;
    if (!gesture.dragging) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { gesture = null; return; }
      if (dx < 9 || dx <= Math.abs(dy) * 1.3) return;
      gesture.dragging = true;
      surface.setPointerCapture(event.pointerId);
      startTurn(gesture.url, gesture.direction, gesture.fromTop);
    }
    if (!turn) return;
    const lift = Math.min(turn.height * 0.25, Math.abs(dy));
    draw(Math.min(1, Math.max(0, dx / (turn.leaf * 2))), lift);
  });

  window.addEventListener('pointerup', event => {
    if (event.pointerId !== gesture?.id) return;
    const { dragging, url } = gesture;
    const commit = dragging && displacement(event) >= Math.min(88, surface.clientWidth * 0.16);
    gesture = null;
    if (!dragging) return;
    if (turn) finish(commit);
    else if (commit) location.assign(url.href);
  });

  window.addEventListener('pointercancel', event => {
    if (event.pointerId === gesture?.id) reset();
  });
  window.addEventListener('pagehide', reset);
})();
