// Logika bez zaleznosci od Electrona (testowalna w czystym Node).
const path = require('path');

function allowed(rules, features = {}) {
  if (!rules) return true;
  let ok = false;
  for (const r of rules) {
    const os = !r.os || ((!r.os.name || r.os.name === 'windows') && (!r.os.arch || r.os.arch === 'x64') && !r.os.versionRange);
    const feat = !r.features || Object.entries(r.features).every(([k, v]) => !!features[k] === v);
    if (os && feat) ok = r.action === 'allow';
  }
  return ok;
}

function mavenPath(name) {
  const [group, artifact, version, classifier] = name.split(':');
  const file = `${artifact}-${version}${classifier ? '-' + classifier : ''}.jar`;
  return [...group.split('.'), artifact, version, file].join('/');
}

function expandArgs(list, vars) {
  const out = [];
  for (const a of list || []) {
    if (typeof a !== 'string' && !allowed(a.rules)) continue;
    for (const v of [].concat(typeof a === 'string' ? a : a.value))
      out.push(v.replace(/\$\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)));
  }
  return out;
}

function safeJoin(root, rel) {
  const full = path.resolve(root, rel);
  if (!full.startsWith(path.resolve(root) + path.sep)) throw new Error('Niedozwolona ścieżka: ' + rel);
  return full;
}

// Dobiera mody dla wersji gry, dociaga wymagane zaleznosci, odrzuca konflikty.
async function resolveMods(slugs, gameVersion, getJson, loader = 'fabric') {
  const api = 'https://api.modrinth.com/v2';
  const q = `loaders=${encodeURIComponent(JSON.stringify([loader]))}&game_versions=${encodeURIComponent(JSON.stringify([gameVersion]))}`;
  const chosen = new Map(); // project_id -> wersja
  const skipped = [];

  async function latest(idOrSlug) {
    const list = await getJson(`${api}/project/${idOrSlug}/version?${q}`);
    return list.find(v => v.version_type === 'release') || list[0];
  }

  for (const slug of slugs) {
    const batch = new Map();
    const visit = async (id, exact) => {
      const v = exact ? await getJson(`${api}/version/${exact}`) : await latest(id);
      if (!v || !v.game_versions.includes(gameVersion)) throw new Error(`brak wersji dla ${gameVersion}`);
      if (chosen.has(v.project_id) || batch.has(v.project_id)) return;
      batch.set(v.project_id, v);
      for (const d of v.dependencies || [])
        if (d.dependency_type === 'required') await visit(d.project_id, d.version_id);
    };
    try {
      await visit(slug);
      const all = [...chosen.values(), ...batch.values()];
      const ids = new Set(all.map(v => v.project_id));
      const clash = all.some(v => (v.dependencies || []).some(d => d.dependency_type === 'incompatible' && ids.has(d.project_id)));
      if (clash) throw new Error('konflikt z innym modem');
      for (const [k, v] of batch) chosen.set(k, v);
    } catch (e) {
      skipped.push({ slug, reason: e.message });
    }
  }

  const files = [...chosen.values()].map(v => {
    const f = v.files.find(x => x.primary) || v.files[0];
    return { url: f.url, name: path.basename(f.filename), sha1: f.hashes.sha1 };
  });
  return { files, skipped };
}

const isLegacy = v => v === '1.8.9' || v === '1.12.2';

// 1.8.9, 1.12.2, 1.17.1 oraz wszystkie wydania od 1.18 w gore.
function supported(id) {
  if (!/^\d+\.\d+(\.\d+)?$/.test(id)) return false;
  const [major, minor] = id.split('.').map(Number);
  return isLegacy(id) || id === '1.17.1' || major > 1 || minor >= 18;
}

function jvmFlags(javaMajor) {
  const f = [javaMajor >= 21 ? '-XX:+UseZGC' : '-XX:+UseG1GC'];
  if (javaMajor >= 25) f.push('-XX:+UseCompactObjectHeaders');
  return f;
}

// Biblioteki Fabrica maja pierwszenstwo przed ta sama biblioteka z gry.
const libKey = name => name.split(':').filter((_, i) => i !== 2).join(':');

// Skin musi byc plikiem PNG 64x64 albo 64x32.
function checkSkin(buf) {
  const png = buf.length > 24 && buf.length <= 100000 && buf.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (!png || buf.readUInt32BE(16) !== 64 || ![32, 64].includes(buf.readUInt32BE(20)))
    throw new Error('Skin musi być plikiem PNG 64×64 lub 64×32.');
  return buf;
}

// Nick offline: 3-16 znakow, litery, cyfry, podkreslenie. UUID jak w Minecraft (md5 "OfflinePlayer:nick").
function offlineSession(name) {
  if (!/^\w{3,16}$/.test(name)) throw new Error('Nick: 3-16 znaków (litery, cyfry, _).');
  const h = require('crypto').createHash('md5').update('OfflinePlayer:' + name).digest();
  h[6] = (h[6] & 0x0f) | 0x30; h[8] = (h[8] & 0x3f) | 0x80;
  return { name, uuid: h.toString('hex'), accessToken: '0', offline: true, skin: null };
}

// Limity pamieci gry (MB) zalezne od RAM komputera: zostaje min. 2 GB dla systemu.
function ramPlan(totalMb) {
  const max = Math.max(2048, Math.min(32768, Math.floor((totalMb - 2048) / 512) * 512));
  const rec = Math.min(max, Math.max(2048, Math.min(8192, Math.round(totalMb / 2 / 512) * 512)));
  return { totalMb, maxMb: max, recommendedMb: rec };
}

module.exports = { ramPlan, offlineSession, checkSkin, isLegacy, supported, jvmFlags, libKey, allowed, mavenPath, expandArgs, safeJoin, resolveMods };
