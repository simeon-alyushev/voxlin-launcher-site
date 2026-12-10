// Кнопка «Назад» Android: окно закрывается первым, потом возврат на прошлый экран, на главной → false (оболочка свернёт приложение).   node scripts/test-android-back.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('android-back: пропущено (нет Playwright)'); process.exit(0); }
const { start } = require('../../mobile/host/host.js');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxback-')), www = path.join(__dirname, '../src/renderer');
  const h = await start({ dataDir: dir, version: '9.9.9', www });
  const b = await pw.chromium.launch({ args: ['--no-proxy-server'] }), ctx = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${h.port}/app/index.html?t=${h.token}`); await p.waitForSelector('#rail .nav', { timeout: 15000 });
  const back = () => p.evaluate(() => window.VoxlinBack()), view = () => p.evaluate(() => S.view);
  // при первом запуске открыт диалог выбора интерфейса — «назад» сначала закрывает его
  for (let i = 0; i < 3 && await p.evaluate(() => !document.getElementById('modal').classList.contains('hide')); i++) { assert.strictEqual(await back(), true, 'окно закрывается'); await p.waitForTimeout(600); }
  assert.strictEqual(await back(), false, 'на стартовом экране назад не перехватывается');
  await p.evaluate(() => go('settings')); await p.waitForTimeout(1200);
  await p.evaluate(() => go('discover')); await p.waitForTimeout(1200);
  assert.strictEqual(await view(), 'discover');
  assert.strictEqual(await back(), true); await p.waitForTimeout(1200); assert.strictEqual(await view(), 'settings', 'назад → прошлый экран');
  assert.strictEqual(await back(), true); await p.waitForTimeout(1200); const v = await view(); assert(v !== 'settings', 'назад → ещё на шаг: ' + v);
  assert.strictEqual(await back(), false, 'дошли до начала — приложение сворачивается');
  // окно закрывается раньше, чем уходит экран
  await p.evaluate(() => go('settings')); await p.waitForTimeout(1200);
  await p.evaluate(() => { const m = document.getElementById('modal'); m.classList.remove('hide'); m.innerHTML = '<div class="box">x</div>'; });
  assert.strictEqual(await back(), true); assert.strictEqual(await view(), 'settings', 'первое «назад» закрыло окно, экран остался');
  assert.deepStrictEqual(errs.filter(e => !/ResizeObserver/.test(e)), [], 'нет ошибок страницы');
  await b.close(); h.close(); console.log('android-back OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
