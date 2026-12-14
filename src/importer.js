// Import modow, paczek i ustawien z innych instalacji Minecrafta na tym komputerze.
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const zlib = require('zlib');

// Czyta jeden plik z archiwum ZIP/JAR.
function readFromZip(buf, wanted) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) return null;
  let p = buf.readUInt32LE(end + 16);
  for (let i = buf.readUInt16LE(end + 10); i > 0; i--) {
    const method = buf.readUInt16LE(p + 10), size = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28), local = buf.readUInt32LE(p + 42);
    if (buf.toString('utf8', p + 46, p + 46 + nameLen) === wanted) {
      const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
      const data = buf.subarray(start, start + size);
      return method === 0 ? data : zlib.inflateRawSync(data);
    }
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return null;
}

async function modInfo(file) {
  try {
    const raw = readFromZip(await fsp.readFile(file), 'fabric.mod.json');
    // Niektore mody maja surowe znaki nowej linii w opisie.
    return raw && JSON.parse(raw.toString('utf8').replace(/[\r\n\t]+/g, ' '));
  } catch { return null; }
}

const nums = v => v.split(/[-+]/)[0].split('.').map(Number);
const cmp = (a, b) => { for (let i = 0; i < 3; i++) if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); return 0; };

// Warunki wersji z fabric.mod.json; tablica = "lub", spacje = "i". Niezrozumialy warunek = nie.
function fitsVersion(predicate, version) {
  if (predicate === undefined) return true;
  const v = nums(version);
  return [].concat(predicate).some(alt => String(alt).trim().split(/\s+/).every(term => {
    if (term === '*') return true;
    const m = term.match(/^(>=|<=|>|<|=|~|\^)?(\d+(?:\.(?:\d+|x|\*))*)(-.*)?$/);
    if (!m) return false;
    const [, op = '=', text] = m;
    const parts = text.split('.');
    const wild = parts.findIndex(x => x === 'x' || x === '*');
    if (wild >= 0) return parts.slice(0, wild).every((x, i) => Number(x) === (v[i] || 0));
    const w = parts.map(Number), c = cmp(v, w);
    if (op === '>=') return c >= 0;
    if (op === '<=') return c <= 0;
    if (op === '>') return c > 0;
    if (op === '<') return c < 0;
    if (op === '~') return c >= 0 && v[0] === w[0] && (v[1] || 0) === (w[1] || 0);
    if (op === '^') return c >= 0 && v[0] === w[0];
    return c === 0;
  }));
}

const dirs = async p => (await fsp.readdir(p, { withFileTypes: true }).catch(() => [])).filter(d => d.isDirectory()).map(d => d.name);
const looksLikeGame = dir => ['mods', 'resourcepacks', 'shaderpacks', 'options.txt', 'saves'].some(x => fs.existsSync(path.join(dir, x)));

// Foldery, w ktorych popularne launchery trzymaja instancje (Windows).
function roots({ appData, home, local }) {
  const docs = [path.join(home, 'Documents'), path.join(home, 'OneDrive', 'Documents'), path.join(home, 'OneDrive', 'Dokumenty'), path.join(home, 'Dokumenty')];
  return [
    ['Minecraft', [path.join(appData, '.minecraft')], 0],
    ['Feather', [path.join(appData, '.feather'), path.join(appData, 'feather'), path.join(local, 'feather-client'), path.join(appData, '.feather', 'instances')], 2],
    ['Fire Client', [path.join(appData, '.fireclient'), path.join(appData, 'fireclient'), path.join(appData, 'FireClient'), path.join(appData, 'Fire Client'), path.join(appData, '.fire-client'), path.join(local, 'fireclient'), path.join(local, 'FireClient'), path.join(local, 'Fire Client'), path.join(local, 'Programs', 'Fire Client'), path.join(home, '.fireclient'), path.join(home, 'FireClient')], 3],
    ['Badlion', [path.join(appData, '.minecraft', 'BLClient'), path.join(appData, 'Badlion Client'), path.join(local, 'Badlion Client')], 2],
    ['Lunar', [path.join(home, '.lunarclient', 'profiles'), path.join(home, '.lunarclient', 'offline'), path.join(home, '.lunarclient', 'settings', 'game')], 3],
    ['LabyMod', [path.join(appData, '.minecraft', 'labymod-neo'), path.join(appData, '.minecraft', 'LabyMod')], 2],
    ['Prism', [path.join(appData, 'PrismLauncher', 'instances'), path.join(local, 'Programs', 'PrismLauncher', 'instances')], 2],
    ['PolyMC', [path.join(appData, 'PolyMC', 'instances')], 2],
    ['MultiMC', [path.join(appData, 'MultiMC', 'instances'), path.join(home, 'MultiMC', 'instances')], 2],
    ['Modrinth', [path.join(appData, 'ModrinthApp', 'profiles'), path.join(appData, 'com.modrinth.theseus', 'profiles')], 1],
    ['CurseForge', [...docs.map(d => path.join(d, 'curseforge', 'minecraft', 'Instances')), path.join(home, 'curseforge', 'minecraft', 'Instances')], 1],
    ['ATLauncher', [path.join(appData, 'ATLauncher', 'instances'), path.join(home, 'ATLauncher', 'instances')], 1],
    ['GDLauncher', [path.join(appData, 'gdlauncher_next', 'instances'), path.join(appData, 'GDLauncher', 'instances'), path.join(appData, 'gdlauncher_carbon', 'data', 'instances')], 1],
    ['TLauncher', [path.join(appData, '.tlauncher'), path.join(appData, '.minecraft')], 0],
    ['SKLauncher', [path.join(appData, '.minecraft')], 0],
    ['Technic', [path.join(appData, '.technic', 'modpacks')], 1],
    ['Inne', [path.join(home, 'Desktop'), path.join(home, 'Downloads'), path.join(home, 'Documents')], 2],
  ];
}

// Szuka folderow gry do podanej glebokosci (takze w podfolderach .minecraft / minecraft).
async function scan(base, depth, found, seen) {
  const candidates = [base, path.join(base, '.minecraft'), path.join(base, 'minecraft')];
  for (const dir of candidates) {
    const key = path.resolve(dir).toLowerCase();
    if (!seen.has(key) && looksLikeGame(dir)) { seen.add(key); found.push(dir); }
  }
  if (depth <= 0) return;
  for (const name of (await dirs(base)).slice(0, 200)) {
    if (/^(node_modules|windows|program files|appdata)$/i.test(name)) continue;
    await scan(path.join(base, name), depth - 1, found, seen);
  }
}

async function findSources({ appData, home, local = path.join(home, 'AppData', 'Local') }) {
  const result = [], seen = new Set();
  for (const [label, bases, depth] of roots({ appData, home, local })) {
    for (const base of bases) {
      const found = [];
      await scan(base, depth, found, seen);
      for (const dir of found) {
        const rel = path.relative(base, dir).split(path.sep).filter(x => x && !/^\.?minecraft$/i.test(x)).join(' / ');
        result.push({ label: rel && depth ? `${label}: ${rel}` : label, dir });
      }
    }
  }
  // Rezerwa: kazdy folder z "fire" w nazwie w AppData, Local i katalogu domowym.
  for (const root of [appData, local, home]) {
    for (const name of await dirs(root)) {
      if (!/fire/i.test(name) || /firefox|firewall|fireworks/i.test(name)) continue;
      const found = [];
      await scan(path.join(root, name), 3, found, seen);
      for (const dir of found) {
        const rel = path.relative(path.join(root, name), dir).split(path.sep).filter(x => x && !/^\.?minecraft$/i.test(x)).join(' / ');
        result.push({ label: rel ? `Fire Client: ${rel}` : 'Fire Client', dir });
      }
    }
  }
  return result;
}

const list = async p => (await fsp.readdir(p, { withFileTypes: true }).catch(() => []));

// Kopiuje bez nadpisywania; dowiazania sa pomijane.
async function copyNew(from, to, result) {
  const stat = await fsp.lstat(from).catch(() => null);
  if (!stat || stat.isSymbolicLink()) return;
  if (stat.isDirectory()) {
    for (const e of await list(from)) await copyNew(path.join(from, e.name), path.join(to, e.name), result);
  } else if (fs.existsSync(to)) result.kept++;
  else {
    await fsp.mkdir(path.dirname(to), { recursive: true });
    await fsp.copyFile(from, to, fs.constants.COPYFILE_EXCL);
    result.copied++;
  }
}

async function importFrom(source, target, version, what) {
  const result = { copied: 0, kept: 0, skipped: [] };
  await fsp.mkdir(target, { recursive: true });
  if (what.includes('mods')) {
    const have = new Set();
    for (const e of await list(path.join(target, 'mods')))
      if (e.name.endsWith('.jar')) have.add((await modInfo(path.join(target, 'mods', e.name)))?.id);
    for (const e of await list(path.join(source, 'mods'))) {
      if (!e.isFile() || !e.name.endsWith('.jar')) continue;
      const from = path.join(source, 'mods', e.name);
      const info = await modInfo(from);
      if (!info) result.skipped.push(`${e.name} (to nie mod Fabric)`);
      else if (!fitsVersion(info.depends?.minecraft, version)) result.skipped.push(`${e.name} (inna wersja gry)`);
      else if (have.has(info.id)) result.kept++;
      else { have.add(info.id); await copyNew(from, path.join(target, 'mods', e.name), result); }
    }
  }
  for (const folder of ['resourcepacks', 'shaderpacks', 'config', 'screenshots'])
    if (what.includes(folder)) await copyNew(path.join(source, folder), path.join(target, folder), result);
  // Ustawienia i serwery zastepuja obecne, ale stara wersja zostaje jako .bak.
  for (const [key, file] of [['options', 'options.txt'], ['servers', 'servers.dat']]) {
    const from = path.join(source, file), to = path.join(target, file);
    if (!what.includes(key) || !fs.existsSync(from)) continue;
    if (fs.existsSync(to)) await fsp.copyFile(to, to + '.bak');
    await fsp.copyFile(from, to);
    result.copied++;
  }
  return result;
}

// Przed startem: wylacza recznie dodane mody, ktore dubluja te pobrane przez launcher.
async function disableDuplicates(modDir, managed) {
  const ids = new Set();
  for (const name of managed) ids.add((await modInfo(path.join(modDir, name)))?.id);
  const disabled = [];
  for (const e of await list(modDir)) {
    if (!e.name.endsWith('.jar') || managed.includes(e.name)) continue;
    const id = (await modInfo(path.join(modDir, e.name)))?.id;
    if (id && ids.has(id)) {
      await fsp.rename(path.join(modDir, e.name), path.join(modDir, e.name + '.disabled'));
      disabled.push(e.name);
    }
  }
  return disabled;
}

module.exports = { readFromZip, modInfo, fitsVersion, findSources, importFrom, disableDuplicates };
