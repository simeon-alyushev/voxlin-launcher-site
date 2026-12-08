// Discord Rich Presence против поддельного Discord (unix-сокет): рукопожатие, секунды вместо миллисекунд, ошибка видна, повторное подключение.
const assert = require('assert'), net = require('net'), fs = require('fs'), os = require('os'), path = require('path');
if (process.platform === 'win32') { console.log('discord: пропущено на Windows'); process.exit(0); }
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dc-')); process.env.XDG_RUNTIME_DIR = dir;
const { Discord } = require('../src/main/core/discord');
const frame = (op, o) => { const b = Buffer.from(JSON.stringify(o)), h = Buffer.alloc(8); h.writeInt32LE(op, 0); h.writeInt32LE(b.length, 4); return Buffer.concat([h, b]); };
const got = []; let mode = 'ok';
const fake = () => new Promise(res => {
  const srv = net.createServer(s => {
    let buf = Buffer.alloc(0);
    s.on('data', d => { buf = Buffer.concat([buf, d]); while (buf.length >= 8) { const len = buf.readInt32LE(4); if (buf.length < 8 + len) break; const op = buf.readInt32LE(0), m = JSON.parse(buf.subarray(8, 8 + len)); buf = buf.subarray(8 + len);
      if (op === 0) s.write(frame(1, { cmd: 'DISPATCH', evt: 'READY', data: { v: 1 } }));
      else if (m.cmd === 'SET_ACTIVITY') { got.push(m); s.write(frame(1, mode === 'ok' ? { cmd: 'SET_ACTIVITY', data: { name: 'Voxlin' }, evt: null, nonce: m.nonce } : { cmd: 'SET_ACTIVITY', evt: 'ERROR', data: { code: 4000, message: 'Invalid Payload' }, nonce: m.nonce })); } } });
  }).listen(path.join(dir, 'discord-ipc-0'), () => res(srv));
});
const wait = async (f, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await new Promise(r => setTimeout(r, 25)); } };
(async () => {
  const d = new Discord('123'); d.retryMs = 150;
  // 1) Discord ещё не запущен — статус ждёт и подключается, как только Discord появился
  const act = { details: 'Играет в Minecraft 1.21', state: 'Vox', timestamps: { start: Date.now() }, assets: { large_image: 'logo' } };
  d.set(act); await new Promise(r => setTimeout(r, 300)); assert.strictEqual(d.status().connected, false, 'Discord не запущен');
  const srv = await fake(); await wait(() => got.length >= 1);
  const a = got[0].args.activity; assert.strictEqual(a.details, act.details); assert.strictEqual(typeof got[0].args.pid, 'number');
  assert(a.timestamps.start < 1e11 && Math.abs(a.timestamps.start - Date.now() / 1000) < 5, 'время в секундах: ' + a.timestamps.start);
  await wait(() => d.status().shown); assert.strictEqual(d.status().error, '');
  // 2) Discord отклонил — причина видна в статусе
  mode = 'err'; d.set({ ...act, state: 'again' }); await wait(() => d.status().error === 'Invalid Payload'); assert.strictEqual(d.status().shown, false);
  // 3) Discord перезапустили — после возврата последнее состояние отправляется само
  mode = 'ok'; const n = got.length; d.sock.destroy(); await wait(() => !d.status().connected);
  await wait(() => got.length > n && d.status().shown, 6000); assert.strictEqual(got[got.length - 1].args.activity.state, 'again', 'последнее состояние восстановлено');
  // 4) выключение гасит повторные попытки; секунды остаются секундами
  d.clear(); d.close(); assert.strictEqual(d.timer, null); assert.strictEqual(Discord.norm({ timestamps: { start: 1700000000 } }).timestamps.start, 1700000000);
  srv.close(); fs.rmSync(dir, { recursive: true, force: true }); console.log('discord OK'); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
