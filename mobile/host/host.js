'use strict';
/* Voxlin host: runs the real launcher core (main.js) in Node and serves the renderer's `sa` bridge over a loopback HTTP API.
 *   POST /sa/<name>  body = JSON arg  -> { ok, data } | { ok:false, error }      (what preload.js does with ipcRenderer.invoke)
 *   GET  /events                      -> Server-Sent Events: { ch, data }       (what ipcRenderer.on('sa:event') delivers)
 * Every request must carry the per-launch token (header x-voxlin-token); the server listens on 127.0.0.1 only. */
const http = require('http'), path = require('path'), crypto = require('crypto'), Module = require('module');
const { make } = require('./electron-shim');

function start({ dataDir, version, token = crypto.randomBytes(16).toString('hex'), port = 0, hooks = {}, mainPath = path.join(__dirname, '../../launcher/src/main/main.js'), locale }) {
  const clients = new Set();
  const send = (_ch, ch, data) => { const m = 'data: ' + JSON.stringify({ ch, data }) + '\n\n'; for (const r of clients) r.write(m); };
  const sh = make({ dataDir, version, locale, hooks, send: (_c, ch, d) => send(_c, ch, d) });
  const orig = Module._load;
  Module._load = function (req, parent, isMain) { return req === 'electron' ? sh.mod : orig.apply(this, arguments); };
  try { require(mainPath); } finally { Module._load = orig; }
  const ready = new Promise(r => setTimeout(r, 0)).then(() => new Promise(r => { const t = setInterval(() => { if (sh.handlers.size > 20) { clearInterval(t); r(); } }, 20); setTimeout(() => { clearInterval(t); r(); }, 8000); }));
  const server = http.createServer(async (req, res) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'x-voxlin-token, content-type', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Private-Network': 'true' };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
    const u = new URL(req.url, 'http://x');
    if ((req.headers['x-voxlin-token'] || u.searchParams.get('t')) !== token) { res.writeHead(403, cors); return res.end('forbidden'); }
    if (u.pathname === '/blank') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html><title>host</title>'); }   // пустая страница на том же loopback-источнике (для тестов моста)
    if (u.pathname === '/events') { res.writeHead(200, { ...cors, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' }); res.write(': ok\n\n'); clients.add(res); req.on('close', () => clients.delete(res)); return; }
    const m = /^\/sa\/([\w:.-]+)$/.exec(u.pathname);
    if (req.method === 'POST' && m) {
      let body = ''; for await (const c of req) { body += c; if (body.length > 8e6) { res.writeHead(413, cors); return res.end(); } }
      const fn = sh.handlers.get('sa:' + m[1]); let out;
      if (!fn) out = { ok: false, error: 'unknown call ' + m[1] };
      else { try { out = await fn({}, body ? JSON.parse(body) : undefined); } catch (e) { out = { ok: false, error: e.message || String(e) }; } }
      res.writeHead(200, { ...cors, 'Content-Type': 'application/json' }); return res.end(JSON.stringify(out === undefined ? { ok: true } : out));
    }
    res.writeHead(404, cors); res.end('not found');
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', async () => { await ready; resolve({ port: server.address().port, token, handlers: sh.handlers, emitter: sh.app, push: (ch, data) => send(null, ch, data), close: () => { for (const r of clients) r.end(); server.close(); } }); }));
}
module.exports = { start };
if (require.main === module) {
  const [dataDir, version] = [process.argv[2], process.argv[3] || '0.0.0'];
  if (!dataDir) { console.error('usage: node host.js <dataDir> [version]'); process.exit(2); }
  start({ dataDir, version }).then(h => console.log(JSON.stringify({ port: h.port, token: h.token })));
}
