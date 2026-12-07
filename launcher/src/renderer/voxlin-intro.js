'use strict';
/* Voxlin — заставка при запуске: в тёмном экране раскрывается разлом, камера влетает в него, навстречу выплывает куб,
 * раскрывается — и мы в лаунчере. Один canvas поверх всего (≈3.5 с), клик или клавиша — пропустить.
 * Работает только в стиле «новый» (theme voxlin, anims и fxIntro включены, без prefers-reduced-motion). По завершении canvas удаляется целиком. */
VoxFX.intro = function (s) {
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (rm || !s || s.anims === false || s.fxIntro === false || (s.uiStyle && s.uiStyle !== 'new') || s.theme !== 'voxlin' || document.getElementById('vx-intro')) return false;
  const DUR = 3600, cv = document.createElement('canvas'); cv.id = 'vx-intro';
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:99999;background:#05030c;cursor:pointer';
  document.body.append(cv);
  const dpr = Math.min(1.5, devicePixelRatio || 1), W = cv.width = Math.round(innerWidth * dpr), H = cv.height = Math.round(innerHeight * dpr), c = cv.getContext('2d'), cx = W / 2, cy = H / 2, M = Math.min(W, H);
  const img = new Image(); img.src = 'img/rift.jpg';
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = x => 1 - Math.pow(1 - clamp(x), 3), seg = (t, a, b) => clamp((t - a) / (b - a));
  // шум для рваных краёв разлома: фиксированный набор, чтобы край не «дрожал» случайно
  const N = Array.from({ length: 40 }, (_, i) => Math.sin(i * 12.9898) * 43758.5453 % 1), nz = i => N[((i % 40) + 40) % 40];
  const rift = (t, grow) => {   // рваная вертикальная трещина шириной grow (px), на всю высоту экрана
    const n = 26, L = [], R = [];
    for (let i = 0; i <= n; i++) {
      const y = cy - H * .62 + (H * 1.24) * i / n, taper = Math.sin(Math.PI * clamp(i / n)) ** .6, w = grow * taper * (.55 + .45 * Math.abs(nz(i * 3 + 1))), j = (nz(i * 5) - .5) * M * .05 * clamp(grow / (M * .2));
      L.push([cx - w + j, y]); R.push([cx + w + j, y]);
    }
    return [...L, ...R.reverse()];
  };
  const path = pts => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); };
  const cover = (zoom, alpha) => {   // картинка разлома «на весь экран» с масштабом (камера влетает)
    if (!img.complete || !img.naturalWidth) { const g = c.createRadialGradient(cx, cy, 0, cx, cy, M); g.addColorStop(0, '#7a2cd6'); g.addColorStop(1, '#0a0418'); c.fillStyle = g; c.globalAlpha = alpha; c.fillRect(0, 0, W, H); c.globalAlpha = 1; return; }
    const k = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom; c.globalAlpha = alpha; c.drawImage(img, cx - img.naturalWidth * k / 2, cy - img.naturalHeight * k / 2, img.naturalWidth * k, img.naturalHeight * k); c.globalAlpha = 1;
  };
  // куб: вершины ±1, поворот, перспектива; грани разлетаются вдоль нормалей при раскрытии
  const F = [[[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]], [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
    [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]];
  const cube = (t, size, open) => {
    const ay = t * 2.4, ax = .5 + t * .9, cyv = Math.cos(ay), syv = Math.sin(ay), cxv = Math.cos(ax), sxv = Math.sin(ax), f = M * 1.6;
    const rot = ([x, y, z]) => { const x1 = x * cyv + z * syv, z1 = -x * syv + z * cyv, y1 = y * cxv - z1 * sxv, z2 = y * sxv + z1 * cxv; return [x1, y1, z2]; };
    const faces = F.map(([n, vs]) => {
      const off = open * 3.4, sc = 1 - open * .25, pts = vs.map(v => rot([v[0] * sc + n[0] * off, v[1] * sc + n[1] * off, v[2] * sc + n[2] * off]).map(q => q * size));
      const z = pts.reduce((a, p) => a + p[2], 0) / 4, pr = pts.map(p => { const k = f / (f + p[2] + size * 2.2); return [cx + p[0] * k, cy + p[1] * k]; }); return { z, pr, n: rot(n) };
    }).sort((a, b) => b.z - a.z);
    for (const q of faces) {
      path(q.pr); const lit = .35 + .65 * clamp((-q.n[2] + 1) / 2), g = c.createLinearGradient(q.pr[0][0], q.pr[0][1], q.pr[2][0], q.pr[2][1]);
      g.addColorStop(0, `rgba(${Math.round(80 + 100 * lit)},${Math.round(30 + 50 * lit)},${Math.round(150 + 100 * lit)},${.9 - open * .6})`); g.addColorStop(1, `rgba(24,8,56,${.9 - open * .6})`);
      c.fillStyle = g; c.fill(); c.lineWidth = Math.max(2, M / 220); c.strokeStyle = `rgba(214,170,255,${.95 - open * .5})`; c.shadowColor = '#a855f7'; c.shadowBlur = M / 40; c.stroke(); c.shadowBlur = 0;
      // сетка 3×3 на грани — «кубики» внутри куба
      c.lineWidth = 1; c.strokeStyle = `rgba(214,170,255,${.28 - open * .2})`; const [a, b2, , d] = q.pr;
      for (let i = 1; i < 3; i++) { const u = i / 3; c.beginPath(); c.moveTo(a[0] + (b2[0] - a[0]) * u, a[1] + (b2[1] - a[1]) * u); c.lineTo(d[0] + (q.pr[2][0] - d[0]) * u, d[1] + (q.pr[2][1] - d[1]) * u); c.moveTo(a[0] + (d[0] - a[0]) * u, a[1] + (d[1] - a[1]) * u); c.lineTo(b2[0] + (q.pr[2][0] - b2[0]) * u, b2[1] + (q.pr[2][1] - b2[1]) * u); c.stroke(); }
    }
  };
  const stars = Array.from({ length: 90 }, (_, i) => ({ a: nz(i * 7) * 6.283 + i, r: .05 + Math.abs(nz(i * 11)) * .9, l: .2 + Math.abs(nz(i * 13)) }));
  let t0 = performance.now(), skipAt = 0, raf = 0, gone = false;
  const done = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); removeEventListener('keydown', skip, true); cv.remove(); };
  const skip = () => { if (!skipAt) skipAt = performance.now(); };
  cv.addEventListener('pointerdown', skip); addEventListener('keydown', skip, true);
  const frame = now => {
    if (gone) return; const el = now - t0, t = el / 1000; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H);
    c.fillStyle = '#05030c'; c.fillRect(0, 0, W, H);
    const open = seg(t, 2.55, 3.15), fly = seg(t, .85, 2.2), grow = ease(seg(t, .1, 1.55)) * M * .62 + ease(seg(t, 1.2, 2.1)) * W;
    // 1) разлом раскрывается, внутри — тот самый фон; 2) камера влетает (зум растёт, летят звёзды)
    c.save(); path(rift(t, grow)); c.shadowColor = '#c084fc'; c.shadowBlur = M / 18; c.lineWidth = Math.max(2, M / 260); c.strokeStyle = 'rgba(233,213,255,.9)'; c.stroke(); c.shadowBlur = 0; c.clip();
    cover(1 + ease(fly) * 2.6, 1); c.restore();
    if (fly > 0) { c.save(); c.globalAlpha = .55 * Math.sin(Math.PI * clamp(fly)); c.strokeStyle = '#e9d5ff'; c.lineWidth = Math.max(1, M / 600);
      for (const s2 of stars) { const p = ease(fly) * 1.4 * (.3 + s2.r), r0 = M * s2.r * (.2 + p * 1.2), r1 = r0 + M * .12 * s2.l * p; c.beginPath(); c.moveTo(cx + Math.cos(s2.a) * r0, cy + Math.sin(s2.a) * r0); c.lineTo(cx + Math.cos(s2.a) * r1, cy + Math.sin(s2.a) * r1); c.stroke(); } c.restore(); }
    // 3) куб выплывает из глубины и вращается
    const cs = seg(t, 1.5, 2.55); if (cs > 0) { c.save(); cube(t, M * (.02 + .17 * ease(cs)), open); c.restore(); }
    // 4) вспышка изнутри куба и «дыра» в заставке, через которую видно лаунчер
    if (open > 0) { c.save(); const g = c.createRadialGradient(cx, cy, 0, cx, cy, M * (.1 + open * 1.2)); g.addColorStop(0, `rgba(255,245,255,${.95 * (1 - open * .5)})`); g.addColorStop(.35, `rgba(192,132,252,${.6 * (1 - open)})`); g.addColorStop(1, 'rgba(168,85,247,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.restore(); }
    // общее растворение к концу (и быстрое — при пропуске)
    const fadeOut = skipAt ? clamp((now - skipAt) / 380) : seg(t, 3.0, 3.6);
    if (fadeOut > 0) { cv.style.opacity = String(1 - fadeOut); cv.style.background = 'transparent'; }
    else cv.style.background = '#05030c';
    if (open > 0.15) cv.style.background = 'transparent';   // дальше фон заставки рисуется самим холстом, лаунчер проступает через вспышку
    if (fadeOut >= 1 || el > DUR + 200) return done();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame); setTimeout(done, DUR + 1500);   // страховка: заставка не может зависнуть
  return true;
};
