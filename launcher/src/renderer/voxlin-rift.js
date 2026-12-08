'use strict';
/* Voxlin — «Rift Return»: переход при возврате назад / выходе из страницы сборки.
 * Текущая страница затемняется и втягивается в разлом, который растёт от краёв экрана; в «пустоте» страница подменяется,
 * разлом схлопывается угловатым рывком, под ним уже новая страница. Рисуется отдельным canvas с pointer-events:none —
 * интерфейс не блокируется; повторный клик доигрывает переход мгновенно. Куб навигации и смена погоды не затронуты.
 * VoxFX.rift(swap, { dur }) — dur по умолчанию 850 мс (допустимо 400…1400). Выключается настройкой fxRift и «меньше движения». */
(() => {
  const html = document.documentElement, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, eIn = t => t * t, eOut = t => 1 - Math.pow(1 - t, 3);
  let cv = null, cur = null;

  const surface = () => {
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'vx-rift'; document.body.append(cv); }
    cv.width = innerWidth; cv.height = innerHeight; cv.style.display = 'block'; return cv.getContext('2d');
  };
  // Неровный контур: угол → радиус. Шум из нескольких синусов + «изломы» через один луч, так что форма не круглая и не симметричная.
  function shape(n) {
    const ph = [rnd(0, 6.28), rnd(0, 6.28), rnd(0, 6.28)], sp = Array.from({ length: n }, (_, i) => (i % 2 ? 1 : -1) * rnd(.02, .16) * (Math.random() < .25 ? 2.2 : 1));
    return (R, wob, t) => Array.from({ length: n }, (_, i) => {
      const a = i / n * 6.2832, k = 1 + .16 * Math.sin(a * 2 + ph[0] + t * 1.3) + .1 * Math.sin(a * 3 + ph[1] - t * 1.7) + .06 * Math.sin(a * 5 + ph[2] + t * 2.1) + sp[i] * wob;
      return [Math.cos(a) * R * k * 1.28, Math.sin(a) * R * k];                 // чуть шире, чем выше — под пропорции экрана
    });
  }
  const trace = (g, pts, ox, oy) => { pts.forEach((p, i) => i ? g.lineTo(ox + p[0], oy + p[1]) : g.moveTo(ox + p[0], oy + p[1])); g.closePath(); };

  function rift(swap, o = {}) {
    if (VoxFX.settle) VoxFX.settle();
    const view = document.getElementById('view');
    if (!view || !VoxFX.on('fxRift')) return swap();
    const D = clamp(o.dur || 850, 400, 1400), W = innerWidth, H = innerHeight, mx = W / 2, my = H / 2, diag = Math.hypot(W, H) / 2;
    const g = surface(), contour = shape(26), vr = view.getBoundingClientRect(), pull = [mx - (vr.left + vr.width / 2), my - (vr.top + vr.height / 2)];
    const frags = Array.from({ length: 46 }, () => { const a = rnd(0, 6.28), r = diag * rnd(.55, 1.05); return { a, r, s: rnd(3, 11), rot: rnd(0, 6.28), w: rnd(-6, 6), t0: rnd(.05, .5), sp: rnd(.5, 1.1), tri: Math.random() < .6 }; });
    const puffs = Array.from({ length: 7 }, () => ({ a: rnd(0, 6.28), r: rnd(.2, .8), s: rnd(.25, .5), w: rnd(-.6, .6) }));
    let swapped = false;
    const doSwap = () => { if (swapped) return; swapped = true; swap(); };
    const T = { A: .2, B: .5, C: .62, E: 1 };                 // A: темнеет и появляется разлом · B: втягивание · C: пустота и подмена · C..E: схлопывание
    const t0 = performance.now(); let raf = 0, stopped = false;
    const clearView = () => { for (const p of ['transform', 'filter', 'opacity', 'transformOrigin', 'willChange']) view.style[p] = ''; };
    const finish = () => { if (stopped) return; stopped = true; cancelAnimationFrame(raf); doSwap(); clearView(); cv.style.display = 'none'; g.clearRect(0, 0, W, H); if (cur === t) cur = null; };
    const t = { stop: finish }; cur = t;
    view.style.willChange = 'transform,filter,opacity'; view.style.transformOrigin = '50% 50%';

    const frame = now => {
      if (stopped) return;
      const p = clamp((now - t0) / D, 0, 1), sec = (now - t0) / 1000;
      g.clearRect(0, 0, W, H);
      // ---- страница: сначала втягивается (уменьшается к центру разлома, чуть закручивается, мутнеет), потом — новая проявляется ----
      if (p < T.C) {
        const q = eIn(clamp((p - .08) / (T.C - .08), 0, 1)), j = p > T.B && p < T.C ? (Math.random() - .5) * 10 * ((p - T.B) / (T.C - T.B)) : 0;
        view.style.transform = `perspective(900px) translate(${pull[0] * q + j}px,${pull[1] * q}px) scale(${1 - .88 * q}) rotateY(${-16 * q}deg) rotateZ(${-5 * q}deg)`;
        view.style.filter = `blur(${(q * 7).toFixed(1)}px) brightness(${(1 - .55 * q).toFixed(2)})`; view.style.opacity = String(1 - .5 * q);
      } else {
        doSwap();
        const q = eOut(clamp((p - T.C) / (T.E - T.C), 0, 1));
        view.style.transform = `scale(${1.05 - .05 * q})`; view.style.filter = `blur(${((1 - q) * 5).toFixed(1)}px) brightness(${(.6 + .4 * q).toFixed(2)})`; view.style.opacity = String(q);
      }
      // ---- разлом ----
      const open = p < T.C ? eIn(clamp(p / T.C, 0, 1)) : 1;                                      // 0 → 1: пустота наступает от краёв
      g.save();
      if (p < T.C) {
        const R = diag * 1.12 * (1 - .96 * open), win = contour(R, 1, sec);                       // «окно» с живой страницей сжимается
        g.beginPath(); g.rect(-20, -20, W + 40, H + 40); trace(g, win, mx, my);
        const bg = g.createRadialGradient(mx, my, R * .4, mx, my, diag * 1.1); bg.addColorStop(0, 'rgba(10,3,24,.96)'); bg.addColorStop(1, 'rgba(0,0,0,1)');
        g.fillStyle = bg; g.globalAlpha = clamp(p / .12, 0, 1) * .98; g.fill('evenodd'); g.globalAlpha = 1;
        g.save(); g.beginPath(); g.rect(-20, -20, W + 40, H + 40); trace(g, win, mx, my); g.clip('evenodd'); smoke(g, sec, open, mx, my, diag, puffs); g.restore();
        g.beginPath(); trace(g, win, mx, my); g.strokeStyle = `rgba(165,95,255,${.5 * clamp(p / .15, 0, 1)})`; g.lineWidth = 2; g.shadowColor = 'rgba(140,70,255,.9)'; g.shadowBlur = 18; g.stroke(); g.shadowBlur = 0;
        cracks(g, win, mx, my, open, diag);
      } else {
        const c = clamp((p - T.C) / (T.E - T.C), 0, 1), R = diag * 1.15 * (1 - eIn(c)), win = contour(R, 2.5, sec + c * 4);
        const squash = 1 - .7 * eIn(c);                                                              // схлопывание в узкую щель
        g.translate(mx, my); g.transform(1 - .5 * eIn(c), 0, .45 * Math.sin(c * 11) * (1 - c), squash, 0, 0); g.translate(-mx, -my);   // угловатый рывок и перекос
        g.beginPath(); trace(g, win, mx, my); g.fillStyle = 'rgba(0,0,0,.985)'; g.fill();
        g.save(); g.clip(); smoke(g, sec, 1 - c * .5, mx, my, diag, puffs); g.restore();
        g.strokeStyle = `rgba(185,120,255,${.75 * (1 - c * .5)})`; g.lineWidth = 2.4; g.shadowColor = 'rgba(150,80,255,1)'; g.shadowBlur = 22; g.stroke(); g.shadowBlur = 0;
      }
      g.restore();
      // ---- обломки: геометрические осколки летят к разлому ----
      for (const f of frags) {
        const k = clamp((p - f.t0) / (.62 - f.t0) * f.sp, 0, 1); if (k <= 0 || p > .78) continue;
        const rr = f.r * (1 - eIn(k)), x = mx + Math.cos(f.a + k * 1.2) * rr * 1.2, y = my + Math.sin(f.a + k * 1.2) * rr, al = Math.sin(k * Math.PI) * .75, s = f.s * (1 - .5 * k), rot = f.rot + f.w * k;
        g.save(); g.translate(x, y); g.rotate(rot); g.globalAlpha = al; g.beginPath();
        if (f.tri) { g.moveTo(0, -s); g.lineTo(s, s * .8); g.lineTo(-s, s * .8); g.closePath(); } else g.rect(-s / 2, -s / 2, s, s);
        g.fillStyle = 'rgba(14,6,30,.9)'; g.fill(); g.strokeStyle = 'rgba(190,130,255,.9)'; g.lineWidth = 1; g.stroke(); g.restore();
      }
      // ---- помехи в момент исчезновения (только внутри перехода, с него и снимаются) ----
      if (p > T.B - .06 && p < T.C + .1) {
        const gi = 1 - Math.abs(p - (T.B + .03)) / .16; if (gi > 0) for (let n = 0, m = Math.round(gi * 6 * Math.random()); n < m; n++) {
          const y = Math.random() * H, h = rnd(2, 20); g.globalCompositeOperation = 'screen'; g.fillStyle = Math.random() < .6 ? `rgba(140,60,255,${.16 * gi})` : `rgba(40,200,255,${.1 * gi})`; g.fillRect(rnd(-30, 30), y, W, h); g.globalCompositeOperation = 'source-over';
        }
      }
      // ---- общее затемнение в начале и тёмная виньетка: слишком ярко не бывает ----
      if (p < .25) { g.fillStyle = `rgba(0,0,0,${.3 * eOut(p / .25)})`; g.fillRect(0, 0, W, H); }
      if (p < 1) raf = requestAnimationFrame(frame); else finish();
    };
    raf = requestAnimationFrame(frame);
  }
  // дым: мягкие фиолетовые облака, медленно дрейфуют внутри пустоты
  function smoke(g, sec, amt, mx, my, diag, puffs) {
    for (const f of puffs) {
      const a = f.a + sec * f.w, r = diag * f.s * (.8 + .4 * Math.sin(sec * 1.7 + f.a)), x = mx + Math.cos(a) * diag * f.r * .7, y = my + Math.sin(a) * diag * f.r * .5;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(95,40,170,${.2 * amt})`); gr.addColorStop(1, 'rgba(40,10,90,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // трещины: ломаные линии от кромки разлома наружу
  function cracks(g, win, mx, my, open, diag) {
    g.strokeStyle = `rgba(150,80,255,${.45 * (1 - open * .4)})`; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < win.length; i += 3) { const [x, y] = win[i], d = Math.hypot(x, y) || 1, L = 30 + 90 * ((i * 37) % 7) / 7; g.moveTo(mx + x, my + y); g.lineTo(mx + x + x / d * L * .5 + (i % 2 ? 9 : -9), my + y + y / d * L * .5); g.lineTo(mx + x + x / d * L, my + y + y / d * L); }
    g.stroke();
  }
  Object.assign(VoxFX, { rift, riftStop() { if (cur) cur.stop(); } });
  Object.defineProperty(VoxFX, 'riftBusy', { get: () => !!cur, configurable: true });
})();
