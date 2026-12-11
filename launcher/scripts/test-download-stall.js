// Скачивание: прогресс идёт, «замерший» поток обрывается за stallMs, повтор докачивает.   node scripts/test-download-stall.js
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), crypto = require('crypto');
const U = require('../src/main/core/util');
const body = Buffer.alloc(300000, 7), sha = crypto.createHash('sha1').update(body).digest('hex'); let hits = 0;
const srv = http.createServer((q, s) => {
  if (q.url === '/ok') { s.writeHead(200, { 'content-length': body.length }); s.write(body.subarray(0, 100000)); setTimeout(() => s.end(body.subarray(100000)), 50); return; }
  if (q.url === '/flaky') { hits++; s.writeHead(200, { 'content-length': body.length }); if (hits === 1) { s.write(body.subarray(0, 1000)); return; } s.end(body); return; }   // первый раз замирает
  if (q.url === '/dead') { s.writeHead(200, { 'content-length': 10 }); s.write('x'); return; }
  s.writeHead(404); s.end();
});
srv.listen(0, '127.0.0.1', async () => {
  const base = 'http://127.0.0.1:' + srv.address().port, d = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-')), prog = [];
  // Прогресс идёт и доходит до конца
  await U.download(base + '/ok', path.join(d, 'a.jar'), { sha1: sha, size: body.length, onProgress: (n, t) => prog.push([n, t]) });
  assert(prog.length >= 2 && prog[prog.length - 1][0] === body.length && prog[0][1] === body.length, 'прогресс: ' + JSON.stringify(prog));
  assert.strictEqual(fs.statSync(path.join(d, 'a.jar')).size, body.length);
  // Замершее соединение обрывается быстро, вторая попытка успешна
  const t0 = Date.now(); await U.download(base + '/flaky', path.join(d, 'b.jar'), { sha1: sha, stallMs: 300 });
  assert(Date.now() - t0 < 5000 && hits === 2 && fs.statSync(path.join(d, 'b.jar')).size === body.length, 'замерло → повтор → готово');
  // Мёртвый сервер: ошибка за разумное время, а не минуты
  const t1 = Date.now(); let err; try { await U.download(base + '/dead', path.join(d, 'c.jar'), { stallMs: 200 }); } catch (e) { err = e; }
  assert(err && /stalled/.test(err.message) && Date.now() - t1 < 8000 && !fs.existsSync(path.join(d, 'c.jar')), 'мёртвое соединение → ошибка stalled: ' + (err && err.message));
  srv.close(); console.log('download-stall OK'); process.exit(0);
});
