// Язык по умолчанию: сохранённый выбор → язык браузера/системы → английский (сайт и лаунчер).   node scripts/test-lang-default.js
const assert = require('assert'), path = require('path');
let pw; try { pw = require('playwright'); } catch (_) { console.log('lang-default: пропущено (нет Playwright)'); process.exit(0); }
const SITE = 'file://' + path.join(__dirname, '../../index.html'), APP = 'file://' + path.join(__dirname, '../preview/preview.html');
(async () => {
  const b = await pw.chromium.launch(), errs = [];
  const page = async (url, locale, init) => { const ctx = await b.newContext({ locale, viewport: { width: 1100, height: 700 } }); if (init) await ctx.addInitScript(init); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(url); await p.waitForTimeout(700); return p; };
  const siteLang = p => p.evaluate(() => ({ attr: document.documentElement.lang, sel: document.querySelector('#lang').value, about: document.querySelector('#about').innerText.slice(0, 40) }));
  // САЙТ
  let p = await page(SITE, 'en-US'); let r = await siteLang(p); assert(r.attr === 'en' && r.sel === 'en' && /About Voxlin/.test(r.about), 'en-US → английский: ' + JSON.stringify(r)); await p.close();
  p = await page(SITE, 'xx-XX'); r = await siteLang(p); assert(r.sel === 'en', 'неподдерживаемый язык → английский: ' + JSON.stringify(r)); await p.close();
  p = await page(SITE, 'ru-RU'); r = await siteLang(p); assert(r.sel === 'ru' && /О Voxlin/.test(r.about), 'ru-RU → русский (язык браузера): ' + JSON.stringify(r)); await p.close();
  p = await page(SITE, 'pl-PL'); r = await siteLang(p); assert(r.sel === 'pl', 'pl-PL → польский: ' + JSON.stringify(r)); await p.close();
  p = await page(SITE, 'de-DE'); r = await siteLang(p); assert(r.sel === 'de' && /About Voxlin/.test(r.about), 'de-DE: язык интерфейса есть, документа нет → английский текст: ' + JSON.stringify(r)); await p.close();
  p = await page(SITE, 'ru-RU', () => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('sa', JSON.stringify({ l: 'en', lc: 1 })); } } catch (_) {} }); r = await siteLang(p); assert(r.sel === 'en', 'сохранённый выбор сильнее языка браузера: ' + JSON.stringify(r));
  await p.selectOption('#lang', 'pl'); await p.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('sa')).l === 'pl'; } catch (_) { return false; } }, null, { timeout: 5000 });   // ручной выбор записан в память браузера
  assert.strictEqual(await p.evaluate(() => document.documentElement.lang), 'pl', 'после ручного выбора язык страницы сменился'); await p.close();
  p = await page(SITE, 'en-US', () => { try { localStorage.setItem('sa', JSON.stringify({ l: 'pl', lc: 1 })); } catch (_) {} }); r = await siteLang(p); assert(r.sel === 'pl' && r.attr === 'pl', 'сохранённый польский открывается при английском браузере: ' + JSON.stringify(r)); await p.close();
  p = await page(SITE, 'en-US', () => { try { localStorage.setItem('sa', JSON.stringify({ l: 'ru' })); } catch (_) {} }); r = await siteLang(p); assert(r.sel === 'en', 'старое автосохранённое ru без выбора человека не удерживает русский: ' + r.sel);
  p = await page(SITE, 'en-US', () => { try { localStorage.setItem('sa', JSON.stringify({ l: 'zz' })); } catch (_) {} }); r = await siteLang(p); assert(r.sel === 'en', 'повреждённое сохранённое значение → определяем заново: ' + JSON.stringify(r)); await p.close();
  // ЛАУНЧЕР: язык системы приходит из app.getLocale() (в макете — ?locale=), затем navigator.languages, иначе английский
  const appLang = async (q, loc) => { const p = await page(APP + q, loc); await p.waitForTimeout(1200); const l = await p.evaluate(() => S.settings.lang); await p.close(); return l; };
  assert.strictEqual(await appLang('?lang=auto&locale=de-DE', 'en-US'), 'de', 'система de-DE → немецкий');
  assert.strictEqual(await appLang('?lang=auto&locale=pt-BR', 'en-US'), 'pt', 'pt-BR → португальский');
  assert.strictEqual(await appLang('?lang=auto&locale=xx-YY', 'en-US'), 'en', 'неподдерживаемый язык → английский');
  assert.strictEqual(await appLang('?lang=auto&locale=', 'en-US'), 'en', 'язык системы неизвестен → английский (браузер en-US)');
  assert.strictEqual(await appLang('?lang=auto&locale=zz', 'ru-RU'), 'ru', 'система неизвестна, язык оболочки ru → русский');
  assert.strictEqual(await appLang('?lang=pl&locale=de-DE', 'en-US'), 'pl', 'сохранённый выбор сильнее системы');
  await b.close(); assert.deepStrictEqual(errs, [], errs.join('; ')); console.log('lang-default: ok');
})().catch(e => { console.error(e); process.exit(1); });
