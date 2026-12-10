// Настоящий интерфейс лаунчера (renderer/) на настоящем ядре через хост — так он будет работать в WebView на телефоне.   node scripts/test-host-ui.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('host-ui: пропущено (нет Playwright)'); process.exit(0); }
const { start } = require('../../mobile/host/host.js');
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxui-')), www = path.join(__dirname, '../src/renderer');
  const h = await start({ dataDir: dir, version: '9.9.9', www });
  const b = await pw.chromium.launch({ args: ['--no-proxy-server'] }), ctx = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' });
  const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  assert.strictEqual((await fetch(`http://127.0.0.1:${h.port}/app/index.html`)).status, 403, 'без токена интерфейс не отдаётся');
  assert.strictEqual((await fetch(`http://127.0.0.1:${h.port}/app/..%2f..%2fpackage.json?t=${h.token}`)).status, 403, 'выход за папку www запрещён');
  await p.goto(`http://127.0.0.1:${h.port}/app/index.html?t=${h.token}`);
  await p.waitForSelector('#rail .nav', { timeout: 15000 });
  assert(await p.evaluate(() => document.documentElement.classList.contains('mob')), 'включилась мобильная раскладка');
  assert(await p.evaluate(() => typeof sa.call === 'function' && S.settings && typeof S.settings === 'object'), 'интерфейс получил состояние от настоящего ядра');
  const navs = await p.$$eval('#rail .nav', e => e.map(x => x.dataset.go).filter(Boolean)); for (const v of ['home', 'library', 'discover', 'settings']) assert(navs.includes(v), 'вкладка ' + v + ': ' + navs);
  await p.evaluate(() => go('settings')); await p.waitForTimeout(1500);
  assert(await p.evaluate(() => S.view === 'settings' && document.querySelector('#view').innerText.length > 50), 'экран настроек нарисован');
  // настройка из интерфейса доходит до ядра и сохраняется
  await p.evaluate(() => sa.call('settings:set', { notify: false })); assert.strictEqual(await p.evaluate(async () => (await sa.call('app:init')).settings.notify), false, 'настройка сохранилась в ядре');
  assert.deepStrictEqual(errs.filter(e => !/ResizeObserver/.test(e)), [], 'нет ошибок страницы');
  await b.close(); h.close(); console.log('host-ui OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
