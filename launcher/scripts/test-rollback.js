// Auto Fix: поиск мода-виновника по стеку вылета и безопасный откат на предыдущую версию.   node scripts/test-rollback.js
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const U = require('../src/main/core/util'), MR = require('../src/main/core/modrinth');
const T = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files) {
  const parts = [], cen = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const nm = Buffer.from(name), data = Buffer.from(text), h = Buffer.alloc(30), c = crc(data);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(c, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt32LE(c, 16); e.writeUInt32LE(data.length, 20); e.writeUInt32LE(data.length, 24); e.writeUInt16LE(nm.length, 28); e.writeUInt32LE(off, 42);
    parts.push(h, nm, data); cen.push(e, nm); off += 30 + nm.length + data.length;
  }
  const cb = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(cen.length / 2, 8); end.writeUInt16LE(cen.length / 2, 10); end.writeUInt32LE(cb.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cb, end]);
}
const jar = (id, version, mc, classes = []) => zip({ 'fabric.mod.json': JSON.stringify({ id, version, depends: { minecraft: mc } }), ...Object.fromEntries(classes.map(c => [c.replace(/\./g, '/') + '.class', 'x'])) });
const FILES = {}, VERS = { 'dh-pid': [] };
const mkv = (file, vn, date, type, buf) => { const url = 'http://x/' + file; FILES[url] = buf; return { id: 'v-' + vn, project_id: 'dh-pid', version_number: vn, version_type: type, date_published: date, game_versions: ['1.21.1'], loaders: ['fabric'], files: [{ primary: true, filename: file, url, size: buf.length, hashes: { sha1: U.sha1 ? U.sha1(buf) : '' } }] }; };
MR.project = async () => ({ id: 'dh-pid', slug: 'distanthorizons', title: 'Distant Horizons', project_type: 'mod', icon_url: '' });
MR.versions = async id => VERS[id] || [];
MR.lookupHashes = async () => ({}); MR.search = async () => ({ hits: [] });
U.download = async (url, dest) => { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, FILES[url]); return true; };
const { Instances } = require('../src/main/core/instances'), RB = require('../src/main/core/rollback');
const CRASH = (cls) => `---- Minecraft Crash Report ----\nDescription: Rendering overlay\n\njava.lang.NoSuchMethodError: 'void net.minecraft.Foo.bar()'\n\tat ${cls}.render(X.java:10)\n\tat net.minecraft.client.Main.run(Main.java:1)\n\nA detailed walkthrough of the error`;
(async () => {
  // чистая логика
  const files = [{ file: 'dh.jar', classes: new Set(['com.seibel.distanthorizons.core.Render']) }, { file: 'o.jar', classes: new Set(['org.other.Thing']) }];
  let b = RB.blame(CRASH('com.seibel.distanthorizons.core.Render'), files); assert.strictEqual(b.length, 1); assert.deepStrictEqual([b[0].file, b[0].strong], ['dh.jar', true]);
  assert.deepStrictEqual(RB.blame(CRASH('net.minecraft.Only'), files), [], 'в стеке только игра — виновного не называем');
  assert.deepStrictEqual(RB.blame('no stack here', files), []);
  const nested = 'java.lang.RuntimeException: wrap\n\tat net.minecraft.A.b(A.java:1)\nCaused by: java.lang.IllegalStateException: x\n\tat org.other.Thing$Inner.go(T.java:3)\n';
  assert.strictEqual(RB.blame(nested, files)[0].file, 'o.jar', 'берётся первопричина (последний Caused by), вложенные классы сводятся к внешнему');

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rb-')), inst = new Instances({ dataDir: tmp, store: { settings: {}, account: () => null }, emit() {} });
  const i = inst.create({ name: 'DH', mc: '1.21.1', loader: 'fabric' }), dir = inst.contentDir(i.id, 'mod'); fs.mkdirSync(dir, { recursive: true });
  const CL = ['com.seibel.distanthorizons.core.Render'];
  const v95 = mkv('dh-9.5.jar', '9.5', '2026-06-01T00:00:00Z', 'release', jar('distanthorizons', '9.5', '1.21.1', CL));
  const v94 = mkv('dh-9.4.jar', '9.4', '2026-05-01T00:00:00Z', 'release', jar('distanthorizons', '9.4', '1.21.1', CL));
  const v93a = mkv('dh-9.3a.jar', '9.3-alpha', '2026-04-01T00:00:00Z', 'alpha', jar('distanthorizons', '9.3', '1.21.1', CL));
  const v90bad = mkv('dh-9.0.jar', '9.0', '2026-03-01T00:00:00Z', 'release', jar('distanthorizons', '9.0', '1.19', CL));
  VERS['dh-pid'] = [v95, v94, v93a, v90bad];
  fs.writeFileSync(path.join(dir, 'dh-9.5.jar'), FILES['http://x/dh-9.5.jar']);
  fs.writeFileSync(path.join(dir, 'other.jar'), jar('other', '1', '1.21.1', ['org.other.Thing']));
  const m = inst.meta(i.id); m['mod/dh-9.5.jar'] = { looked: true, project_id: 'dh-pid', slug: 'distanthorizons', title: 'Distant Horizons', version_id: 'v-9.5', version: '9.5' }; inst.saveMeta(i.id, m);

  // 1) подсказка: виновный найден, предложена 9.4 (alpha не предлагается, пока есть нормальные)
  let s = await inst.rollbackSuggest(i.id, CRASH('com.seibel.distanthorizons.core.Render'));
  assert.strictEqual(s.cause, 'mod-code'); assert.strictEqual(s.items[0].file, 'dh-9.5.jar'); assert.deepStrictEqual(s.items[0].options.map(o => o.number), ['9.4', '9.0']);
  assert.strictEqual(fs.existsSync(path.join(dir, 'dh-9.4.jar')), false, 'подсказка ничего не меняет на диске');
  s = await inst.rollbackSuggest(i.id, CRASH('net.minecraft.Only')); assert.deepStrictEqual([s.cause, s.items.length], ['unknown', 0]);
  // 2) нельзя: версия новее / чужая / несовместимая по игре
  await assert.rejects(inst.rollbackApply(i.id, 'dh-9.5.jar', 'v-9.5'), /notOlder/); await assert.rejects(inst.rollbackApply(i.id, 'dh-9.5.jar', 'nope'), /notFound/); await assert.rejects(inst.rollbackApply(i.id, '../x.jar', 'v-9.4'), /notFound/);
  await assert.rejects(inst.rollbackApply(i.id, 'dh-9.5.jar', 'v-9.0'), /incompatible/); assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['dh-9.5.jar', 'other.jar'], 'после отказа всё как было');
  // 3) замена: 9.4 стоит, 9.5 в корзине, есть точка восстановления, список модов обновлён
  const r = await inst.rollbackApply(i.id, 'dh-9.5.jar', 'v-9.4'); assert.deepStrictEqual([r.ok, r.from.version, r.to.version], [true, '9.5', '9.4']);
  assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['dh-9.4.jar', 'other.jar']); assert(inst.trashList(i.id).some(x => x.file === 'dh-9.5.jar' && x.reason === 'rollback'));
  assert(r.point && fs.existsSync(path.join(inst.path(i.id), 'backups', r.point, 'mods', 'dh-9.5.jar')), 'точка восстановления содержит прежнюю версию');
  assert.strictEqual(inst.meta(i.id)['mod/dh-9.4.jar'].version, '9.4'); assert(!inst.meta(i.id)['mod/dh-9.5.jar']);
  // 4) отмена возвращает 9.5
  await inst.restorePoint(i.id, r.point); assert.deepStrictEqual(fs.readdirSync(dir).sort(), ['dh-9.5.jar', 'other.jar']);
  console.log('rollback OK'); fs.rmSync(tmp, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
