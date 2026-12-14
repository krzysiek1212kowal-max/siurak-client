const { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } = require('electron');
const importer = require('./importer');
const fs = require('fs');
const path = require('path');
const auth = require('./auth');
const { launch, listVersions, menuAvailable } = require('./game');
const { ramPlan, isLegacy, supported, checkSkin, offlineSession } = require('./core');
const config = require('../config.json');
const modGroups = require('../mods.json');
const legacyGroups = require('../mods-legacy.json');

let win, session = null, busy = false;
const tokenFile = () => path.join(app.getPath('userData'), 'session.bin');
const send = (ch, data) => win && !win.isDestroyed() && win.webContents.send(ch, data);

async function useTokens(t) {
  session = await auth.minecraftSession(t.access_token);
  if (safeStorage.isEncryptionAvailable() && t.refresh_token)
    fs.writeFileSync(tokenFile(), safeStorage.encryptString(t.refresh_token));
  return { name: session.name, skin: await auth.skinImage(session.skin).catch(() => null) };
}

function handle(name, fn) {
  ipcMain.handle(name, async (_e, arg) => {
    try { return { ok: true, data: await fn(arg) }; }
    catch (e) { return { ok: false, error: e.message }; }
  });
}

handle('init', async () => ({
  version: config.minecraftVersion, memoryMb: config.memoryMb, ram: ramPlan(Math.floor(require('os').totalmem() / 1048576)), mods: modGroups, legacyMods: legacyGroups,
  versions: await listVersions().catch(() => [config.minecraftVersion, '1.21.11', '1.19.4', '1.18.2', '1.17.1', '1.12.2', '1.8.9']),
}));
handle('restore', async () => {
  if (!config.msClientId || !fs.existsSync(tokenFile())) return null;
  const token = safeStorage.decryptString(fs.readFileSync(tokenFile()));
  return useTokens(await auth.refresh(config.msClientId, token));
});
handle('login', async () => {
  if (!config.msClientId) throw new Error('Brak msClientId w config.json (zobacz README).');
  return useTokens(await auth.deviceLogin(config.msClientId, info => {
    send('code', info);
    shell.openExternal('https://www.microsoft.com/link');
  }));
});
handle('offline', async ({ name }) => {
  session = offlineSession(String(name || '').trim());
  return { name: session.name, skin: await auth.skinByName(session.name), offline: true };
});
handle('menu', ({ versions }) => Object.fromEntries([].concat(versions || []).map(v => [v, menuAvailable(String(v))])));
handle('skinByName', ({ name }) => auth.skinByName(name));
handle('logout', () => { session = null; fs.rmSync(tokenFile(), { force: true }); });
handle('skin', async ({ dataUrl, slim }) => {
  if (!session || session.offline) throw new Error('Skin można zmienić tylko po zalogowaniu na konto.');
  const png = checkSkin(Buffer.from(String(dataUrl).split(',')[1] || '', 'base64'));
  await auth.uploadSkin(session.accessToken, png, !!slim);
});
// Okno dostaje tylko numery zrodel; sciezki zostaja w procesie glownym.
let sources = [];
const publicSources = () => sources.map((s, id) => ({ id, label: s.label, dir: s.dir }));
handle('sources', async () => {
  const manual = sources.filter(s => s.manual);
  sources = [...await importer.findSources({ appData: app.getPath('appData'), home: app.getPath('home'), local: process.env.LOCALAPPDATA }), ...manual];
  return publicSources();
});
handle('browse', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Wybierz folder gry (z mods / resourcepacks)', properties: ['openDirectory'] });
  if (!r.canceled) sources.push({ label: 'Wybrany folder', dir: r.filePaths[0], manual: true });
  return publicSources();
});
const instanceName = (instance, version) => /^[A-Za-z0-9_-]{1,40}$/.test(instance || '') ? instance : version;
handle('import', async ({ id, version, what, instance }) => {
  const source = sources[id];
  if (!source) throw new Error('Wybierz źródło importu.');
  if (!supported(version)) throw new Error('Nieobsługiwana wersja.');
  if (busy) throw new Error('Poczekaj na koniec instalacji.');
  busy = true;
  try {
    const target = path.join(app.getPath('appData'), '.ramclient', 'instances', instanceName(instance, version));
    return await importer.importFrom(source.dir, target, version, [].concat(what));
  } finally { busy = false; }
});
handle('play', async ({ slugs, memoryMb, version, theme, instance }) => {
  if (!session) throw new Error('Najpierw się zaloguj.');
  if (!supported(version)) throw new Error('Nieobsługiwana wersja.');
  if (busy) throw new Error('Instalacja już trwa.');
  busy = true;
  try {
    const known = new Set(Object.values(isLegacy(version) ? legacyGroups : modGroups).flat());
    const result = await launch({
      root: path.join(app.getPath('appData'), '.ramclient'),
      version,
      instance: instanceName(instance, version),
      memoryMb: Math.min(ramPlan(Math.floor(require('os').totalmem() / 1048576)).maxMb, Math.max(1024, Number(memoryMb) || config.memoryMb)),
      slugs: slugs.filter(s => known.has(s)),
      session,
      theme: ['red', 'green', 'purple', 'grey', 'babyblue'].includes(theme) ? theme : 'red',
      log: m => send('status', m),
    });
    return result;
  } finally { busy = false; }
});

// Mniej pamieci launchera: jeden proces renderera, ograniczona sterta JS, bez zbednych funkcji Chromium.
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=128');
app.commandLine.appendSwitch('renderer-process-limit', '1');
app.commandLine.appendSwitch('disable-features', 'SpareRendererForSitePerProcess,CalculateNativeWinOcclusion,MediaRouter,Translate');
app.commandLine.appendSwitch('disable-background-networking');

app.whenReady().then(() => {
  win = new BrowserWindow({
    icon: path.join(__dirname, 'icon.png'),
    width: 980, height: 640, minWidth: 820, minHeight: 560,
    backgroundColor: '#0b0b0d', title: 'RAM Client', autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#0a0a0c', symbolColor: '#ffffff', height: 54 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), spellcheck: false, backgroundThrottling: true },
  });
  win.loadFile(path.join(__dirname, 'index.html'));
});
app.on('window-all-closed', () => app.quit());
