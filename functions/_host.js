// Единый адрес сайта: https://voxlin-launcher.pages.dev. Старый адрес sa-launcher.pages.dev отдаёт страницы редиректом 301,
// но НЕ трогает то, чем пользуются уже установленные лаунчеры (/api, /download, /auth, /launcher) и файл подтверждения Google.
export const CANON = 'voxlin-launcher.pages.dev', OLD = 'sa-launcher.pages.dev';
export function redirectTarget(urlStr, method) {
  const u = new URL(urlStr);
  if (u.hostname !== OLD || (method !== 'GET' && method !== 'HEAD')) return null;
  if (/^\/(api|download|auth|launcher)(\/|$)/.test(u.pathname) || /^\/google[0-9a-f]+\.html$/.test(u.pathname)) return null;
  return 'https://' + CANON + u.pathname + u.search;
}
