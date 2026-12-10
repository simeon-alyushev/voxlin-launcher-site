'use strict';
/* Voxlin host: runs the real launcher core (main.js) in Node and serves the renderer's `sa` bridge over a loopback HTTP API.
 *   POST /sa/<name>  body = JSON arg  -> { ok, data } | { ok:false, error }      (what preload.js does with ipcRenderer.invoke)
 *   GET  /events                      -> Server-Sent Events: { ch, data }       (what ipcRenderer.on('sa:event') delivers)
 * Every request must carry the per-launch token (header x-voxlin-token); the server listens on 127.0.0.1 only. */
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), Module = require('module');
const { make } = require('./electron-shim');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.gif': 'image/gif' };
function start({ www, dataDir, version, token = crypto.randomBytes(16).toString('hex'), port = 0, hooks = {}, mainPath = path.join(__dirname, '../../launcher/src/main/main.js'), locale }) {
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
    const cookie = /(?:^|;\s*)vt=([0-9a-f]+)/.exec(req.headers.cookie || '');
    // интерфейс: GET /app/<файл> из папки www (то же происхождение, что и API — без CORS); токен приходит в первом адресе (?t=) и дальше живёт в cookie
    if (www && req.method === 'GET' && u.pathname.startsWith('/app/')) {
      if ((u.searchParams.get('t') || (cookie && cookie[1])) !== token) { res.writeHead(403); return res.end('forbidden'); }
      const rel = decodeURIComponent(u.pathname.slice(5)) || 'index.html', file = path.resolve(www, rel);
      if (file !== path.resolve(www) && !file.startsWith(path.resolve(www) + path.sep)) { res.writeHead(403); return res.end('forbidden'); }
      let data; try { data = rel === 'voxlin-host.js' ? Buffer.from('window.VoxlinHost=' + JSON.stringify({ port: server.address().port, token }) + ';') : fs.readFileSync(rel === 'sa-bridge.js' ? path.join(__dirname, 'sa-bridge.js') : file); }
      catch (_) { res.writeHead(404); return res.end('not found'); }
      const h = { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Set-Cookie': 'vt=' + token + '; Path=/; HttpOnly; SameSite=Strict' };
      // скрипты — внешние файлы (CSP интерфейса: script-src 'self'); к connect-src 'none' добавляем свой loopback-источник, иначе мост sa не сможет обратиться к ядру
      if (path.basename(file) === 'index.html') data = Buffer.from(data.toString('utf8').replace(/<head>/i, '<head><script src="voxlin-host.js"></script><script src="sa-bridge.js"></script>').replace("connect-src 'none'", "connect-src 'self'"));
      res.writeHead(200, h); return res.end(data);
    }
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
  const [dataDir, version, www, portFile] = [process.argv[2], process.argv[3] || '0.0.0', process.argv[4], process.argv[5]];
  if (!dataDir) { console.error('usage: node host.js <dataDir> [version] [wwwDir] [portFile]'); process.exit(2); }
  let H; const nat = o => H && H.push('__native', o);
  start({ dataDir, version, www, hooks: { openExternal: u => nat({ op: 'open', url: u }), openPath: p => nat({ op: 'path', path: p }), clipboard: t => nat({ op: 'copy', text: t }), notify: o => nat({ op: 'notify', title: o.title, body: o.body }) } }).then(h => { H = h; const o = JSON.stringify({ port: h.port, token: h.token }); if (portFile) fs.writeFileSync(portFile, o); console.log(o); });
}
