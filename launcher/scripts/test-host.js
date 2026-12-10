// Хост Voxlin Mobile: настоящий main.js работает в обычном Node за заглушкой electron, мост sa — по loopback.   node scripts/test-host.js
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path');
const { start } = require('../../mobile/host/host.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxhost-'));
const clientCall = (h, tok) => async (n, a) => { const r = await fetch(`http://127.0.0.1:${h.port}/sa/${n}`, { method: 'POST', headers: { 'x-voxlin-token': tok === undefined ? h.token : tok }, body: a === undefined ? '' : JSON.stringify(a) }); return { status: r.status, body: r.status === 200 ? await r.json() : await r.text() }; };
(async () => {
  const opened = []; const h = await start({ dataDir: dir, version: '9.9.9', hooks: { openExternal: u => opened.push(u) } });
  assert(h.handlers.size >= 100, 'main.js зарегистрировал обработчики: ' + h.handlers.size);
  const call = clientCall(h);
  assert.strictEqual((await clientCall(h, 'bad')('app:init')).status, 403, 'без токена — отказ');
  assert.strictEqual((await call('nope:nope')).body.ok, false, 'неизвестный вызов — ошибка, а не падение');
  const init = (await call('app:init')).body; assert(init.ok, 'app:init: ' + JSON.stringify(init).slice(0, 200));
  assert(init.data && typeof init.data === 'object', 'app:init вернул состояние');
  const settings = init.data.settings; assert(settings && typeof settings === 'object', 'в состоянии есть настройки');
  // настройки сохраняются на диск и переживают перезапуск ядра
  const set = (await call('settings:set', { lang: 'de' })).body; assert(set.ok, 'settings:set: ' + JSON.stringify(set).slice(0, 200));
  const files = fs.readdirSync(dir); assert(files.length > 0, 'данные лежат в папке приложения: ' + files.join(','));
  // события main → интерфейс идут через SSE
  const got = new Promise(res => { const ctl = new AbortController(); fetch(`http://127.0.0.1:${h.port}/events?t=${h.token}`, { signal: ctl.signal }).then(async r => { const rd = r.body.getReader(); let s = ''; for (;;) { const { value, done } = await rd.read(); if (done) break; s += Buffer.from(value).toString(); const m = /data: (.*)\n\n/.exec(s); if (m) { ctl.abort(); res(JSON.parse(m[1])); break; } } }).catch(() => {}); });
  await new Promise(r => setTimeout(r, 150)); h.push('state', { id: 'i1', running: true });
  const ev = await Promise.race([got, new Promise((_, rj) => setTimeout(() => rj(new Error('событие не дошло по SSE')), 3000))]);
  assert.deepStrictEqual(ev, { ch: 'state', data: { id: 'i1', running: true } }, 'событие дошло интерфейсу');
  // мост window.sa в браузере (то, что получит WebView): вызов, ошибка и подписка на события
  let pw; try { pw = require('playwright'); } catch (_) { console.log('host: часть с браузером пропущена (нет Playwright)'); }
  if (pw) {
    const b = await pw.chromium.launch({ args: ['--no-proxy-server'] }), pg = await b.newPage(); await pg.goto(`http://127.0.0.1:${h.port}/blank?t=${h.token}`);
    await pg.evaluate(([port, token]) => { window.VoxlinHost = { port, token }; }, [h.port, h.token]); await pg.addScriptTag({ path: path.join(__dirname, '../../mobile/host/sa-bridge.js') });
    assert.strictEqual(await pg.evaluate(async () => typeof (await sa.call('app:init')).settings), 'object', 'sa.call работает как в Electron');
    assert.strictEqual(await pg.evaluate(async () => { try { await sa.call('nope:nope'); return 'no error'; } catch (e) { return e.message; } }), 'unknown call nope:nope', 'ошибка приходит исключением, как в preload.js');
    await pg.evaluate(() => { window.__ev = []; sa.on((c, d) => window.__ev.push([c, d])); }); await pg.waitForTimeout(300); h.push('backend', { ok: 1 });
    await pg.waitForFunction(() => window.__ev.length > 0, null, { timeout: 3000 }); assert.deepStrictEqual(await pg.evaluate(() => window.__ev[0]), ['backend', { ok: 1 }], 'sa.on получает события');
    await b.close();
  }
  h.close(); console.log('host OK (' + h.handlers.size + ' обработчиков)'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
