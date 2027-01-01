// Zooming and panning the map with fingers, mouse, wheel and keys.
'use strict';

function createCamera(app) {
  const closest = 1,
    nearest = 5,
    step = 1.6;
  // Distance in pixels before a press counts as dragging instead of a click.
  const slop = 6;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const home = () => ({ s: closest, x: 0, y: 0 });

  // The map is rendered anew after every action. The camera outlives it and is applied to each new map.
  let atlas, map, box, seat, frame, last;
  let now = home(),
    goal = home();
  const pointers = new Map();
  let dragging = false,
    speed = { x: 0, y: 0, at: 0 };

  function measure() {
    map.style.transform = 'none';
    const a = atlas.getBoundingClientRect(),
      m = map.getBoundingClientRect();
    const next = {
      aw: a.width,
      ah: a.height,
      w: m.width,
      h: m.height,
      left: m.left - a.left,
      top: m.top - a.top,
    };
    // Keep the same place in view when the window changes its size.
    if (box?.w && next.w) for (const c of [now, goal]) ((c.x *= next.w / box.w), (c.y *= next.w / box.w));
    box = next;
    goal = limit(goal);
    now = limit(now);
    paint();
  }
  // A map smaller than the frame stays inside it and closes in on its centre while zooming out.
  // A larger one always fills the frame.
  function limit({ s, x, y }) {
    if (s <= closest) return home();
    const axis = (at, offset, size, space) => {
      const spare = space - size * s;
      if (spare >= 0) {
        const centre = spare / 2 - offset,
          slack = (spare / 2) * Math.min(1, (s - closest) * 3);
        return Math.min(centre + slack, Math.max(centre - slack, at));
      }
      return Math.min(20 - offset, Math.max(spare - 20 - offset, at));
    };
    return { s, x: axis(x, box.left, box.w, box.aw), y: axis(y, box.top, box.h, box.ah) };
  }
  function paint() {
    map.style.transform = now.s === closest ? '' : `translate(${now.x}px, ${now.y}px) scale(${now.s})`;
    const zoomed = goal.s > closest;
    atlas.classList.toggle('zoomed', zoomed);
    for (const [act, off] of [
      ['zoom-in', goal.s >= nearest],
      ['zoom-out', !zoomed],
      ['zoom-all', !zoomed],
    ]) {
      const button = atlas.querySelector(`[data-do=${act}]`);
      if (button) button.disabled = off;
    }
  }
  // Promote the map to its own layer only while it moves, so it is drawn sharply once it rests.
  function settle() {
    cancelAnimationFrame(frame);
    frame = null;
    now = { ...goal };
    paint();
    map.style.willChange = '';
  }
  function glide() {
    if (calm.matches) return settle();
    map.style.willChange = 'transform';
    if (frame) return;
    last = performance.now();
    const tick = (time) => {
      const share = 1 - Math.exp(-Math.max(0, time - last) / 75);
      last = time;
      for (const k of ['s', 'x', 'y']) now[k] += (goal[k] - now[k]) * share;
      const rest = Math.max(
        Math.abs(goal.x - now.x),
        Math.abs(goal.y - now.y),
        Math.abs(goal.s - now.s) * box.w,
      );
      if (rest < 0.5) return settle();
      paint();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  // The place under the given point of the frame stays there.
  function scale(factor, x, y) {
    const s = Math.min(nearest, Math.max(closest, goal.s * factor));
    const keep = (at, offset, from) => at - offset - ((at - offset - from) / goal.s) * s;
    goal = limit({ s, x: keep(x, box.left, goal.x), y: keep(y, box.top, goal.y) });
  }
  function shift(x, y) {
    goal = limit({ s: goal.s, x: goal.x + x, y: goal.y + y });
  }
  const local = (e) => {
    const a = atlas.getBoundingClientRect();
    return [e.clientX - a.left, e.clientY - a.top];
  };

  function wheel(e) {
    if (goal.s === closest && e.deltaY > 0) return;
    e.preventDefault();
    const lines = e.deltaMode === 1 ? 18 : 1;
    // Pinching on a touchpad arrives as small wheel steps with the control key.
    const delta = Math.max(-150, Math.min(150, e.deltaY * lines)) * (e.ctrlKey ? 0.01 : 0.0022);
    scale(Math.exp(-delta), ...local(e));
    glide();
  }
  function press(e) {
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button > 1)) return;
    if (!pointers.size) dragging = false;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY] });
    speed = { x: 0, y: 0, at: e.timeStamp };
    if (frame) {
      goal = { ...now };
      settle();
    }
  }
  function drag(e) {
    const own = pointers.get(e.pointerId);
    if (!own) return;
    if (e.pointerType === 'mouse' && !e.buttons) return release(e);
    const spread = () => {
      const [a, b] = [...pointers.values()];
      return { size: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const dx = e.clientX - own.x,
      dy = e.clientY - own.y;
    if (pointers.size === 2) {
      const before = spread();
      Object.assign(own, { x: e.clientX, y: e.clientY });
      const after = spread();
      shift(after.x - before.x, after.y - before.y);
      scale(after.size / before.size, ...local({ clientX: after.x, clientY: after.y }));
      dragging = true;
    } else {
      if (goal.s === closest) return;
      if (!dragging && Math.hypot(e.clientX - own.from[0], e.clientY - own.from[1]) < slop) return;
      if (!dragging) {
        dragging = true;
        atlas.setPointerCapture(e.pointerId);
        atlas.classList.add('dragging');
      }
      Object.assign(own, { x: e.clientX, y: e.clientY });
      shift(dx, dy);
      const time = Math.max(1, e.timeStamp - speed.at);
      speed = { x: dx / time, y: dy / time, at: e.timeStamp };
    }
    now = { ...goal };
    map.style.willChange = 'transform';
    paint();
  }
  function release(e) {
    if (!pointers.delete(e.pointerId) || pointers.size) return;
    atlas.classList.remove('dragging');
    if (!dragging) return;
    // The click of this very gesture is still to come. Afterwards clicks count again.
    setTimeout(() => (dragging = dragging && pointers.size > 0), 50);
    if (goal.s < 1.05) goal = home();
    // A quick flick lets the map coast a little further.
    if (e.timeStamp - speed.at < 60 && Math.hypot(speed.x, speed.y) > 0.25)
      shift(speed.x * 160, speed.y * 160);
    glide();
  }
  // One finger scrolls the page while the whole map is visible. Two fingers always belong to the map.
  const claim = (e) => {
    const many = e.touches.length > 1;
    if (e.cancelable && (many || (e.type === 'touchmove' && goal.s > closest))) e.preventDefault();
  };

  // Attach to the map that was just rendered. Another seat at the same device starts with the whole map.
  function attach(id) {
    observer.disconnect();
    cancelAnimationFrame(frame);
    frame = null;
    pointers.clear();
    dragging = false;
    atlas = app.querySelector('.atlas');
    map = atlas.querySelector('.map');
    if (seat !== id) goal = home();
    seat = id;
    now = { ...goal };
    measure();
    const on = (type, listener, options) => atlas.addEventListener(type, listener, options);
    on('wheel', wheel, { passive: false });
    on('touchstart', claim, { passive: false });
    on('touchmove', claim, { passive: false });
    on('gesturestart', (e) => e.preventDefault());
    on('pointerdown', press);
    on('pointermove', drag);
    on('pointerup', release);
    on('pointercancel', release);
    on(
      'click',
      (e) => {
        if (!dragging || e.target.closest('button')) return;
        dragging = false;
        e.stopPropagation();
      },
      true,
    );
    on('focusin', ({ target }) => {
      if (goal.s > closest && target.matches('.hit:focus-visible')) reveal(target);
    });
    observer.observe(atlas);
  }
  const observer = new ResizeObserver(() => {
    if (atlas?.isConnected) measure();
  });

  // Tabbing through the fields moves the frame along.
  function reveal(target) {
    const a = atlas.getBoundingClientRect(),
      t = target.getBoundingClientRect();
    const need = (low, high, from, to) => (low < from ? from - low + 20 : high > to ? to - high - 20 : 0);
    shift(need(t.left, t.right, a.left, a.right), need(t.top, t.bottom, a.top, a.bottom));
    glide();
  }
  function zoom(direction) {
    scale(direction > 0 ? step : 1 / step, box.aw / 2, box.ah / 2);
    glide();
  }
  function pan(x, y) {
    shift(x * box.aw * 0.2, y * box.ah * 0.2);
    glide();
  }
  function reset() {
    goal = home();
    if (atlas?.isConnected) glide();
  }
  // Centre a place given in map coordinates and let it light up.
  function show([x, y]) {
    const { x: left, y: top, width } = map.viewBox.baseVal;
    const s = Math.max(goal.s, 2.2),
      unit = (box.w / width) * s;
    goal = limit({
      s,
      x: box.aw / 2 - box.left - (x - left) * unit,
      y: box.ah / 2 - box.top - (y - top) * unit,
    });
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    for (const [key, value] of Object.entries({ class: 'pulse', cx: x, cy: y, r: 44 }))
      ring.setAttribute(key, value);
    ring.addEventListener('animationend', () => ring.remove());
    map.append(ring);
    glide();
  }
  return { attach, zoom, pan, reset, show, zoomed: () => goal.s > closest };
}
