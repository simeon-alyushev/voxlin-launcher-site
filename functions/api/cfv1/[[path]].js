// Read-only CurseForge proxy for Voxlin Mobile: GET /api/cfv1/<path> -> https://api.curseforge.com/v1/<path> with the server-side key (CF_API_KEY).
// The key never leaves the server. Only the read endpoints the Android app needs are allowed; everything else is 404/405.
const OK = [
  /^mods\/search$/,
  /^mods\/\d{1,9}$/,
  /^mods\/\d{1,9}\/files$/,
  /^mods\/\d{1,9}\/files\/\d{1,10}$/,
  /^mods\/\d{1,9}\/files\/\d{1,10}\/download-url$/,
];
const J = (o, s = 200, cache = 'no-store') => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': cache, 'Access-Control-Allow-Origin': '*' } });

export async function onRequest({ request, params, env }) {
  if (request.method !== 'GET') return J({ error: 'method not allowed' }, 405);
  const path = (Array.isArray(params.path) ? params.path : [params.path || '']).join('/');
  if (!OK.some(r => r.test(path))) return J({ error: 'not found' }, 404);
  const key = String(env.CF_API_KEY || '').trim();
  if (!key) return J({ error: 'CF_API_KEY is not set on the server' }, 501);
  const q = new URL(request.url).search;
  if (q.length > 1500) return J({ error: 'query too long' }, 414);
  const r = await fetch('https://api.curseforge.com/v1/' + path + q, { headers: { 'x-api-key': key, Accept: 'application/json', 'User-Agent': 'Voxlin-Mobile' } });
  return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': r.ok ? 'public, max-age=300' : 'no-store', 'Access-Control-Allow-Origin': '*' } });
}
