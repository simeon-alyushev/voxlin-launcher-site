// Снимает скриншоты для README из настоящего интерфейса (preview.html с демо-данными, без Electron): node launcher/scripts/shoot-readme.js
const { chromium } = require('playwright'), path = require('path'), url = 'file://' + path.join(__dirname, '..', 'preview', 'preview.html'), out = path.join(__dirname, '..', '..', 'docs', 'screenshots');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const open = async q => { await p.goto(url + '?lang=en&theme=dark&fx=1' + q); await p.waitForTimeout(900); };
  const go = async v => { await p.evaluate(v => document.querySelector(`[data-go="${v}"]`)?.click(), v); await p.waitForTimeout(3500); };
  const shot = n => p.screenshot({ path: path.join(out, n + '.png') });
  await open(''); await shot('home');
  await go('library'); await shot('library');
  await p.evaluate(() => document.querySelector('[data-open],[data-inst],.card.item')?.click()); await p.waitForTimeout(3500); await shot('instance');
  for (const v of ['discover', 'builds', 'settings']) { await go(v); await shot(v); }
  await open('&welcome=1'); await shot('welcome');
  await b.close();
})();
