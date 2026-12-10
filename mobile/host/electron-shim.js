'use strict';
/* A stand-in for the `electron` module so the REAL launcher core (launcher/src/main/main.js and core/*) runs inside plain Node:
 * on a phone (embedded Node) and in tests. Only what the core really calls has behaviour; windows, tray and menus are inert.
 * Native things (open a link, pick a file, notification) go to `hooks`, which the host connects to the Android app. */
const path = require('path'), EventEmitter = require('events');

function make({ dataDir, version, locale = 'en', hooks = {}, send = () => {} }) {
  const handlers = new Map(), appEv = new EventEmitter();
  const inert = () => new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : inert()), apply: () => inert(), construct: () => inert() });
  const app = Object.assign(appEv, {
    getPath: n => ({ userData: dataDir, appData: path.dirname(dataDir), temp: path.join(dataDir, 'tmp'), home: dataDir, downloads: path.join(dataDir, 'downloads'), documents: dataDir, desktop: dataDir, exe: process.execPath, logs: path.join(dataDir, 'logs') })[n] || dataDir,
    getVersion: () => version, getName: () => 'Voxlin', setName() {}, getLocale: () => locale, isPackaged: true, isReady: () => true,
    whenReady: () => Promise.resolve(), requestSingleInstanceLock: () => true, setLoginItemSettings() {}, setAsDefaultProtocolClient() {},
    exit: c => (hooks.exit || (() => {}))(c), quit: () => (hooks.exit || (() => {}))(0), commandLine: { appendSwitch() {} }, dock: inert(), focus() {}
  });
  const wc = { send: (...a) => send(...a), on() {}, once() {}, setWindowOpenHandler() {}, isDestroyed: () => false, getURL: () => '', executeJavaScript: async () => null, session: inert() };
  class BrowserWindow extends EventEmitter {
    constructor() { super(); this.webContents = wc; return new Proxy(this, { get: (o, k) => (k in o ? o[k] : (typeof k === 'string' && /^(set|remove|show|hide|flash|center|move|reload|open|close|focus|blur)/.test(k) ? () => {} : undefined)) }); }
    isDestroyed() { return false; } isMinimized() { return false; } isFocused() { return true; } isVisible() { return true; }
    loadFile() { return Promise.resolve(); } loadURL() { return Promise.resolve(); }
    show() {} hide() {} focus() {} restore() {} close() {} destroy() {} setMenu() {} setBounds() {} minimize() {} maximize() {} unmaximize() {} isMaximized() { return false; } setAlwaysOnTop() {}
    static getAllWindows() { return [new BrowserWindow()]; }
  }
  class Notification { static isSupported() { return !!hooks.notify; } constructor(o) { this.o = o; } show() { if (hooks.notify) hooks.notify(this.o); } on() {} }
  const ipcMain = { handle: (ch, fn) => handlers.set(ch, fn), on() {}, removeHandler: ch => handlers.delete(ch) };
  const shell = { openExternal: async u => { if (hooks.openExternal) return hooks.openExternal(String(u)); }, openPath: async p => { if (hooks.openPath) return hooks.openPath(String(p)); return ''; }, showItemInFolder() {} };
  const pick = name => async o => { if (hooks[name]) return hooks[name](o); return { canceled: true, filePaths: [], filePath: undefined }; };
  const dialog = { showOpenDialog: pick('openDialog'), showSaveDialog: pick('saveDialog'), showMessageBox: async () => ({ response: 0 }), showErrorBox() {} };
  const nativeImage = { createFromPath: () => ({ isEmpty: () => true, getSize: () => ({ width: 0, height: 0 }), resize() { return this; }, toDataURL: () => '', toPNG: () => Buffer.alloc(0) }), createEmpty: () => ({ isEmpty: () => true }) };
  const mod = { app, BrowserWindow, ipcMain, shell, dialog, Notification, nativeImage, nativeTheme: { themeSource: 'dark' }, protocol: { registerSchemesAsPrivileged() {}, handle() {} },
    net: { fetch: (...a) => fetch(...a) }, Tray: class { constructor() {} setToolTip() {} setContextMenu() {} on() {} destroy() {} }, Menu: { buildFromTemplate: inert, setApplicationMenu() {} },
    safeStorage: null, session: inert(), screen: inert(), powerMonitor: new EventEmitter(), clipboard: { writeText: t => hooks.clipboard && hooks.clipboard(t), readText: () => '' }, globalShortcut: inert(), contextBridge: inert(), ipcRenderer: inert() };
  return { mod, handlers, app };
}
module.exports = { make };
