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
const wf = rd('.github/workflows/android.yml'), bw = rd('.github/workflows/build.yml'); ok(/assembleDebug/.test(wf) && /workflow_call/.test(wf) && /run-tests\.sh/.test(wf) && /\*\.apk/.test(wf), 'workflow android');
ok(/uses: \.\/\.github\/workflows\/android\.yml/.test(bw) && /needs: \[build, android\]/.test(bw) && /always\(\)/.test(bw), 'релиз общий и не блокируется сбоем APK');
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
