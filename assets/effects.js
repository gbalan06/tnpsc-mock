'use strict';
// Effects for the result card, drawn on a canvas behind the name and score.
// high: rockets and flower pots. mid: flower pots and two rockets. low: sparks rising from a lamp.
// It runs for a few seconds and stops. On slow phones it switches to fewer sparks and a coarser canvas. With "reduce motion" on, it paints one still picture.
function celebrate(cv, tier) {
  const g = cv.getContext('2d'), box = cv.parentElement;
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const COLORS = ['#ffd36b', '#ff7a9c', '#6fe3f2', '#8fabff', '#8ff0a4', '#ff9f5a'];
  const GOLD = ['#ffd36b', '#ffb347', '#fff1c2'];
  const G = 260;
  const PLAN = {
    high: { pots: 5, rockets: 6.4, gap: [.25, .55], finale: 5, embers: 0 },
    mid: { pots: 4.2, rockets: 0, gap: [0, 0], finale: 2, embers: 0 },
    low: { pots: 0, rockets: 0, gap: [0, 0], finale: 0, embers: 9 },
  }[tier];
  const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  let W = 0, H = 0, sparks = [], rockets = [], now = 0, last = 0, next = 0, finale = false, frames = 0, lite = false;

  function size() {
    const d = Math.min(lite ? 1 : 2, devicePixelRatio || 1);
    // Measure the card, never the canvas: an unstyled canvas would grow on every resize and push the result off the page.
    W = Math.min(box.clientWidth, 1600); H = Math.min(box.clientHeight, 900);
    cv.style.cssText += `;position:absolute;left:0;top:0;width:${W}px;height:${H}px;pointer-events:none`;
    cv.width = W * d; cv.height = H * d;
    g.setTransform(d, 0, 0, d, 0, 0); g.lineCap = 'round';
  }
  const spark = o => sparks.push({ age: 0, grav: 60, drag: 1.7, size: 2, sway: 0, ...o });

  function rocket() {
    const top = rnd(.12, .42) * H;
    rockets.push({ x: rnd(.12, .88) * W, y: H, vx: rnd(-22, 22), vy: -Math.sqrt(2 * G * (H - top)), c: pick(COLORS) });
  }
  function burst(x, y, c) {
    const n = lite ? 24 : W < 520 ? 44 : 64, reach = Math.min(W, H) * rnd(.75, 1.05), ring = Math.random() < .35, c2 = pick(COLORS);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rnd(-.06, .06), v = reach * (ring ? rnd(.92, 1) : rnd(.25, 1));
      spark({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.9, 1.6), c: i % 3 ? c : c2, size: rnd(1.5, 2.6) });
    }
  }
  function pot(x) {
    spark({ x: x + rnd(-3, 3), y: H, vx: rnd(-46, 46), vy: -Math.sqrt(2 * G * H * rnd(.3, .72)), life: rnd(.9, 1.5), c: pick(GOLD), grav: G, drag: .25, size: rnd(1.3, 2.3) });
  }
  function ember() {
    spark({ x: W / 2 + rnd(-.42, .42) * W, y: H + 4, vx: 0, vy: -rnd(28, 70), life: rnd(3, 5.5), c: pick(GOLD), grav: 0, drag: 0, size: rnd(1.6, 3), sway: rnd(8, 20) });
  }

  function emit(dt) {
    const chance = perSecond => { let n = perSecond * dt; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); return n; };
    if (now < PLAN.pots) for (const x of W < 520 ? [.05, .95] : [.1, .9]) for (let i = chance(lite ? 28 : 65); i--;) pot(x * W);
    if (now < PLAN.embers) for (let i = chance(11); i--;) ember();
    if (now < PLAN.rockets && now >= next) { rocket(); next = now + rnd(...PLAN.gap); }
    if (!finale && now >= Math.max(PLAN.rockets, tier === 'mid' ? 1.2 : 0)) { finale = true; for (let i = PLAN.finale; i--;) rocket(); }
  }
  function line(o, px, py, alpha, width) {
    g.globalAlpha = alpha; g.strokeStyle = o.c; g.lineWidth = width;
    g.beginPath(); g.moveTo(px, py); g.lineTo(o.x + .01, o.y); g.stroke();
  }
  function step(dt) {
    g.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(r => {
      const px = r.x, py = r.y;
      r.vy += G * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      if (r.vy > -25) { burst(r.x, r.y, r.c); return false; }
      line(r, px, py, .9, 2.4); return true;
    });
    sparks = sparks.filter(s => {
      const px = s.x, py = s.y, k = Math.exp(-s.drag * dt);
      s.age += dt;
      if (s.age >= s.life) return false;
      s.vx *= k; s.vy = s.vy * k + s.grav * dt;
      s.x += (s.vx + (s.sway ? Math.sin(s.age * 1.8 + s.life * 9) * s.sway : 0)) * dt; s.y += s.vy * dt;
      const f = 1 - s.age / s.life;
      line(s, px, py, s.sway ? Math.min(1, s.age * 2) * f : Math.min(1, f * 1.6), s.size); return true;
    });
    g.globalAlpha = 1;
  }
  function fade(dt) {
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = `rgba(0,0,0,${1 - Math.exp(-dt * (tier === 'low' ? 5 : 9))})`;
    g.fillRect(0, 0, W, H);
  }
  function picture() {
    sparks = [];
    if (tier === 'low') { for (let i = 26; i--;) ember(); sparks.forEach(s => { s.y = rnd(.1, 1) * H; s.age = 1; }); }
    else for (const [x, y] of tier === 'high' ? [[.2, .24], [.8, .2], [.5, .12]] : [[.15, .22], [.85, .22]]) burst(x * W, y * H, pick(COLORS));
    for (let i = 24; i--;) step(1 / 60);
  }

  const watch = new ResizeObserver(() => { size(); if (still) picture(); });
  size(); watch.observe(box);
  if (still) { cv.style.opacity = .6; return; }
  requestAnimationFrame(function frame(ms) {
    if (!cv.isConnected) return watch.disconnect();
    const dt = Math.min(.08, last ? (ms - last) / 1000 : .016);
    last = ms; now += dt;
    if (++frames === 14 && now / frames > .028) { lite = true; size(); }
    fade(dt); emit(dt); step(dt);
    const over = now > Math.max(PLAN.pots, PLAN.rockets, PLAN.embers) && finale && !sparks.length && !rockets.length;
    if (over) { g.clearRect(0, 0, W, H); cv.dataset.done = '1'; return watch.disconnect(); }
    requestAnimationFrame(frame);
  });
}
