'use strict';
// «Вылет после обновления мода»: находим мод, в чьём коде упало (по стеку вылета и классам в его jar), и предлагаем ПРЕДЫДУЩУЮ версию
// этого же мода, совместимую с нашей игрой и загрузчиком. Пример: Distant Horizons 9.5 падает на новой версии игры, 9.4 работает.
// Правила: ничего не меняется без согласия пользователя; перед заменой — точка восстановления; старый файл уходит в корзину
// (а не стирается); версия проверяется по своему jar и по зависимостям до замены; не уверены — так и говорим («причина не найдена»).
const fs = require('fs'), path = require('path');
const U = require('./util'), MR = require('./modrinth'), Compat = require('./compat'), Resolver = require('./resolver');
const modLoaders = l => l === 'quilt' ? ['quilt', 'fabric'] : [l];

// классы, лежащие в jar: 'com.seibel.Foo' (вложенные $Inner сводятся к внешнему классу)
function jarClasses(file) {
  const set = new Set();
  try { for (const e of U.readZip(fs.readFileSync(file)).entries) if (e.name.endsWith('.class')) set.add(e.name.slice(0, -6).replace(/\//g, '.').replace(/\$.*$/, '')); } catch (_) {}
  return set;
}
// Блоки стека: [{ head, frames:[класс,…] }]; последний «Caused by» — первопричина
function stackBlocks(text) {
  const blocks = []; let cur = null;
  for (const line of String(text).split(/\r?\n/)) {
    const at = /^\s+at ([\w.$]+)\.[\w$<>]+\(/.exec(line);
    if (at) { if (!cur) blocks.push(cur = { head: '', frames: [] }); cur.frames.push(at[1].replace(/\$.*$/, '')); continue; }
    const head = /^(?:Caused by: )?([\w.$]+(?:Error|Exception|Throwable)[^\n]*)$/.exec(line.trim());
    if (head) { cur = { head: head[1].slice(0, 200), frames: [] }; blocks.push(cur); }
  }
  return blocks.filter(b => b.frames.length);
}
// files: [{ file, classes:Set }]. Возвращает подозреваемых по убыванию улик. Улика = кадр стека первопричины, чей класс лежит в jar мода.
function blame(text, files) {
  const blocks = stackBlocks(text); if (!blocks.length) return [];
  const root = blocks[blocks.length - 1], top = root.frames.slice(0, 12), out = new Map();
  top.forEach((cls, idx) => {
    const f = files.find(x => x.classes.has(cls)); if (!f) return;
    const o = out.get(f.file) || { file: f.file, frames: 0, first: idx, topClass: cls }; o.frames++; out.set(f.file, o);
  });
  return [...out.values()].sort((a, b) => a.first - b.first || b.frames - a.frames).slice(0, 3).map(o => ({ ...o, error: root.head, strong: o.first < 6 }));
}
// Старше установленной версии, под нашу игру и загрузчик. Без надёжной «текущей» версии ничего не предлагаем.
function olderOptions(list, current) {
  const cur = list.find(v => (current.version_id && v.id === current.version_id) || (!current.version_id && current.version && v.version_number === current.version));
  if (!cur) return { options: [], reason: 'unknown-current' };
  let older = list.filter(v => v.id !== cur.id && new Date(v.date_published) < new Date(cur.date_published)).sort((a, b) => new Date(b.date_published) - new Date(a.date_published));
  if (older.some(v => v.version_type !== 'alpha')) older = older.filter(v => v.version_type !== 'alpha');
  return { options: older.slice(0, 3).map(v => ({ id: v.id, number: v.version_number, type: v.version_type, date: v.date_published })), current: cur.version_number, reason: older.length ? '' : 'no-older' };
}

module.exports = Instances => {
  const P = Instances.prototype, bare = f => f.replace(/\.disabled$/, '');
  // Диагностика по тексту вылета. Ничего не меняет.
  P.rollbackSuggest = async function (id, text) {
    const i = this.read(id), dir = this.contentDir(id, 'mod'), res = { cause: 'unknown', items: [] };
    if (i.loader === 'vanilla' || !U.exists(dir)) return res;
    const files = fs.readdirSync(dir).filter(f => /\.jar$/i.test(f)).map(f => ({ file: f, classes: jarClasses(path.join(dir, f)) }));
    const meta = this.meta(id);
    for (const b of blame(text, files)) {
      const m = meta['mod/' + b.file] || {}, mod = Compat.readJar(path.join(dir, b.file)).mods[0] || {};
      const item = { file: b.file, title: m.title || mod.name || b.file, installed: m.version || mod.version || '', evidence: { frames: b.frames, topClass: b.topClass, error: b.error, strong: b.strong }, options: [], note: '' };
      if (!m.project_id) item.note = 'not-modrinth';
      else {
        const list = await MR.versions(m.project_id, { loaders: modLoaders(i.loader), game_versions: [i.mc] }).catch(() => null);
        if (!list) item.note = 'offline';
        else { const r = olderOptions(list, { version_id: m.version_id, version: m.version }); item.options = r.options; item.note = r.reason; }
      }
      res.items.push(item);
    }
    if (res.items.length) res.cause = 'mod-code';
    return res;
  };
  // Замена по явному согласию пользователя: точка восстановления → скачивание → проверки → старый файл в корзину.
  P.rollbackApply = async function (id, file, versionId) {
    return this.withLock(id, async () => {
      if (this.running.has(id)) throw new Error('running');
      const i = this.read(id), dir = this.contentDir(id, 'mod'), old = bare(path.basename(String(file || '')));
      const m = this.meta(id)['mod/' + old];
      if (!m || !m.project_id || !U.exists(path.join(dir, old))) throw new Error('err:notFound');
      const list = await MR.versions(m.project_id, { loaders: modLoaders(i.loader), game_versions: [i.mc] });
      const v = list.find(x => x.id === versionId); if (!v) throw new Error('err:notFound');
      if (!olderOptions(list, { version_id: m.version_id, version: m.version }).options.some(o => o.id === v.id)) throw new Error('err:notOlder');
      const pf = MR.primaryFile(v), name = U.safeFileName(pf.filename), dest = path.join(dir, name);
      if (name === old || U.exists(dest)) throw new Error('err:exists');
      const backup = this._bk.makeBackup(this, id, 'snap-', { reason: 'rollback' });
      const undo = () => fs.rmSync(dest, { force: true });
      try { await U.download(pf.url, dest, { sha1: pf.hashes && pf.hashes.sha1, size: pf.size }); } catch (e) { undo(); throw e; }
      const ctx = Resolver.ctxOf(i, this.javaMajor(id)), r = Resolver.verifyJar(dest, ctx);
      if (!r.ok) { undo(); throw new Error('err:incompatible ' + r.reason); }
      const bad = Compat.scan(dir, i.mc, i.loader, ctx).problems.filter(p => (p.file === name || p.byFile === name) && p.type !== 'dup');
      if (bad.length) { undo(); throw new Error('err:deps ' + bad.map(p => p.type + ':' + p.id).join(', ')); }
      this.trashFile(id, old, 'rollback');
      const meta = this.meta(id); delete meta['mod/' + old];
      meta['mod/' + name] = { size: pf.size, sha1: pf.hashes && pf.hashes.sha1, looked: true, project_id: m.project_id, slug: m.slug, version_id: v.id, title: m.title, icon: m.icon, version: v.version_number };
      this.saveMeta(id, meta); await this.content(id, 'mod').catch(() => {});
      return { ok: true, title: m.title || old, from: { file: old, version: m.version || '' }, to: { file: name, version: v.version_number }, point: backup ? path.basename(backup) : '', note: 'Старый файл — в корзине сборки, точка восстановления сделана' };
    });
  };
};
module.exports.blame = blame; module.exports.olderOptions = olderOptions; module.exports.stackBlocks = stackBlocks;
