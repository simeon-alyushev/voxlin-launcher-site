// Заставка «разлом → куб»: появляется в стиле «новый», рисует сцену, пропускается кликом, удаляется сама, не мешает интерфейсу.   node scripts/test-voxlin-intro.js
const assert = require('assert'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('intro: пропущено (нет Playwright)'); process.exit(0); }
const F = 'file://' + path.join(__dirname, '../preview/preview.html');
(async () => {
  const b = await pw.chromium.launch(), errs = [];
  const open = async (q, opt = {}) => { const ctx = await b.newContext({ viewport: { width: 1000, height: 640 }, ...opt }), p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(F + q); return p; };
  const has = p => p.evaluate(() => !!document.getElementById('vx-intro'));
  // 1) по умолчанию в тестовом макете заставки нет (иначе она мешала бы остальным тестам)
  let p = await open(''); await p.waitForTimeout(600); assert.strictEqual(await has(p), false, 'без включения заставки нет'); await p.close();
  // 2) включена: холст поверх всего, рисует, сам исчезает
  p = await open('?intro=1'); await p.waitForTimeout(250);
  assert.strictEqual(await has(p), true, 'заставка появилась');
  const st = await p.evaluate(() => { const c = document.getElementById('vx-intro'), r = c.getBoundingClientRect(), z = getComputedStyle(c).zIndex; return { w: r.width, h: r.height, z: +z, dup: document.querySelectorAll('#vx-intro').length }; });
  assert(st.w >= 999 && st.h >= 639 && st.z >= 9999 && st.dup === 1, 'холст на весь экран: ' + JSON.stringify(st));
  assert.strictEqual(await p.evaluate(() => VoxFX.intro(S.settings)), false, 'повторно не запускается');
  await p.waitForTimeout(1500);   // ~1.8 с: разлом раскрыт, летят звёзды, появляется куб — холст не пустой
  const shot = require('../src/main/core/png').decode(await p.screenshot()); let lit = 0; for (let i = 0; i < shot.data.length; i += 160) if (shot.data[i] + shot.data[i + 1] + shot.data[i + 2] > 90) lit++;   // холст с file:// «загрязнён», поэтому смотрим скриншот
  assert(lit > 200, 'на холсте нарисована сцена (не чёрный экран): ' + lit);
  await p.waitForTimeout(2900); assert.strictEqual(await has(p), false, 'после окончания холст удалён');
  const hit = await p.evaluate(() => { const n = document.querySelector('[data-go=library]'), r = n.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === n || n.contains(e)); });
  assert(hit, 'ничто не перекрывает интерфейс после заставки'); await p.evaluate(() => document.querySelector('[data-go=library]').click()); await p.waitForTimeout(500);
  assert.strictEqual(await p.evaluate(() => S.view), 'library', 'интерфейс кликабелен'); await p.close();
  // 3) пропуск кликом
  p = await open('?intro=1'); await p.waitForTimeout(700); assert.strictEqual(await has(p), true);
  await p.mouse.click(500, 300); await p.waitForTimeout(700); assert.strictEqual(await has(p), false, 'клик пропускает заставку'); await p.close();
  // 4) пропуск клавишей
  p = await open('?intro=1'); await p.waitForTimeout(500); await p.keyboard.press('Space'); await p.waitForTimeout(700); assert.strictEqual(await has(p), false, 'клавиша пропускает заставку'); await p.close();
  // 5) не показывается в «старом»/«упрощённом», при выключенном пункте, при «уменьшить движение»
  for (const q of ['?intro=1&style=classic', '?intro=1&style=lite']) { p = await open(q); await p.waitForTimeout(500); assert.strictEqual(await has(p), false, 'нет заставки: ' + q); await p.close(); }
  p = await open('?intro=1', { reducedMotion: 'reduce' }); await p.waitForTimeout(500); assert.strictEqual(await has(p), false, 'при «уменьшить движение» заставки нет'); await p.close();
  p = await open(''); await p.waitForTimeout(600); const off = await p.evaluate(() => { S.settings.fxIntro = false; const a = VoxFX.intro(S.settings); S.settings.fxIntro = true; S.settings.anims = false; const b2 = VoxFX.intro(S.settings); return [a, b2]; }); assert.deepStrictEqual(off, [false, false], 'выключатели работают'); await p.close();
  await b.close(); assert.deepStrictEqual(errs, [], errs.join('; ')); console.log('intro: ok');
})().catch(e => { console.error(e); process.exit(1); });
