// 3D-превью скина: плащ висит на спине от плеч, не влезает в тело и не торчит над плечами.   node scripts/test-cape.js
const assert = require('assert'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('cape: пропущено (нет Playwright)'); process.exit(0); }
const F = 'file://' + path.join(__dirname, '../preview/preview.html');
(async () => {
  const b = await pw.chromium.launch(), ctx = await b.newContext({ viewport: { width: 900, height: 700 } }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(F); await p.waitForTimeout(500);
  const geo = await p.evaluate(async () => {
    const png = (w, h, col) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, w, h); return c.toDataURL(); };
    const out = {}; 
    for (const [name, cw, ch] of [['v64', 64, 32], ['hd', 128, 64], ['of', 22, 17]]) {
      const el = document.createElement('div'); el.className = 'sk3d'; el.style.cssText = 'position:fixed;left:0;top:0;width:300px;height:320px;'; document.body.appendChild(el);
      skin3d(el, png(64, 64, '#3a7'), false, { cape: png(cw, ch, '#c33'), rx: 0, ry: 180, pose: 'idle' });
      await new Promise(r => setTimeout(r, 300));
      const faces = [...el.querySelectorAll('.p')]; const cape = faces.find(f => f.style.transformOrigin && f.style.transformOrigin.indexOf('-') >= 0);
      out[name] = { has: !!cape, origin: cape && cape.style.transformOrigin, tr: cape && cape.style.transform, n: faces.length };
      el.remove();
    }
    return out;
  });
  for (const k of ['v64', 'hd', 'of']) {
    const g = geo[k]; assert(g.has, k + ': плащ добавлен и подвешен за верхний край: ' + JSON.stringify(g));
    assert(/-8\*?\d*/.test(g.origin) || parseFloat(g.origin.split(' ')[1]) === -64, k + ': верх плаща на -8 клеток (при U=8 это -64px): ' + g.origin);
    assert(/rotateX\(6deg\)/.test(g.tr) && !/rotateX\(-/.test(g.tr), k + ': нижний край отведён назад: ' + g.tr);
    assert(/translate3d\(0px, 0px, 0\)|translate3d\(0px,\s*0px,\s*0px\)/.test(g.tr), k + ': центр плаща на уровне центра торса (верх у плеч): ' + g.tr);
  }
  assert.deepStrictEqual(errs, [], 'нет ошибок страницы'); await b.close(); console.log('cape OK');
})().catch(e => { console.error(e); process.exit(1); });
