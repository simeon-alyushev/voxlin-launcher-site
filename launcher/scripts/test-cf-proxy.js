// CurseForge proxy for the Android app: allowlist, key injected server-side and never echoed.   node scripts/test-cf-proxy.js
const assert = require('assert'), path = require('path'), fs = require('fs');
(async () => {
  const src = fs.readFileSync(path.join(__dirname, '../../functions/api/cfv1/[[path]].js'), 'utf8').replace('export async function onRequest', 'async function onRequest') + '\nmodule.exports={onRequest};';
  const m = { exports: {} }; new Function('module', 'fetch', 'Response', 'URL', src)(m, (...a) => global.__f(...a), Response, URL);
  const run = (method, p, env = { CF_API_KEY: ' sekret\n' }, q = '') => m.exports.onRequest({ request: new Request('https://x/api/cfv1/' + p + q, { method }), params: { path: p.split('/') }, env });
  let seen; global.__f = async (url, o) => { seen = { url, o }; return new Response('{"data":[]}', { status: 200 }); };
  let r = await run('GET', 'mods/search', undefined, '?gameId=432&searchFilter=sodium');
  assert.strictEqual(r.status, 200); assert.strictEqual(seen.url, 'https://api.curseforge.com/v1/mods/search?gameId=432&searchFilter=sodium');
  assert.strictEqual(seen.o.headers['x-api-key'], 'sekret', 'key is trimmed and sent upstream');
  assert(!JSON.stringify([...r.headers]).includes('sekret') && !(await r.text()).includes('sekret'), 'key is never in the response');
  for (const ok of ['mods/123', 'mods/123/files', 'mods/123/files/456', 'mods/123/files/456/download-url']) assert.strictEqual((await run('GET', ok)).status, 200, ok);
  for (const bad of ['mods', 'mods/abc', 'categories', 'mods/1/files/2/extra', 'fingerprints', '../etc', 'mods/1/files/x']) { seen = null; assert.strictEqual((await run('GET', bad)).status, 404, bad); assert.strictEqual(seen, null, 'no upstream call for ' + bad); }
  assert.strictEqual((await run('POST', 'mods/search')).status, 405, 'read-only');
  assert.strictEqual((await run('GET', 'mods/search', {})).status, 501, 'no key configured');
  assert.strictEqual((await run('GET', 'mods/search', undefined, '?q=' + 'a'.repeat(2000))).status, 414);
  console.log('cf proxy OK');
})().catch(e => { console.error(e); process.exit(1); });
