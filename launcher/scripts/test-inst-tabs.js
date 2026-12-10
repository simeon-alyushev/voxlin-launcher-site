// В странице сборки вкладки «Ресурспаки» и «Шейдеры» видны и в простом, и в расширенном режиме.   node scripts/test-inst-tabs.js
const assert = require('assert'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('inst-tabs: пропущено (нет Playwright)'); process.exit(0); }
(async () => {
  const b = await pw.chromium.launch(), p = await (await b.newContext({ viewport: { width: 1100, height: 700 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '../preview/preview.html')); await p.waitForTimeout(600);
  for (const mode of ['simple', 'advanced']) {
    await p.evaluate(m => { S.settings.uiMode = m; go('inst', S.instances[0].id); }, mode); await p.waitForTimeout(1400);
    const tabs = await p.evaluate(() => [...document.querySelectorAll('[data-tab]')].map(e => e.dataset.tab));
    for (const need of ['mods', 'resourcepack', 'shader', 'settings']) assert(tabs.includes(need), mode + ': вкладка ' + need + ' на месте: ' + tabs);
    if (mode === 'simple') assert(!tabs.includes('logs') && !tabs.includes('worlds'), 'в простом режиме журналы и миры остаются скрытыми: ' + tabs);
    for (const tb of ['resourcepack', 'shader']) { await p.evaluate(x => document.querySelector(`[data-tab="${x}"]`).click(), tb); await p.waitForTimeout(500); assert(await p.evaluate(x => S.tab === x, tb), mode + ': вкладка ' + tb + ' открывается'); }
  }
  assert.deepStrictEqual(errs, [], 'нет ошибок страницы'); await b.close(); console.log('inst-tabs OK');
})().catch(e => { console.error(e); process.exit(1); });
