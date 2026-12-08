'use strict';
// Discord Rich Presence без зависимостей: локальный IPC (named pipe / unix socket).
const net = require('net');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

class Discord {
  constructor(clientId) { this.id = clientId; this.sock = null; this.ready = false; this.pending = null; this.connecting = false; this.enabled = !!clientId; this.last = null; this.error = ''; this.shown = false; this.timer = null; this.nonces = new Set(); this.retryMs = 10000; }
  frame(op, data) { const b = Buffer.from(JSON.stringify(data)); const h = Buffer.alloc(8); h.writeInt32LE(op, 0); h.writeInt32LE(b.length, 4); return Buffer.concat([h, b]); }
  paths(n) {
    if (process.platform === 'win32') return [`\\\\?\\pipe\\discord-ipc-${n}`];
    const base = process.env.XDG_RUNTIME_DIR || process.env.TMPDIR || process.env.TMP || process.env.TEMP || '/tmp';
    return [path.join(base, `discord-ipc-${n}`), path.join(base, 'app', 'com.discordapp.Discord', `discord-ipc-${n}`), path.join(base, 'snap.discord', `discord-ipc-${n}`)];
  }
  tryConnect(n, paths, done) {
    if (n > 9) return done(null);
    const list = this.paths(n); let i = 0;
    const next = () => { if (i >= list.length) return this.tryConnect(n + 1, paths, done); const s = net.connect(list[i++]); s.once('connect', () => done(s)); s.once('error', () => { s.destroy(); next(); }); };
    next();
  }
  connect() {
    if (!this.enabled || this.connecting || this.sock) return;
    this.connecting = true;
    this.tryConnect(0, null, s => {
      this.connecting = false; if (!s) return;
      this.sock = s; s.unref && s.unref(); let buf = Buffer.alloc(0);
      s.on('data', d => {
        buf = Buffer.concat([buf, d]);
        while (buf.length >= 8) {
          const len = buf.readInt32LE(4); if (buf.length < 8 + len) break;
          let msg = {}; try { msg = JSON.parse(buf.subarray(8, 8 + len).toString()); } catch (_) {}
          buf = buf.subarray(8 + len);
          if (msg.evt === 'READY') { this.ready = true; this.error = ''; this.flush(); }
          else if (msg.nonce && this.nonces.has(msg.nonce)) {              // ответ Discord на SET_ACTIVITY: показан или отклонён (и почему)
            this.nonces.delete(msg.nonce);
            if (msg.evt === 'ERROR') { this.shown = false; this.error = (msg.data && (msg.data.message || msg.data.code)) ? String(msg.data.message || msg.data.code) : 'ERROR'; }
            else { this.shown = true; this.error = ''; }
          }
        }
      });
      const drop = () => { this.sock = null; this.ready = false; this.shown = false; };
      s.on('close', drop); s.on('error', drop);
      s.write(this.frame(0, { v: 1, client_id: this.id }));
    });
  }
  flush() { if (this.ready && this.sock && this.pending !== null) { this.send(this.pending.activity); this.pending = null; } }
  // Discord ждёт время в СЕКУНДАХ; миллисекунды он считает неверным значением и может отклонить весь статус
  static norm(a) { if (!a || !a.timestamps) return a; const t = {}; for (const k of ['start', 'end']) if (a.timestamps[k]) t[k] = a.timestamps[k] > 1e11 ? Math.floor(a.timestamps[k] / 1000) : Math.floor(a.timestamps[k]); return { ...a, timestamps: t }; }
  send(activity) { try { const nonce = crypto.randomUUID(); this.nonces.add(nonce); this.sock.write(this.frame(1, { cmd: 'SET_ACTIVITY', args: { pid: process.pid, activity: Discord.norm(activity) || null }, nonce })); } catch (_) {} }
  set(activity) { if (!this.enabled) return; this.last = activity; this.pending = { activity }; if (this.ready) this.flush(); else this.connect(); this.keepAlive(); }
  // Discord могли запустить позже или перезапустить: пока статус нужен, раз в 10 секунд пробуем подключиться снова и отправляем последнее состояние
  keepAlive() {
    if (this.timer || !this.enabled) return;
    this.timer = setInterval(() => { if (!this.sock && !this.connecting) { if (this.last && !this.pending) this.pending = { activity: this.last }; this.connect(); } }, this.retryMs); this.timer.unref && this.timer.unref();
  }
  status() { return { enabled: this.enabled, connected: !!this.sock, ready: this.ready, shown: this.shown && this.ready, error: this.error }; }
  clear() { if (this.ready) this.send(null); this.pending = null; this.last = null; }
  close() { try { if (this.sock) this.sock.destroy(); } catch (_) {} this.sock = null; this.ready = false; if (this.timer) { clearInterval(this.timer); this.timer = null; } }
}
module.exports = { Discord };
