// Android: проект цел (ресурсы ↔ код, en/ru), сборка в CI описана, кнопка на сайте скрыта, пока нет APK, поиск APK в релизах работает.
const fs = require('fs'), path = require('path'), os = require('os'), root = path.join(__dirname, '..', '..');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const kt = rd('mobile/app/src/main/kotlin/app/voxlin/mobile/MainActivity.kt');
const resDir = d => fs.readdirSync(path.join(root, 'mobile/app/src/main/res', d)).filter(f => /^strings.*\.xml$/.test(f)).map(f => 'mobile/app/src/main/res/' + d + '/' + f);
const allXml = d => resDir(d).map(rd).join('\n');
const keys = d => new Set([...allXml(d).matchAll(/<string name="([a-z_0-9]+)"/g)].map(m => m[1]));
const en = keys('values'), ru = keys('values-ru');
const ktAll = fs.readdirSync(path.join(root, 'mobile/app/src/main/kotlin/app/voxlin/mobile')).map(f => rd('mobile/app/src/main/kotlin/app/voxlin/mobile/' + f)).join('\n');
const used = new Set([...ktAll.matchAll(/R\.string\.([a-z_0-9]+)/g)].map(m => m[1]));
for (const k of used) ok(en.has(k), 'нет строки en: ' + k);
for (const k of en) ok(ru.has(k), 'нет строки ru: ' + k);
ok([...ru].every(k => en.has(k)), 'лишняя строка в ru');
// формат-аргументы совпадают в en и ru
const args = (d, k) => (allXml(d).match(new RegExp('name="' + k + '">([^<]*)<')) || [, ''])[1].match(/%\d\$[sd]/g) || [];
for (const k of en) ok(JSON.stringify(args('values', k)) === JSON.stringify(args('values-ru', k)), 'аргументы строки ' + k);
ok(/android:name="\.MainActivity"/.test(rd('mobile/app/src/main/AndroidManifest.xml')) && /INTERNET/.test(rd('mobile/app/src/main/AndroidManifest.xml')), 'manifest');
ok(/applicationId = "app\.voxlin\.mobile"/.test(rd('mobile/app/build.gradle.kts')) && /\.\.\/core\/src/.test(rd('mobile/app/build.gradle.kts')), 'gradle: id и общее ядро');
// ядро не использует API новее minSdk 26 (List.of/Map.of/Set.of — только с API 30)
for (const f of ['Json', 'LaunchPlan']) ok(!/\b(List|Map|Set)\.of\(/.test(rd('mobile/core/src/voxlin/mobile/' + f + '.java')), f + ': есть List/Map/Set.of — упадёт на Android <11');
// тема Voxlin перенесена с десктопа (цвета и квадратные углы), CurseForge — через общий API сайта, как в десктопе
const theme = rd('mobile/app/src/main/kotlin/app/voxlin/mobile/Theme.kt'), css = rd('launcher/src/renderer/voxlin.css'), hex = h => h.replace('#', '').toUpperCase();
ok(css.includes('--bg:#040208') && theme.includes('0xFF040208'), 'фон как в десктопе'); ok(css.includes('--tx:#ece6ff') && theme.includes('0xFFECE6FF'), 'цвет текста как в десктопе'); ok(css.includes('--r:0px') && /RoundedCornerShape\(0\.dp\)/.test(theme) && /Shapes\(sq, sq, sq, sq, sq\)/.test(theme), 'квадратные углы');
ok(/\/api\/search\?src=\$src&type=\$type/.test(ktAll) && /"curseforge"/.test(ktAll) && /"modrinth"/.test(ktAll), 'Discover: Modrinth и CurseForge через API сайта');
ok(!/curseforge\.com\/v1|x-api-key/i.test(ktAll), 'ключа CurseForge в приложении нет');
for (const f of fs.readdirSync(path.join(root, 'mobile/app/src/main/kotlin/app/voxlin/mobile'))) { const t = rd('mobile/app/src/main/kotlin/app/voxlin/mobile/' + f).replace(/"(?:\\.|[^"\\])*"/g, '""').replace(/\/\/.*/g, ''); for (const [a, b] of ['{}', '()', '[]']) ok(t.split(a).length === t.split(b).length, f + ': скобки ' + a + b + ' не сбалансированы'); }
const wf = rd('.github/workflows/android.yml'), bw = rd('.github/workflows/build.yml'); ok(/assembleDebug/.test(wf) && /workflow_call/.test(wf) && /run-tests\.sh/.test(wf) && /\*\.apk/.test(wf), 'workflow android');
const ew = rd('.github/workflows/android-engine.yml'); ok(/gradlew :app_pojavlauncher:assembleDebug/.test(ew) && /workflow_call/.test(ew) && /run-tests\.sh/.test(ew) && /name: voxlin-mobile-apk/.test(ew) && /VOXLIN_VERSION/.test(ew), 'workflow движка: версия из package.json, артефакт voxlin-mobile-apk');
ok(/uses: \.\/\.github\/workflows\/android-engine\.yml/.test(bw) && /needs: \[build, android\]/.test(bw) && /always\(\)/.test(bw), 'релиз общий и не блокируется сбоем APK');
const site = rd('index.html'); ok(/id="andc" style="display:none"/.test(site) && /fetch\("\/api\/android"\)/.test(site), 'кнопка скрыта, пока нет APK');
const tmp = path.join(os.tmpdir(), 'gh-' + process.pid + '.mjs'); fs.writeFileSync(tmp, rd('functions/_gh.js'));
import(tmp).then(async ({ findAsset, pick }) => {
  const rel = (tag, names) => ({ tag_name: tag, draft: false, prerelease: false, assets: names.map(n => ({ name: n, size: 5, browser_download_url: 'https://x/' + n })) });
  const mk = list => { globalThis.fetch = async () => ({ ok: true, json: async () => list }); };
  const env = { GITHUB_REPO: 'a/b' };
  mk([rel('v2', ['Voxlin-Setup.exe']), rel('v1', ['Voxlin-Mobile-1.apk', 'x.exe'])]);
  let f = await findAsset(env, 'android', pick); ok(f && f.asset.name === 'Voxlin-Mobile-1.apk' && f.fallback === true, 'APK берётся из ближайшего релиза, где он есть');
  mk([rel('v2', ['Voxlin-Mobile-2.apk'])]); f = await findAsset(env, 'android', pick); ok(f && f.release.tag_name === 'v2' && !f.fallback, 'свежий APK');
  mk([rel('v2', ['Voxlin-Setup.exe'])]); ok((await findAsset(env, 'android', pick)) === null, 'нет APK — нет кнопки');
  ok(!pick.android({ name: 'x.apk.sha256' }) && !pick.android({ name: 'x.exe' }), 'pick только .apk');
  fs.unlinkSync(tmp); console.log(fail ? fail + ' FAIL' : 'android app OK'); process.exit(fail ? 1 : 0);
});
