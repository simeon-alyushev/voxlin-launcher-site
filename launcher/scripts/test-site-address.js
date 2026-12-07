// Единый адрес сайта: canonical/og/sitemap/robots/README/package.json совпадают; старый хост редиректит только страницы.
const fs = require('fs'), path = require('path'), os = require('os'), root = path.join(__dirname, '..', '..');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const rd = f => fs.readFileSync(path.join(root, f), 'utf8'), NEW = 'https://voxlin-launcher.pages.dev';
const html = rd('index.html');
ok(html.includes('<link rel="canonical" href="' + NEW + '/">'), 'canonical');
ok(html.includes('property="og:url" content="' + NEW + '/"'), 'og:url');
ok(html.includes('"url":"' + NEW + '/"'), 'json-ld url');
ok(rd('sitemap.xml').includes('<loc>' + NEW + '/</loc>'), 'sitemap');
ok(rd('robots.txt').includes('Sitemap: ' + NEW + '/sitemap.xml'), 'robots');
ok(rd('README.md').includes(NEW), 'readme');
ok(JSON.parse(rd('launcher/package.json')).site === NEW, 'package.json site');
for (const f of ['index.html', 'sitemap.xml', 'robots.txt', 'README.md']) ok(!/sa-launcher\.pages\.dev/.test(rd(f)), 'старый адрес в ' + f);
const tmp = path.join(os.tmpdir(), 'host-' + process.pid + '.mjs'); fs.writeFileSync(tmp, rd('functions/_host.js'));
import(tmp).then(({ redirectTarget: r }) => {
  ok(r('https://sa-launcher.pages.dev/?x=1', 'GET') === NEW + '/?x=1', 'root redirects with query');
  ok(r('https://sa-launcher.pages.dev/', 'HEAD') === NEW + '/', 'HEAD');
  ok(r('https://sa-launcher.pages.dev/', 'POST') === null, 'POST untouched');
  for (const p of ['/api/health', '/download/', '/download/win', '/auth/x', '/launcher/a', '/google0aa34b27ac7a2543.html']) ok(r('https://sa-launcher.pages.dev' + p, 'GET') === null, 'not redirected ' + p);
  ok(r(NEW + '/', 'GET') === null, 'new host untouched');
  ok(r('https://abc.voxlin-launcher.pages.dev/', 'GET') === null, 'preview untouched');
  fs.unlinkSync(tmp); console.log(fail ? fail + ' FAIL' : 'site-address OK'); process.exit(fail ? 1 : 0);
});
