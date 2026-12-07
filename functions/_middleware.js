import { redirectTarget } from './_host.js';
export async function onRequest(ctx) {
  const to = redirectTarget(ctx.request.url, ctx.request.method);
  return to ? Response.redirect(to, 301) : ctx.next();
}
