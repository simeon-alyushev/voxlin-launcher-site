'use strict';
/* window.sa for the Android WebView — the same two functions preload.js gives the desktop renderer, but over the host's loopback API.
 * The Android app sets window.VoxlinHost = { port, token } before this file runs (addJavascriptInterface / document-start script). */
(() => {
  const H = window.VoxlinHost; if (!H || window.sa) return;
  const base = 'http://127.0.0.1:' + H.port;
  const call = async (name, arg) => {
    const r = await fetch(base + '/sa/' + name, { method: 'POST', headers: { 'x-voxlin-token': H.token, 'content-type': 'application/json' }, body: arg === undefined ? '' : JSON.stringify(arg) });
    const j = await r.json(); if (!j.ok) throw new Error(j.error); return j.data;
  };
  const subs = new Set(); let es = null;
  const open = () => { es = new EventSource(base + '/events?t=' + encodeURIComponent(H.token)); es.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (_) { return; } if (m.ch === '__native') { const N = window.VoxlinNative; if (N && N.run) try { N.run(JSON.stringify(m.data)); } catch (_) {} else if (m.data && m.data.op === 'open') window.open(m.data.url, '_blank'); return; } for (const cb of subs) try { cb(m.ch, m.data); } catch (_) {} }; };
  open();
  window.sa = { call, on: cb => { subs.add(cb); if (!es) open(); return () => { subs.delete(cb); if (!subs.size && es) { es.close(); es = null; } }; } };
})();
