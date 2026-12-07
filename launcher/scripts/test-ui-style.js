// Стиль интерфейса: вопрос при первом запуске, три набора эффектов, «упрощённый» ничего тяжёлого не рисует.   node scripts/test-ui-style.js
const assert = require('assert'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('ui-style: пропущено (нет Playwright)'); process.exit(0); }
const URL = '?', F = 'file://' + path.join(__dirname, '../preview/preview.html');
(async () => {
  const b = await pw.chromium.launch(), errs = [];
  const open = async q => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); await p.goto(F + q); await p.waitForTimeout(1600); return p; };
  const vis = p => p.evaluate(() => { const m = document.querySelector('#modal'); return !m.classList.contains('hide') ? m.innerText : ''; });
  // обычный пользователь (уже приветствован) — вопрос не задаём
  let p = await open('');
  assert.strictEqual(await vis(p), '', 'у существующего пользователя окна нет'); assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.style), 'new', 'по умолчанию стиль «новый»');
  const heapNew = await p.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0), canv = await p.evaluate(() => document.querySelectorAll('canvas').length);
  // настройки: три карточки, переключение
  await p.evaluate(() => { S.view = 'settings'; go('settings'); }); await p.waitForTimeout(600);
  assert.strictEqual(await p.locator('[data-ustyle]').count(), 3, 'в настройках три стиля');
  await p.locator('[data-ustyle=classic]').click(); await p.waitForTimeout(500);
  let s = await p.evaluate(() => ({ ...S.settings, run: VoxFX.debug().running, st: document.documentElement.dataset.style }));
  assert(s.uiStyle === 'classic' && s.anims === true && !s.fxFloat && !s.fxBg && !s.fxCube && !s.fxWx && !s.fxGlitch && !s.fxIntro && s.st === 'classic' && s.run === false, 'старый: без движущихся эффектов: ' + JSON.stringify(s));
  await p.locator('[data-ustyle=lite]').click(); await p.waitForTimeout(500);
  s = await p.evaluate(() => ({ ...S.settings, run: VoxFX.debug().running, bg: getComputedStyle(document.querySelector('#vx-bg')).display, cv: getComputedStyle(document.querySelector('#vx-cv')).display, an: getComputedStyle(document.querySelector('.rail .nav')).animationName, tr: getComputedStyle(document.querySelector('.btn')).transitionDuration }));
  assert(s.uiStyle === 'lite' && s.anims === false && s.run === false && s.bg === 'none' && s.cv === 'none' && s.an === 'none' && /^0s/.test(s.tr), 'упрощённый: всё выключено: ' + JSON.stringify(s));
  const heapLite = await p.evaluate(() => performance.memory ? performance.memory.usedJSHeapSize : 0);
  await p.locator('[data-ustyle=new]').click(); await p.waitForTimeout(700);
  s = await p.evaluate(() => ({ ...S.settings, run: VoxFX.debug().running }));
  assert(s.uiStyle === 'new' && s.anims && s.fxFloat && s.fxBg && s.fxCube && s.fxWx && s.fxGlitch && s.fxIntro && s.run === true, 'новый: все эффекты вернулись: ' + JSON.stringify(s));
  console.log('  JS-куча: новый ' + (heapNew / 1048576).toFixed(1) + ' МБ → упрощённый ' + (heapLite / 1048576).toFixed(1) + ' МБ; canvas на странице: ' + canv);
  await p.close();
  // первый запуск: сначала вопрос о стиле, потом приветствие
  p = await open('?welcome=1');
  let txt = await vis(p); assert(/Какой интерфейс|Which interface/i.test(txt) && await p.locator('[data-ustyle]').count() === 3, 'на первом запуске спрашиваем стиль: ' + txt.slice(0, 60));
  await p.locator('[data-ustyle=lite]').click(); await p.waitForTimeout(700);
  txt = await vis(p); assert(!/Какой интерфейс|Which interface/i.test(txt) && txt.length > 20, 'после выбора — приветствие: ' + txt.slice(0, 60));
  assert.strictEqual(await p.evaluate(() => S.settings.uiStyle), 'lite', 'выбор сохранён'); await p.close();
  p = await open('?welcome=1&style=classic'); txt = await vis(p); assert(!/Какой интерфейс|Which interface/i.test(txt) && txt.length > 20, 'стиль уже выбран — сразу приветствие'); await p.close();
  await b.close(); assert.deepStrictEqual(errs, [], errs.join('; ')); console.log('ui-style: ok');
})().catch(e => { console.error(e); process.exit(1); });
