// Разлом — только при возврате на экран, с которого пришли (A→B→A) или по кнопке «назад»; остальное — куб.   node scripts/test-rift-return.js
const assert = require('assert'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('rift-return: пропущено (нет Playwright)'); process.exit(0); }
const F = 'file://' + path.join(__dirname, '../preview/preview.html');
(async () => {
  const b = await pw.chromium.launch(), errs = [], p = await (await b.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
  p.on('pageerror', e => errs.push(e.message)); await p.goto(F + '?fx=1'); await p.waitForTimeout(600);
  const step = async (v, id) => { await p.evaluate(() => VoxFX.settle()); await p.evaluate(([v, id]) => go(v, id), [v, id]); await p.waitForTimeout(70); return p.evaluate(() => ({ view: S.view, rift: VoxFX.riftBusy, cube: VoxFX.busy })); };
  const kind = s => s.rift ? 'rift' : s.cube ? 'cube' : 'none';
  assert.strictEqual(await p.evaluate(() => S.view), "home");
  // главная → настройки (куб) → главная (разлом)
  assert.strictEqual(kind(await step('settings')), 'cube', 'главная → настройки: куб');
  assert.strictEqual(kind(await step('home')), 'rift', 'настройки → главная: возврат — разлом');
  // сборки → скины (куб) → сборки (разлом)
  assert.strictEqual(kind(await step('builds')), 'cube', 'главная → сборки: куб');
  assert.strictEqual(kind(await step('skins')), 'cube', 'сборки → скины: куб');
  assert.strictEqual(kind(await step('builds')), 'rift', 'скины → сборки: возврат — разлом');
  // сборки → скины → настройки → сборки: только куб
  assert.strictEqual(kind(await step('skins')), 'cube', 'сборки → скины: куб');
  assert.strictEqual(kind(await step('settings')), 'cube', 'скины → настройки: куб');
  assert.strictEqual(kind(await step('builds')), 'cube', 'настройки → сборки (не откуда только что пришли): куб');
  // после возврата история сдвигается: снова A→B→A даёт разлом, а «вперёд» — куб
  assert.strictEqual(kind(await step('discover')), 'cube', 'сборки → поиск: куб');
  assert.strictEqual(kind(await step('settings')), 'cube', 'поиск → настройки: куб');
  assert.strictEqual(kind(await step('discover')), 'rift', 'настройки → поиск: возврат — разлом');
  // кнопка «назад» — разлом всегда, как раньше
  await p.evaluate(() => VoxFX.settle()); await p.evaluate(() => { go('inst', S.instances[0].id); }); await p.waitForTimeout(1300); await p.evaluate(() => VoxFX.settle());
  await p.evaluate(() => document.querySelector('.back').click()); await p.waitForTimeout(70);
  assert.strictEqual(await p.evaluate(() => VoxFX.riftBusy), true, 'кнопка «назад» — разлом');
  // тот же экран — переход не запускается
  await p.evaluate(() => VoxFX.settle()); await p.evaluate(() => go('library')); await p.waitForTimeout(70);
  assert.strictEqual(await p.evaluate(() => !VoxFX.riftBusy && !VoxFX.busy), true, 'тот же экран — без анимации');
  assert.deepStrictEqual(errs, [], 'нет ошибок страницы'); await b.close(); console.log('rift-return OK');
})().catch(e => { console.error(e); process.exit(1); });
