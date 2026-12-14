/* Interactive blocks, ported from Bencho (React) to plain JavaScript and tuned for this page.
   Source: https://github.com/cabralorenzo/bencho · © 2026 Lorenzo Cabra, MIT. See licenses/bencho.txt.

     scan()         Particles + two walks: the hero scan, its first courier and the next one
     stepPlayer()   Step player: the four-part problem
     compare()      Image compare: one phone against two
     wakeSlider()   Wake slider: every replay's time control
     liquid()       Liquid toggle's droplet: the nav and every segmented control
     stackedBars()  Stacked bars: the experiments, one block each
     rollNumber()   Rolling counter's digits: the delivery count
     dropdowns()    Picker's list: what opens under every <select>

   Every loop stops itself when nothing is moving. Under prefers-reduced-motion things are simply where they belong. */

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const once = (target, threshold, run) => {
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold });
  io.observe(target);
};

/* ── Particles ─────────────────────────────────────────────────────────────
   The dots are a real scan, sorted by when the walker passed them.
   Step 1, the first courier: the walker crosses the building once and each dot
   flies out to its place from the walker's hand. Step 2, the next courier: the
   map is already there, so they go straight to the door, along ground the first
   one covered. At any time the dots give way to the pointer and spring home. */
export async function scan(canvas, url, { tags = ['First courier', 'Next courier'], onStep = () => {} } = {}) {
  const data = new DataView(await (await fetch(url)).arrayBuffer());
  const n = data.getUint16(4, true), m = data.getUint16(6, true), W = data.getUint16(8, true), H = data.getUint16(10, true);
  const route = Array.from({ length: m }, (_, i) => [data.getUint16(12 + i * 4, true) / 16, data.getUint16(14 + i * 4, true) / 16]);
  const way = shortcut(route, 21);
  const from = 12 + m * 4, small = innerWidth < 700;
  const dots = [];
  for (let i = 0; i < n; i += small ? 2 : 1) {
    const o = from + i * 6, x = data.getUint16(o, true) / 16, y = data.getUint16(o + 2, true) / 16;
    dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, tone: data.getUint8(o + 4), at: data.getUint8(o + 5) / 255, on: calm });
  }
  const tones = ['--scan-floor', '--scan-wall', '--blue'].map(token), ink = token('--ink'), paper = token('--paper'), blue = token('--blue');
  const g = canvas.getContext('2d');
  const R = small ? 2 : 1.45, reach = 74, push = 6.5, walkMs = 5200, restMs = 900, fadeMs = 450, nextMs = 3800;
  let k = 1, u = 1, hand = null, raf = 0, prev = 0, t0 = 0;
  let step = calm ? 2 : 1, auto = !calm, walk = calm ? 1 : 0, next = calm ? 1 : 0, fade = calm ? 1 : 0; // fade: 0 shows the first walk, 1 the next

  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * H / W * dpr); k = canvas.width / W; u = W / w; draw(); // u: one screen pixel
  };
  const slow = t => (t = clamp(t, 0, 1), t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
  const along = (line, t) => { const i = t * (line.length - 1), a = Math.floor(i), b = Math.min(line.length - 1, a + 1); return [mix(line[a][0], line[b][0], i - a), mix(line[a][1], line[b][1], i - a)]; };

  function walker(line, t, color, name, alpha) {
    if (alpha <= 0) return;
    const end = t * (line.length - 1), [x, y] = along(line, t), wide = Math.max(2.4, 2 * u);
    const ring = (px, py, r, fill) => { g.beginPath(); g.arc(px, py, r, 0, 6.2832); g.fillStyle = fill; g.fill(); g.lineWidth = wide; g.strokeStyle = fill === color ? paper : color; g.stroke(); };
    g.globalAlpha = alpha; g.lineJoin = g.lineCap = 'round';
    g.beginPath(); g.moveTo(...line[0]); for (let i = 1; i <= end; i++) g.lineTo(...line[i]); g.lineTo(x, y);
    g.strokeStyle = paper; g.lineWidth = wide * 2.9; g.stroke(); g.strokeStyle = color; g.lineWidth = wide; g.stroke();
    ring(...line[0], wide * 2.1, paper); if (line === way) ring(...way.at(-1), wide * 2.6, paper); ring(x, y, wide * 3.3, color);
    // the name rides above the walker, always at the size of the text around it
    g.font = `500 ${13 * u}px "DM Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(name).width + 22 * u, h = 26 * u, cx = clamp(x, w / 2 + 2, W - w / 2 - 2), cy = Math.max(h / 2 + 2, y - 30 * u);
    g.beginPath(); g.roundRect(cx - w / 2, cy - h / 2, w, h, h / 2); g.fillStyle = color; g.fill(); g.fillStyle = paper; g.fillText(name, cx, cy + u);
    g.globalAlpha = 1;
  }

  function draw() {
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, W, H);
    for (let tone = 0; tone < 3; tone++) {
      g.fillStyle = tones[tone]; g.beginPath();
      for (const d of dots) {
        if (!d.on || d.tone !== tone) continue;
        const sp = Math.hypot(d.vx, d.vy);
        if (sp < .4) { g.moveTo(d.x + R, d.y); g.arc(d.x, d.y, R, 0, 6.2832); continue; }
        // a moving dot is drawn a little long along the way it is going
        const s = Math.min(2.6, 1 + sp * .12), a = Math.atan2(d.vy, d.vx);
        g.moveTo(d.x + Math.cos(a) * R * s, d.y + Math.sin(a) * R * s); g.ellipse(d.x, d.y, R * s, R / Math.sqrt(s), a, 0, 6.2832);
      }
      g.fill();
    }
    walker(route, walk, ink, tags[0], 1 - clamp(fade * 2, 0, 1));
    walker(way, next, blue, tags[1], clamp(fade * 2 - 1, 0, 1));
  }

  const run = () => { if (!raf) { prev = 0; raf = requestAnimationFrame(tick); } };
  function play(which, byHand = true) {
    step = which; auto = !byHand; t0 = 0; onStep(step);
    if (calm) { fade = step - 1; draw(); return; }
    if (step === 1) { walk = next = fade = 0; for (const d of dots) d.on = false; }
    else { walk = 1; next = 0; for (const d of dots) if (!d.on) { d.on = true; d.x = d.hx; d.y = d.hy; d.vx = d.vy = 0; } }
    run();
  }
  function tick(now) {
    const dt = prev ? clamp((now - prev) / 16.67, 0, 2.5) : 1; prev = now; t0 ||= now;
    let busy = !!hand; const t = now - t0, hands = hand ? [{ ...hand, reach, push }] : [];
    if (step === 1 && walk < 1) {
      walk = slow(t / walkMs); busy = true;
      const [x, y] = along(route, walk);
      for (const d of dots) {
        if (d.on) continue;
        if (d.at > walk) break; // sorted by time
        d.on = true; d.x = x; d.y = y; d.vx = d.vy = 0;
      }
    } else if (step === 1 && auto) { busy = true; if (t > walkMs + restMs) { play(2, false); t0 = now; } }
    if (step === 2 && (fade < 1 || next < 1)) {
      const s = now - t0; fade = Math.max(fade, clamp(s / fadeMs, 0, 1)); next = slow((s - fadeMs) / nextMs); busy = true;
      if (next > 0 && next < 1) { const [x, y] = along(way, next); hands.push({ x, y, reach: 34, push: 1.5 }); } // the dots make way for the next courier too
    }
    for (const d of dots) {
      if (!d.on) continue;
      for (const h of hands) {
        const dx = d.x - h.x, dy = d.y - h.y, r = Math.hypot(dx, dy);
        if (r < h.reach && r > .01) { const f = (1 - r / h.reach) ** 2 * h.push; d.vx += dx / r * f * dt; d.vy += dy / r * f * dt; }
      }
      if (d.x === d.hx && d.y === d.hy && !d.vx && !d.vy) continue;
      const damp = .84 ** dt;
      d.vx = (d.vx + (d.hx - d.x) * .05 * dt) * damp; d.vy = (d.vy + (d.hy - d.y) * .05 * dt) * damp;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (Math.abs(d.hx - d.x) < .05 && Math.abs(d.hy - d.y) < .05 && Math.abs(d.vx) < .02 && Math.abs(d.vy) < .02) { d.x = d.hx; d.y = d.hy; d.vx = d.vy = 0; } else busy = true;
    }
    draw();
    raf = busy ? requestAnimationFrame(tick) : 0;
  }
  if (!calm) {
    canvas.addEventListener('pointermove', e => { const b = canvas.getBoundingClientRect(); hand = { x: (e.clientX - b.left) * W / b.width, y: (e.clientY - b.top) * W / b.width }; run(); });
    const off = () => { hand = null; run(); };
    canvas.addEventListener('pointerleave', off); canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') off(); }); canvas.addEventListener('pointercancel', off);
  }
  new ResizeObserver(size).observe(canvas);
  size(); onStep(step); if (!calm) run();
  document.fonts?.load('500 13px "DM Sans"').then(draw);
  return { play };
}
/* the shortest way from the start of a walk to its far end, stepping only where the walk went or came within `gap` of itself */
function shortcut(p, gap) {
  const goal = p.reduce((b, q, i) => q[0] + q[1] * .6 > p[b][0] + p[b][1] * .6 ? i : b, 0);
  const far = p.map(() => Infinity), back = p.map(() => -1), done = new Set(); far[0] = 0;
  while (!done.has(goal)) {
    let at = -1; for (let i = 0; i < p.length; i++) if (!done.has(i) && (at < 0 || far[i] < far[at])) at = i;
    done.add(at);
    for (let i = 0; i < p.length; i++) { const w = Math.hypot(p[i][0] - p[at][0], p[i][1] - p[at][1]); if ((Math.abs(i - at) === 1 || w < gap) && far[at] + w < far[i]) { far[i] = far[at] + w; back[i] = at; } }
  }
  const way = []; for (let i = goal; i >= 0; i = back[i]) way.unshift(p[i]);
  const soft = way.map((q, i) => { const w = way.slice(Math.max(0, i - 2), i + 3); return [0, 1].map(c => w.reduce((s, v) => s + v[c], 0) / w.length); });
  // even steps, so the next courier walks at one pace
  const at = [0]; for (let i = 1; i < soft.length; i++) at.push(at[i - 1] + Math.hypot(soft[i][0] - soft[i - 1][0], soft[i][1] - soft[i - 1][1]));
  return Array.from({ length: 160 }, (_, j) => { const d = at.at(-1) * j / 159; let i = 1; while (i < at.length - 1 && at[i] < d) i++; const f = clamp((d - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1); return [mix(soft[i - 1][0], soft[i][0], f), mix(soft[i - 1][1], soft[i][1], f)]; });
}

/* ── Step player ───────────────────────────────────────────────────────────
   A row of dots and a play button. The dot of the current step is stretched into
   a bar that fills while the step runs; changing step sends a small wake through
   the dots it crossed. */
export function stepPlayer(host, { steps, pace = 6, labels = [], onStep, auto = false }) {
  const DOT = 8, BAR = 40, GAP = 9, MOVE = 520, LEAD = 60, RISE = 300, AMP = .9, STAGGER = 55;
  const place = at => { let x = 0; return Array.from({ length: steps }, (_, i) => { const w = i === at ? BAR : DOT, s = [x, x + w]; x += w + GAP; return s; }); };
  host.classList.add('spl');
  host.innerHTML = `<div class="spl-slab"><div class="spl-track" style="width:${BAR + (steps - 1) * (DOT + GAP)}px">${Array.from({ length: steps }, (_, i) => `<button type="button" class="spl-dot" aria-label="${labels[i] || 'Step ' + (i + 1)}"><i></i></button>`).join('')}</div></div>
    <button type="button" class="spl-go" aria-label="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p" d="M7 4.5 19.5 12 7 19.5Z"/><path class="s" d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z"/></svg></button>`;
  const els = [...host.querySelectorAll('.spl-dot')], inks = els.map(e => e.firstChild), go = host.querySelector('.spl-go');
  let at = 0, playing = false, prog = 0, raf = 0, prev = 0, move = null, wave = null;
  const edges = place(0).map(([l, r]) => ({ l, r, ink: 0 }));

  const paint = now => edges.forEach((d, i) => {
    let sy = 1;
    if (wave) {
      const span = Math.abs(wave.to - wave.from), k = Math.abs(i - wave.from), between = (i - wave.from) * (i - wave.to) <= 0;
      const u = between ? (now - wave.t0 - LEAD - (i === wave.to ? span : k) * STAGGER) / RISE : -1;
      if (u > 0 && u < 1) sy = 1 + Math.sin(Math.PI * u) * AMP * (i === wave.to ? .35 : 1);
    }
    const w = d.r - d.l;
    els[i].style.cssText = `width:${w.toFixed(2)}px;transform:translateX(${d.l.toFixed(2)}px) scaleY(${sy.toFixed(3)})`;
    inks[i].style.cssText = `width:${(d.ink > .001 ? Math.max(Math.min(DOT, w), w * d.ink) : 0).toFixed(2)}px`;
  });
  const tick = now => {
    const dt = prev ? Math.min(60, now - prev) : 16; prev = now;
    let busy = false;
    if (playing) {
      prog += dt / (pace * 1000); busy = true;
      if (prog >= 1) { if (at < steps - 1) set(at + 1); else if (auto && !held) set(0); else { prog = 1; play(false); } }
    }
    if (move) {
      const u = calm ? 1 : clamp((now - move.t0) / MOVE, 0, 1), e = 1 - (1 - u) ** 3;
      edges.forEach((d, i) => { d.l = mix(move.from[i][0], move.to[i][0], e); d.r = mix(move.from[i][1], move.to[i][1], e); });
      if (u >= 1) move = null; busy = true;
    }
    edges.forEach((d, i) => { const want = i < at ? 1 : i === at ? Math.max(prog, .2) : 0; d.ink = calm || Math.abs(want - d.ink) < .004 ? want : d.ink + (want - d.ink) * .2; if (d.ink !== want) busy = true; });
    if (wave && now - wave.t0 > LEAD + (steps + 1) * STAGGER + RISE) wave = null;
    if (wave) busy = true;
    paint(now);
    raf = busy ? requestAnimationFrame(tick) : 0;
  };
  const run = () => { if (!raf) { prev = 0; raf = requestAnimationFrame(tick); } };
  const play = on => { playing = on; go.classList.toggle('on', on); go.setAttribute('aria-label', on ? 'Pause' : 'Play'); run(); };
  function set(i) {
    prog = 0;
    if (i !== at) {
      const now = performance.now();
      move = { t0: now, from: edges.map(d => [d.l, d.r]), to: place(i) };
      if (!calm) wave = { t0: now, from: at, to: i };
      at = i;
    }
    els.forEach((b, j) => j === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
    onStep?.(at); run();
  }
  // Auto: plays on its own while at least half of it is on screen, and loops. Once the reader picks a step
  // or presses pause, it stays where they put it until they press play again.
  let held = false;
  els.forEach((b, i) => b.addEventListener('click', () => { held = true; play(false); set(i); }));
  go.addEventListener('click', () => { held = playing; if (!playing && at === steps - 1) set(0); play(!playing); });
  set(0);
  if (auto && !calm) new IntersectionObserver(([e]) => { if (e.isIntersecting && !held) play(true); else if (!e.isIntersecting && playing) play(false); }, { threshold: .5 }).observe(host.closest('.stage, section') || host);
  return { set: i => { held = true; play(false); set(i); }, play, hold: () => { held = true; play(false); } };
}

/* ── Image compare ─────────────────────────────────────────────────────────
   One picture in two states and a line to drag. The knob is exactly under the
   finger; the ends of the line follow on a spring, so a fast swing bows it. The
   first time it is seen the line slides in from the side, which shows what it does. */
export function compare(box, { start = .5 } = {}) {
  const before = box.querySelector('.cmp-before'), path = box.querySelector('.cmp-line path'), svg = box.querySelector('.cmp-line'), grip = box.querySelector('.cmp-grip');
  const [left, right] = box.querySelectorAll('.cmp-tag');
  let cur = calm ? start : .985, target = null, raf = 0, prev = 0, w = 1, h = 1, drag = null;
  const ends = { x: cur, v: 0 };
  const paint = () => {
    const bend = clamp((cur - ends.x) * w * .5, -16, 16), x = cur * w, top = (x - bend).toFixed(1), mid = (x + bend).toFixed(1);
    before.style.clipPath = `path("M0 0L${top} 0Q${mid} ${h / 2} ${top} ${h}L0 ${h}Z")`;
    path.setAttribute('d', `M${top} 0Q${mid} ${h / 2} ${top} ${h}`); grip.style.left = x + 'px';
    left.toggleAttribute('data-off', x < left.offsetWidth + 28); right.toggleAttribute('data-off', w - x < right.offsetWidth + 28);
    box.setAttribute('aria-valuenow', Math.round(cur * 100));
  };
  const loop = now => {
    const dt = Math.min(.033, (now - (prev || now - 16)) / 1000); prev = now;
    if (target !== null) { cur += (target - cur) * (1 - .0012 ** dt); if (calm || Math.abs(target - cur) < .0005) { cur = target; target = null; } }
    ends.v += ((cur - ends.x) * 620 - ends.v * 44) * dt; ends.x += ends.v * dt;
    const still = target === null && Math.abs(cur - ends.x) < .0006 && Math.abs(ends.v) < .002;
    if (still || calm) { ends.x = cur; ends.v = 0; }
    paint(); raf = still ? 0 : requestAnimationFrame(loop);
  };
  const run = () => { if (!raf) { prev = 0; raf = requestAnimationFrame(loop); } };
  const glide = v => { target = clamp(v, 0, 1); run(); };
  const at = e => { const r = box.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
  box.addEventListener('pointerdown', e => { try { box.setPointerCapture(e.pointerId); } catch {} const v = at(e); drag = { v: 0, t: performance.now(), last: v }; box.dataset.held = ''; glide(v); });
  box.addEventListener('pointermove', e => {
    if (!drag) return;
    const v = at(e), now = performance.now(); drag.v = (v - drag.last) / Math.max(1, now - drag.t); drag.t = now; drag.last = v;
    target = null; cur = v; paint(); run();
  });
  const up = () => { if (drag && Math.abs(drag.v) > .0025) glide(drag.v > 0 ? 1 : 0); drag = null; delete box.dataset.held; };
  box.addEventListener('pointerup', up); box.addEventListener('pointercancel', () => { drag = null; delete box.dataset.held; });
  box.addEventListener('keydown', e => { const d = { ArrowLeft: -.1, ArrowRight: .1 }[e.key]; if (d) { e.preventDefault(); glide((target ?? cur) + d); } });
  new ResizeObserver(() => { w = box.clientWidth; h = box.clientHeight; svg.setAttribute('viewBox', `0 0 ${w} ${h}`); paint(); }).observe(box);
  if (!calm) once(box, .55, () => setTimeout(() => { if (!drag && cur > .98) glide(start); }, 350));
}

/* ── Wake slider ───────────────────────────────────────────────────────────
   A range with no thumb: thin bars, solid up to the value. Drag fast and the bars
   you sweep past spring up and settle behind your hand. The native range input
   stays on top, so the keyboard and screen readers work as usual. */
export function wakeSlider(input) {
  const row = el('div', 'wks'); row.setAttribute('aria-hidden', 'true'); input.before(row); input.classList.add('wks-input');
  let bars = [], energy = [], raf = 0, prev = 0, head = -1, lastT = 0;
  const frac = () => (input.value - input.min) / (input.max - input.min || 1);
  const light = () => { const lit = Math.round(frac() * (bars.length - 1)); bars.forEach((b, i) => b.classList.toggle('on', i <= lit)); return lit; };
  const build = () => {
    const n = Math.max(12, Math.floor((row.clientWidth + 4) / 7));
    if (n === bars.length) return;
    row.innerHTML = '<i></i>'.repeat(n); bars = [...row.children]; energy = new Float32Array(n); head = light();
  };
  const tick = now => {
    const dt = Math.min(.05, (now - (prev || now)) / 1000), fall = Math.exp(-dt * 6.5); prev = now;
    let live = false;
    bars.forEach((b, i) => { energy[i] *= fall; if (energy[i] < .002) energy[i] = 0; else live = true; b.style.transform = energy[i] ? `scaleY(${(1 + energy[i] * 1.5).toFixed(3)})` : ''; });
    raf = live ? requestAnimationFrame(tick) : 0;
  };
  const update = () => {
    if (!bars.length) return;
    const now = performance.now(), to = light();
    if (to !== head && !calm) {
      const speed = Math.abs(to - head) * 7000 / Math.max(8, now - lastT), force = clamp(1 - Math.exp(-speed / 900), .4, 1);
      for (let i = Math.min(head, to); i <= Math.max(head, to); i++) energy[i] = Math.max(energy[i], force);
      if (!raf) { prev = 0; raf = requestAnimationFrame(tick); }
    }
    if (to !== head) { head = to; lastT = now; }
  };
  new ResizeObserver(build).observe(row); build();
  input.addEventListener('input', update);
  return update;
}

/* ── Liquid toggle's droplet ───────────────────────────────────────────────
   One thumb for a group of buttons or links. Its leading edge leaves first and the
   other follows, so it stretches on the way and keeps its volume. Follows whichever
   child is pressed, checked, selected or .active. */
export function liquid(group, pick = '[aria-pressed=true],[aria-checked=true],[aria-selected=true],.active') {
  if (group.querySelector(':scope > .liq')) return;
  const drop = el('span', 'liq'); drop.setAttribute('aria-hidden', 'true'); group.prepend(drop); group.classList.add('has-liq');
  const L = { x: 0, v: 0, to: 0 }, R = { x: 0, v: 0, to: 0 };
  let raf = 0, prev = 0, placed = false, top = 0, height = 0;
  const paint = () => {
    const w = R.x - L.x, rest = R.to - L.to || 1, thin = clamp(1 - (w / rest - 1) * .12, .74, 1.04);
    drop.style.cssText = `top:${top}px;height:${height}px;width:${Math.max(0, w).toFixed(1)}px;transform:translateX(${L.x.toFixed(1)}px) scaleY(${thin.toFixed(3)})`;
  };
  const tick = now => {
    const dt = prev ? clamp((now - prev) / 16.67, 0, 2.5) : 1; prev = now;
    const right = R.to > R.x || L.to > L.x;
    let live = false;
    for (const e of [L, R]) {
      const lead = (e === R) === right, stiff = lead ? .13 : .055, damp = lead ? .62 : .72;
      e.v = (e.v + (e.to - e.x) * stiff * dt) * damp ** dt; e.x += e.v * dt;
      if (Math.abs(e.to - e.x) < .1 && Math.abs(e.v) < .05) { e.x = e.to; e.v = 0; } else live = true;
    }
    paint(); raf = live ? requestAnimationFrame(tick) : 0;
  };
  const follow = jump => {
    const on = group.querySelector(pick);
    drop.hidden = !on || !on.offsetWidth;
    if (drop.hidden) { placed = false; return; }
    L.to = on.offsetLeft; R.to = on.offsetLeft + on.offsetWidth; top = on.offsetTop; height = on.offsetHeight;
    if (jump || !placed || calm) { L.x = L.to; R.x = R.to; L.v = R.v = 0; placed = true; paint(); }
    else if (!raf) { prev = 0; raf = requestAnimationFrame(tick); }
  };
  new MutationObserver(list => { if (list.some(m => m.target !== drop)) follow(false); }).observe(group, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-checked', 'aria-selected', 'class'] });
  new ResizeObserver(() => follow(true)).observe(group);
  document.fonts?.ready.then(() => follow(true));
  follow(true);
}

/* ── Stacked bars ──────────────────────────────────────────────────────────
   Here one block is one experiment, so nothing is scaled. Run along the columns and
   a ring and a tooltip glide with you; press a block to open that experiment.
   columns: [{ label, items: [{ id, title, tone, result, group }] }] */
export function stackedBars(host, { columns, onPick }) {
  const tall = Math.max(...columns.map(c => c.items.length));
  host.classList.add('stb'); host.style.setProperty('--rows', tall);
  host.innerHTML = `<div class="stb-plot" style="--cols:${columns.length}">${columns.map((c, i) => `<div class="stb-col" style="--i:${i}"><div class="stb-stack">${c.items.map((e, j) => `<button type="button" class="stb-block ${e.tone}" data-c="${i}" data-e="${j}" data-group="${e.group}" style="--j:${j}" aria-label="${c.label}: ${e.title}. ${e.result}"></button>`).join('')}</div><span>${c.label}</span></div>`).join('')}<i class="stb-ring" aria-hidden="true"></i><div class="stb-tip" aria-hidden="true"></div></div>`;
  const plot = host.firstElementChild, ring = plot.querySelector('.stb-ring'), tip = plot.querySelector('.stb-tip');
  let shown = null;
  const show = b => {
    if (b === shown) return;
    shown?.classList.remove('on'); plot.toggleAttribute('data-scrub', !!b);
    if (!b) { shown = null; return; }
    const e = columns[b.dataset.c].items[b.dataset.e], P = plot.getBoundingClientRect(), r = b.getBoundingClientRect();
    const jump = !shown; if (jump) plot.dataset.jump = ''; shown = b; b.classList.add('on');
    ring.style.cssText = `width:${r.width + 8}px;height:${r.height + 8}px;transform:translate(${r.left - P.left - 4}px,${r.top - P.top - 4}px)`;
    tip.innerHTML = `<b>${e.title}</b><span class="${e.tone}">${e.result}</span>`;
    const tw = tip.offsetWidth, x = r.right - P.left + 14 + tw > P.width ? r.left - P.left - 14 - tw : r.right - P.left + 14;
    tip.style.transform = `translate(${clamp(x, 0, P.width - tw)}px,${clamp(r.top - P.top - 10, 0, P.height - tip.offsetHeight)}px)`;
    if (jump) { plot.offsetWidth; delete plot.dataset.jump; }
  };
  // A translated tooltip can still widen the document after a phone rotates.
  // Reset both overlays to the resized plot, even when the tip is invisible.
  new ResizeObserver(() => {
    const active = shown;
    show(null);
    plot.dataset.jump = '';
    ring.style.cssText = tip.style.cssText = '';
    if (active) show(active);
    delete plot.dataset.jump;
  }).observe(plot);
  plot.addEventListener('pointerover', e => { const b = e.target.closest('.stb-block'); if (b) show(b); });
  plot.addEventListener('pointerleave', () => show(null));
  plot.addEventListener('focusin', e => show(e.target.closest('.stb-block')));
  plot.addEventListener('focusout', () => show(null));
  plot.addEventListener('click', e => { const b = e.target.closest('.stb-block'); if (b) onPick?.(columns[b.dataset.c].items[b.dataset.e].id); });
  if (calm) host.classList.add('grown'); else once(host, .35, () => host.classList.add('grown'));
  return { filter: g => host.querySelectorAll('.stb-block').forEach(b => b.toggleAttribute('data-dim', g !== 'all' && b.dataset.group !== g)) };
}

/* ── Rolling digits ────────────────────────────────────────────────────────
   A strip of 0–9 behind a window that fades at the top and bottom. */
export function rollNumber(host) {
  let cols = [];
  return value => {
    const text = value.toLocaleString('en-US'); host.setAttribute('aria-label', text);
    if (cols.length !== text.length) {
      host.innerHTML = [...text].map(c => /\d/.test(c) ? '<span class="dig"><span>' + [...'0123456789'].map(d => `<i>${d}</i>`).join('') + '</span></span>' : `<span class="sep">${c}</span>`).join('');
      cols = [...host.children];
    }
    [...text].forEach((c, i) => { const strip = cols[i].firstElementChild; if (strip) strip.style.transform = `translateY(${-c * 1.3}em)`; });
  };
}

/* ── Dropdown ──────────────────────────────────────────────────────────────
   From Bencho's Assignees block: a list that unfolds from the corner of its pill, one pad that glides
   to the row under the pointer, and a tick that draws itself on the choice.
   Here the pill is the page's own <select>. It keeps its label, its value and the keyboard focus;
   only the list the browser would draw is replaced, so nothing has to be kept in step.
   One set of listeners serves every select, also those drawn later. Touch screens keep their own picker. */
export function dropdowns() {
  if (matchMedia('(pointer: coarse)').matches) return;
  const tick = '<svg class="dd-tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
  const mine = t => t instanceof HTMLSelectElement && !t.multiple && t.size <= 1 && !t.disabled;
  let now = null; // the open list: { select, card, pad, rows, at }

  const close = () => {
    if (!now) return;
    const { select, card } = now; now = null;
    select.classList.remove('dd-open'); select.removeAttribute('aria-expanded');
    card.classList.remove('in'); card.classList.add('out');
    setTimeout(() => card.remove(), calm ? 0 : 140);
  };
  const off = row => row.getAttribute('aria-disabled') === 'true';
  const aim = (i, { glide = true, see = false } = {}) => {
    const row = now.rows[i]; if (!row || off(row)) return;
    const { pad, card } = now;
    now.at = i;
    now.rows.forEach(r => r.classList.toggle('at', r === row));
    pad.style.transition = glide ? '' : 'none';
    pad.style.opacity = 1; pad.style.height = row.offsetHeight + 'px'; pad.style.transform = `translateY(${row.offsetTop}px)`;
    if (!glide) { pad.offsetHeight; pad.style.transition = ''; }
    if (see) { // keep the row inside the list without moving the page
      const top = row.offsetTop, bottom = top + row.offsetHeight + 12;
      if (top < card.scrollTop) card.scrollTop = top; else if (bottom > card.scrollTop + card.clientHeight) card.scrollTop = bottom - card.clientHeight;
    }
  };
  const step = by => {
    for (let i = now.at + by; i >= 0 && i < now.rows.length; i += by) if (!off(now.rows[i])) return aim(i, { see: true });
  };
  const choose = i => {
    const { select, rows } = now, row = rows[i]; if (!row || off(row)) return;
    rows.forEach(r => r.setAttribute('aria-selected', String(r === row)));
    const index = Number(row.dataset.i);
    if (select.selectedIndex !== index) {
      select.selectedIndex = index;
      select.dispatchEvent(new Event('input', { bubbles: true })); select.dispatchEvent(new Event('change', { bubbles: true }));
      if (!calm && select.isConnected) { select.classList.remove('dd-set'); select.offsetWidth; select.classList.add('dd-set'); }
    }
    setTimeout(close, calm ? 0 : 170); // long enough to see the tick land
  };
  const show = select => {
    close();
    const card = el('div', 'dd-card'), list = card.appendChild(el('div', 'dd-list')), pad = list.appendChild(el('span', 'dd-pad')), rows = [];
    card.setAttribute('role', 'listbox');
    card.setAttribute('aria-label', select.getAttribute('aria-label') || select.labels?.[0]?.firstChild?.textContent?.trim() || 'Options');
    const add = o => {
      if (o.hidden) return;
      const row = list.appendChild(el('div', 'dd-row', '<span></span>' + tick));
      row.firstChild.textContent = o.textContent;
      row.setAttribute('role', 'option'); row.setAttribute('aria-selected', String(o.selected)); row.dataset.i = o.index;
      if (o.disabled || o.parentElement.disabled) row.setAttribute('aria-disabled', 'true');
      row.style.setProperty('--i', Math.min(rows.length, 12)); rows.push(row);
    };
    for (const child of select.children) {
      if (child.tagName === 'OPTGROUP') { list.appendChild(el('div', 'dd-group')).textContent = child.label; [...child.children].forEach(add); }
      else if (child.tagName === 'OPTION') add(child);
    }
    if (!rows.length) return;
    document.body.appendChild(card);
    // under the pill, from its left corner; above it, or from its right corner, when that is where the room is
    const r = select.getBoundingClientRect(), gap = 6, below = innerHeight - r.bottom - 16, above = r.top - 16;
    const up = below < Math.min(card.scrollHeight, 220) && above > below;
    card.style.minWidth = r.width + 'px';
    card.style.maxHeight = Math.max(140, Math.min(360, up ? above : below)) + 'px';
    const end = r.left + card.offsetWidth > document.documentElement.clientWidth - 12;
    card.style.left = (end ? r.right - card.offsetWidth : r.left) + scrollX + 'px';
    card.style.top = (up ? r.top - gap - card.offsetHeight : r.bottom + gap) + scrollY + 'px';
    card.classList.toggle('up', up); card.classList.toggle('end', end);
    card.addEventListener('mousedown', e => e.preventDefault()); // the select keeps the focus
    card.addEventListener('pointermove', e => { const row = e.target.closest('.dd-row'); if (row && now && rows[now.at] !== row) aim(rows.indexOf(row)); });
    card.addEventListener('click', e => { const row = e.target.closest('.dd-row'); if (row && now) choose(rows.indexOf(row)); });
    now = { select, card, pad, rows, at: -1 };
    select.classList.add('dd-open'); select.setAttribute('aria-expanded', 'true');
    const chosen = rows.findIndex(row => row.getAttribute('aria-selected') === 'true');
    aim(chosen < 0 ? 0 : chosen, { glide: false });
    if (chosen > 0) card.scrollTop = rows[chosen].offsetTop - card.clientHeight / 2 + rows[chosen].offsetHeight / 2;
    card.offsetWidth; card.classList.add('in');
  };

  let typed = '', typedAt = 0;
  document.addEventListener('mousedown', e => {
    if (now && now.card.contains(e.target)) return;
    if (e.button === 0 && mine(e.target)) { e.preventDefault(); e.target.focus(); if (now?.select === e.target) close(); else show(e.target); }
    else close();
  }, true);
  document.addEventListener('keydown', e => {
    const select = e.target;
    if (!mine(select) || e.metaKey || e.ctrlKey) return;
    if (now && !now.select.isConnected) close();
    if (now?.select !== select) {
      if ([' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); show(select); }
      return;
    }
    const keys = { ArrowDown: () => step(1), ArrowUp: () => step(-1), Home: () => { now.at = -1; step(1); }, End: () => { now.at = now.rows.length; step(-1); }, Enter: () => choose(now.at), ' ': () => choose(now.at), Escape: close };
    if (e.key === 'Tab') return close();
    if (keys[e.key]) { e.preventDefault(); e.stopPropagation(); return keys[e.key](); }
    if (e.key.length === 1) { // type the first letters of an option
      e.preventDefault();
      typed = (e.timeStamp - typedAt > 700 ? '' : typed) + e.key.toLowerCase(); typedAt = e.timeStamp;
      const i = now.rows.findIndex(row => !off(row) && row.textContent.trim().toLowerCase().startsWith(typed));
      if (i >= 0) aim(i, { see: true });
    }
  }, true);
  document.addEventListener('focusout', e => { if (now?.select === e.target) close(); });
  addEventListener('resize', close);
}
