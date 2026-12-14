// Pobieranie gry, Javy, Fabrica i modow oraz uruchamianie (Windows x64).
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { allowed, mavenPath, expandArgs, safeJoin, resolveMods, isLegacy, supported, jvmFlags, libKey, menuModKey, fullModKey } = require('./core');
const { execFile } = require('child_process');
const { disableDuplicates } = require('./importer');
const run = require('util').promisify(execFile);

const MANIFEST = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const listVersions = async () => (await getJson(MANIFEST)).versions.filter(v => v.type === 'release' && supported(v.id)).map(v => v.id);

const UA = { 'User-Agent': 'ram-client/0.1.0' };

async function get(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`Pobieranie ${url}: ${res.status}`);
  return res;
}
const getJson = async url => (await get(url)).json();
const sha1 = buf => crypto.createHash('sha1').update(buf).digest('hex');

async function download(url, dest, hash) {
  try {
    const old = await fsp.readFile(dest);
    if (!hash || sha1(old) === hash) return dest;
  } catch {}
  const buf = Buffer.from(await (await get(url)).arrayBuffer());
  if (hash && sha1(buf) !== hash) throw new Error('Zła suma kontrolna: ' + url);
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  await fsp.writeFile(dest, buf);
  return dest;
}

async function pool(items, fn, size = 12) {
  let i = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

async function installJava(root, component, log) {
  log('Java…');
  const all = await getJson('https://launchermeta.mojang.com/v1/products/java-runtime/2ec0cc96c44e5a76b9c8b7c39df7210883d12871/all.json');
  const entry = all['windows-x64'][component]?.[0];
  if (!entry) throw new Error('Brak środowiska Java: ' + component);
  const manifest = await getJson(entry.manifest.url);
  const dir = path.join(root, 'runtime', component);
  const files = Object.entries(manifest.files).filter(([, f]) => f.type === 'file');
  await pool(files, ([rel, f]) => download(f.downloads.raw.url, safeJoin(dir, rel), f.downloads.raw.sha1));
  return path.join(dir, 'bin', 'javaw.exe');
}

async function launch({ root, version, instance, memoryMb, session, slugs, theme, log }) {
  log('Lista wersji…');
  const manifest = await getJson(MANIFEST);
  const entry = manifest.versions.find(v => v.id === version);
  if (!entry) throw new Error('Nie ma wersji ' + version);
  const meta = await getJson(entry.url);

  const legacy = isLegacy(version);
  const fabricMeta = legacy ? 'https://meta.legacyfabric.net/v2' : 'https://meta.fabricmc.net/v2';
  const loaders = await getJson(`${fabricMeta}/versions/loader/${version}`);
  if (!loaders.length) throw new Error('Fabric nie obsługuje ' + version);
  const loader = (loaders.find(l => l.loader.stable) || loaders[0]).loader.version;
  const fabric = await getJson(`${fabricMeta}/versions/loader/${version}/${loader}/profile/json`);

  log('Biblioteki…');
  const libDir = path.join(root, 'libraries');
  const nativesDir = path.join(root, 'natives', version);
  await fsp.mkdir(nativesDir, { recursive: true });
  const classpath = [];
  const seen = new Set();
  for (const lib of fabric.libraries) {
    const rel = mavenPath(lib.name);
    const base = (lib.url || 'https://libraries.minecraft.net/').replace(/\/?$/, '/');
    classpath.push(await download(base + rel, safeJoin(libDir, rel), lib.sha1));
    seen.add(libKey(lib.name));
  }
  for (const lib of meta.libraries) {
    if (!allowed(lib.rules)) continue;
    const a = lib.downloads?.artifact;
    if (a && !seen.has(libKey(lib.name))) classpath.push(await download(a.url, safeJoin(libDir, a.path), a.sha1));
    // Starsze wersje: biblioteki natywne trzeba rozpakowac (tar.exe jest w Windows).
    const native = lib.natives?.windows?.replace('${arch}', '64');
    const n = native && lib.downloads.classifiers?.[native];
    if (n) {
      const file = await download(n.url, safeJoin(libDir, n.path), n.sha1);
      await run(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', file, '-C', nativesDir]);
    }
  }
  const jar = path.join(root, 'versions', version, version + '.jar');
  classpath.push(await download(meta.downloads.client.url, jar, meta.downloads.client.sha1));

  log('Zasoby gry (za pierwszym razem długo)…');
  const assets = path.join(root, 'assets');
  const indexFile = await download(meta.assetIndex.url, path.join(assets, 'indexes', meta.assetIndex.id + '.json'), meta.assetIndex.sha1);
  const index = JSON.parse(await fsp.readFile(indexFile, 'utf8'));
  await pool(Object.values(index.objects), o => {
    const rel = `${o.hash.slice(0, 2)}/${o.hash}`;
    return download('https://resources.download.minecraft.net/' + rel, path.join(assets, 'objects', rel), o.hash);
  });

  const java = await installJava(root, meta.javaVersion.component, log);

  log('Mody…');
  // Osobny katalog gry, zeby nie ruszac .minecraft i recznie dodanych modow.
  const gameDir = path.join(root, 'instances', instance || version);
  const modDir = path.join(gameDir, 'mods');
  await fsp.mkdir(modDir, { recursive: true });
  // Wlasny mod RAM Client: pelny (26.x) albo samo menu z edytorem HUD (1.17-1.21.11).
  const bundled = path.join(__dirname, '..', 'bundled');
  const fullKey = legacy ? null : fullModKey(version);
  const fullJar = fullKey && path.join(bundled, `siurak-mod-${fullKey}.jar`);
  const hasFull = !!fullJar && fs.existsSync(fullJar);
  const menuKey = legacy ? null : menuModKey(version);
  const menuJar = menuKey && path.join(bundled, `ram-menu-${menuKey}.jar`);
  const hasMenu = !!menuJar && fs.existsSync(menuJar);
  // Z wlasnym modem pomijamy mody o tych samych funkcjach i klawiszach.
  if (hasFull) slugs = slugs.filter(s => s !== 'zoomify' && s !== 'freelook');
  const { files, skipped } = await resolveMods(hasFull || hasMenu ? [...new Set([...slugs, 'fabric-api'])] : slugs, version, getJson, legacy ? 'legacy-fabric' : 'fabric');
  await pool(files, f => download(f.url, safeJoin(modDir, f.name), f.sha1), 6);
  const listFile = path.join(gameDir, 'managed-mods.json');
  if (hasFull) {
    await fsp.writeFile(path.join(modDir, 'siurak-mod.jar'), await fsp.readFile(fullJar));
    files.push({ name: 'siurak-mod.jar' });
  }
  if (hasMenu) {
    await fsp.writeFile(path.join(modDir, 'ram-menu.jar'), await fsp.readFile(menuJar));
    files.push({ name: 'ram-menu.jar' });
  }
  const previous = await fsp.readFile(listFile, 'utf8').then(JSON.parse, () => []);
  const names = files.map(f => f.name);
  for (const old of previous) if (!names.includes(old)) await fsp.rm(safeJoin(modDir, old), { force: true });
  await fsp.writeFile(listFile, JSON.stringify(names));
  const disabled = await disableDuplicates(modDir, files.map(f => f.name));
  for (const name of disabled) skipped.push({ slug: name, reason: 'duplikat pobranego moda, wyłączony' });

  const vars = {
    auth_player_name: session.name, auth_uuid: session.uuid, auth_access_token: session.accessToken,
    auth_xuid: '', clientid: '', user_type: session.offline ? 'legacy' : 'msa', version_name: version, version_type: 'release',
    game_directory: gameDir, assets_root: assets, assets_index_name: meta.assetIndex.id,
    natives_directory: nativesDir,
    user_properties: '{}', auth_session: session.accessToken, game_assets: path.join(assets, 'virtual', 'legacy'), library_directory: libDir, classpath_separator: ';',
    launcher_name: 'ramclient', launcher_version: '0.1.0', classpath: classpath.join(';'),
  };
  // Oficjalna konfiguracja log4j (zabezpiecza stare wersje przed Log4Shell).
  const logCfg = meta.logging?.client;
  const logArgs = [];
  if (logCfg) {
    const file = await download(logCfg.file.url, safeJoin(path.join(assets, 'log_configs'), logCfg.file.id), logCfg.file.sha1);
    logArgs.push(logCfg.argument.replace('${path}', file));
  }
  // Wersje przed 1.13 nie maja sekcji "arguments".
  const jvmArgs = meta.arguments ? expandArgs(meta.arguments.jvm, vars)
    : [`-Djava.library.path=${nativesDir}`, '-cp', vars.classpath];
  const gameArgs = meta.arguments ? expandArgs(meta.arguments.game, vars)
    : expandArgs(meta.minecraftArguments.split(' '), vars);
  const args = [
    `-Xms${Math.min(512, memoryMb)}M`, `-Xmx${memoryMb}M`, ...jvmFlags(meta.javaVersion.majorVersion), ...logArgs,
    ...jvmArgs,
    ...expandArgs(fabric.arguments?.jvm, vars),
    fabric.mainClass,
    ...gameArgs,
    ...expandArgs(fabric.arguments?.game, vars),
  ];

  // Motyw z launchera trafia do ustawien moda w grze.
  try {
    const cfgFile = path.join(gameDir, 'config', 'siurak.json');
    const cfg = await fsp.readFile(cfgFile, 'utf8').then(JSON.parse, () => ({}));
    cfg.theme = theme || 'red';
    await fsp.mkdir(path.dirname(cfgFile), { recursive: true });
    await fsp.writeFile(cfgFile, JSON.stringify(cfg, null, 2));
  } catch {}

  log('Uruchamianie…');
  // Wyjscie gry (bledy Javy, awarie modow) trafia do pliku, zeby dalo sie sprawdzic, czemu sie nie uruchomila.
  const outFile = path.join(gameDir, 'ram-client-output.log');
  const fd = fs.openSync(outFile, 'w');
  const child = spawn(java, args, { cwd: gameDir, detached: true, stdio: ['ignore', fd, fd] });
  await new Promise((ok, fail) => { child.once('spawn', ok); child.once('error', fail); });
  // Jesli gra padnie w pierwszych sekundach, launcher zostaje i pokazuje blad (inaczej zamknalby sie razem z nia).
  const early = await new Promise(ok => {
    const t = setTimeout(() => ok(null), 8000);
    child.once('exit', code => { clearTimeout(t); ok(code); });
  });
  try { fs.closeSync(fd); } catch {}
  if (early !== null && early !== 0) {
    const tail = (await fsp.readFile(outFile, 'utf8').catch(() => '')).trim().split(/\r?\n/).slice(-12).join('\n');
    throw new Error(`Gra zamknęła się zaraz po starcie (kod ${early}).\n${tail}\nPełne logi: ${outFile}`);
  }
  child.unref();
  return { installed: files.length, skipped };
}

/** Czy instalator ma dla tej wersji wlasny mod (menu w grze). */
function menuAvailable(version) {
  if (isLegacy(version)) return false;
  const bundled = path.join(__dirname, '..', 'bundled');
  const full = fullModKey(version), menu = menuModKey(version);
  return !!((full && fs.existsSync(path.join(bundled, `siurak-mod-${full}.jar`))) || (menu && fs.existsSync(path.join(bundled, `ram-menu-${menu}.jar`))));
}

module.exports = { launch, listVersions, menuAvailable };
