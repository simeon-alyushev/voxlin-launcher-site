// «Rift Return»: возврат назад / выход из сборки идёт через разлом; остальные переходы — куб; история и состояние целы; интерфейс не блокируется.
const assert = require('assert'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('rift: пропущено (нет Playwright)'); process.exit(0); }
const F = 'file://' + path.join(__dirname, '../preview/preview.html');
(async () => {
  const b = await pw.chromium.launch(), errs = [];
  const open = async q => { const ctx = await b.newContext({ viewport: { width: 1000, height: 640 } }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(F + q); await p.waitForTimeout(700); return p; };
  const enterInst = async p => { await p.evaluate(() => { VoxFX.settle(); go('inst', S.instances[0].id); }); await p.waitForFunction(() => !VoxFX.busy && !!document.querySelector('.back'), null, { timeout: 6000 }); };
  const st = p => p.evaluate(() => ({ view: S.view, rift: VoxFX.riftBusy, cube: VoxFX.busy, back: !!document.querySelector('.back'), cv: (document.getElementById('vx-rift') || {}).style && document.getElementById('vx-rift').style.display, vt: document.getElementById('view').style.transform, hide: document.documentElement.classList.contains('vx-hide'), gl: document.documentElement.classList.contains('vx-gl'), hud: !!document.getElementById('vx-hud') }));
  const clickBack = p => p.evaluate(() => document.querySelector('.back').click());

  // 1) возврат из сборки: разлом идёт, потом страница подменена, всё вычищено
  let p = await open('?fx=1'); await enterInst(p);
  const t0 = Date.now(); await clickBack(p); await p.waitForTimeout(60);
  let s = await st(p); assert.strictEqual(s.rift, true, 'разлом идёт'); assert.strictEqual(s.cube, false, 'куб не запускается'); assert.strictEqual(s.view, 'library', 'состояние навигации сразу новое'); assert.strictEqual(s.cv, 'block');
  assert.strictEqual(s.gl || s.hud, false, 'погодный переход не затронут');
  await p.waitForTimeout(300); s = await st(p); assert(s.vt.includes('scale'), 'страница втягивается: ' + s.vt); assert.strictEqual(s.back, true, 'старая страница ещё на месте до подмены');
  const px = await p.evaluate(() => { const c = document.getElementById('vx-rift'), g = c.getContext('2d'), d = g.getImageData(4, 4, 1, 1).data, e = g.getImageData(c.width - 5, c.height - 5, 1, 1).data; return [...d, ...e]; });
  assert(px[3] > 200 && px[7] > 200 && Math.max(px[0], px[1], px[2], px[4], px[5], px[6]) < 40, 'углы экрана — тёмная пустота разлома: ' + px);
  assert(await p.evaluate(() => { const e = document.elementFromPoint(500, 320); return e && e.id !== 'vx-rift'; }), 'холст не перехватывает клики');
  await p.waitForFunction(() => !VoxFX.riftBusy, null, { timeout: 3000 }); const dur = Date.now() - t0;
  s = await st(p); assert(dur > 600 && dur < 1500, 'длительность ' + dur); assert.deepStrictEqual([s.cv, s.vt, s.hide, s.back, s.view], ['none', '', false, false, 'library'], 'после перехода всё чисто, страница — библиотека');
  assert(await p.evaluate(() => document.getElementById('view').style.opacity === '' && document.getElementById('view').style.filter === ''), 'стили страницы сняты');
  // 2) обычная навигация — по-прежнему куб, не разлом
  await p.evaluate(() => document.querySelector('[data-go="discover"]').click()); await p.waitForTimeout(80); s = await st(p); assert.strictEqual(s.cube, true, 'обычный переход — куб'); assert.strictEqual(s.rift, false);
  await p.close();
  // 3) повторное действие посреди разлома доигрывает его сразу
  p = await open('?fx=1'); await enterInst(p); await clickBack(p); await p.waitForTimeout(200); await p.evaluate(() => go('home')); await p.waitForTimeout(50);
  s = await st(p); assert.strictEqual(s.rift, false, 'разлом доигран'); assert.strictEqual(s.vt, '', 'страница не осталась перекошенной'); assert.strictEqual(s.view, 'home'); await p.close();
  // 4) выключено (настройка / стиль «упрощённый») — мгновенная подмена
  p = await open('?fx=1'); await enterInst(p); await p.evaluate(() => { S.settings.fxRift = false; VoxFX.configure && VoxFX.configure(S.settings); });
  await clickBack(p); await p.waitForTimeout(40); s = await st(p); assert.deepStrictEqual([s.rift, s.back, s.view], [false, false, 'library'], 'без эффекта подмена сразу'); await p.close();
  // 5) переключатель есть в настройках; пресеты: new — вкл, classic/lite — выкл
  p = await open('?fx=1'); await p.evaluate(() => setStyle('classic')); await p.waitForTimeout(400); const cls = await p.evaluate(() => S.settings.fxRift); assert.strictEqual(cls, false, 'classic: разлом выключен'); await p.close();
  p = await open('?fx=1'); await p.evaluate(() => go('settings')); await p.waitForTimeout(1800); assert(await p.evaluate(() => /fxRift|Rift on return/.test(document.getElementById('view').innerHTML)), 'переключатель в настройках'); await p.close();
  assert.deepStrictEqual(errs, [], 'ошибок JS нет'); await b.close(); console.log('rift OK');
})().catch(e => { console.error(e); process.exit(1); });
