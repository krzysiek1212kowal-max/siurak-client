const $ = s => document.querySelector(s);
const status = t => ($('#status').textContent = t);
const hint = t => ($('#skinHint').textContent = t);
const off = new Set(JSON.parse(localStorage.getItem('off') || '[]'));
const view = SkinView.create($('#stage'));
const THEMES = [['red', 'Czerwony', '#e0182d'], ['green', 'Zielony', '#1fbf5b'], ['purple', 'Fioletowy', '#8b3dff'], ['grey', 'Czarno-szary', '#b4b4be'], ['babyblue', 'Baby blue', '#7cc8ff']];
let theme = localStorage.getItem('theme');
if (!THEMES.some(t => t[0] === theme)) theme = 'red';
function applyTheme(id) {
  theme = id;
  document.documentElement.dataset.theme = id;
  localStorage.setItem('theme', id);
  if (typeof current !== 'undefined' && !current.url) { current.img = view.fallback(); drawSkin(); }
  document.querySelectorAll('.swatch').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
}
document.documentElement.dataset.theme = theme;
const goTab = name => $(`nav [data-tab=${name}]`).click();
document.querySelectorAll('[data-go]').forEach(b => (b.onclick = () => goTab(b.dataset.go)));
const DEFAULT_HINT = $('#skinHint').textContent;
let loggedIn = false, isOffline = false, slugs = [], cfg;
let current = { img: view.fallback(), slim: false }; // skin na koncie
let pending = null;                                  // podglad przed zapisem

document.querySelectorAll('nav [data-tab]').forEach(b => (b.onclick = () => {
  document.querySelectorAll('nav [data-tab], section').forEach(e => e.classList.remove('on'));
  b.classList.add('on');
  $('#' + b.dataset.tab).classList.add('on');
}));

async function call(name, arg) {
  const r = await window.siurak.call(name, arg);
  if (!r.ok) throw new Error(r.error);
  return r.data;
}

const loadImage = src => new Promise((ok, fail) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error('Nie można odczytać obrazka.'));
  img.src = src;
});

function drawSkin() {
  const s = pending || current;
  view.show(s.img, s.slim);
  $('#slim').checked = s.slim;
  $('#apply').hidden = $('#cancel').hidden = !pending;
  $('#apply').disabled = !loggedIn || isOffline;
  const g = $('#face').getContext('2d');
  g.clearRect(0, 0, 8, 8);
  g.drawImage(current.img, 8, 8, 8, 8, 0, 0, 8, 8);
}

async function account(user) {
  loggedIn = !!user;
  isOffline = !!user?.offline;
  $('#who').textContent = user ? user.name : 'Niezalogowany';
  $('#nametag').textContent = user ? user.name : 'Niezalogowany';
  $('#login').textContent = user ? 'Wyloguj' : 'Zaloguj się';
  $('#nick').hidden = $('#offline').hidden = !!user;
  $('#nametag').textContent = user ? user.name + (user.offline ? ' (offline)' : '') : 'Niezalogowany';
  $('#play').disabled = !user;
  current = user?.skin
    ? { img: await loadImage(user.skin.url), slim: user.skin.slim, url: user.skin.url }
    : { img: view.fallback(), slim: false };
  if (user) status('Gotowe do gry.');
  drawSkin();
  if (!user && $('#nick').value.trim()) nickPreview();
}

async function preview(file) {
  try {
    if (!file || file.type !== 'image/png' || file.size > 100000) throw new Error('Wybierz skin w formacie PNG.');
    const url = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
    const img = await loadImage(url);
    if (img.width !== 64 || ![32, 64].includes(img.height)) throw new Error('Skin musi mieć 64×64 lub 64×32 piksele.');
    pending = { img, url, slim: $('#slim').checked };
    hint(loggedIn ? 'To tylko podgląd. Zapisz przyciskiem „Ustaw na koncie”.' : 'To tylko podgląd. Zaloguj się, żeby zapisać.');
    drawSkin();
  } catch (e) { hint(e.message); }
}

$('#pick').onclick = () => $('#file').click();
$('#file').onchange = e => { preview(e.target.files[0]); e.target.value = ''; };
document.onpaste = e => {
  const file = [...e.clipboardData.files][0];
  if (file) preview(file);
};
document.ondragover = e => { e.preventDefault(); $('#stage').classList.add('over'); };
document.ondragleave = e => { if (!e.relatedTarget) $('#stage').classList.remove('over'); };
document.ondrop = e => {
  e.preventDefault();
  $('#stage').classList.remove('over');
  preview(e.dataTransfer.files[0]);
};
$('#slim').onchange = () => {
  (pending || current).slim = $('#slim').checked;
  // Zmiana modelu obecnego skina tez wymaga zapisu na koncie.
  if (!pending && current.url) pending = { ...current };
  drawSkin();
};
$('#cancel').onclick = () => {
  if (pending && current.url === pending.url) current.slim = !pending.slim;
  pending = null;
  hint(DEFAULT_HINT);
  drawSkin();
};
$('#apply').onclick = async () => {
  $('#apply').disabled = true;
  try {
    await call('skin', { dataUrl: pending.url, slim: pending.slim });
    current = pending;
    pending = null;
    hint('Skin zapisany na koncie.');
  } catch (e) { hint(e.message); }
  drawSkin();
};

$('#login').onclick = async () => {
  $('#login').disabled = true;
  try {
    if (loggedIn) { await call('logout'); pending = null; await account(null); status('Wylogowano.'); }
    else await account(await call('login'));
  } catch (e) { status(e.message); }
  $('#login').disabled = false;
};

$('#offline').onclick = async () => {
  try {
    const name = $('#nick').value.trim();
    await account(await call('offline', { name }));
    localStorage.setItem('nick', name);
    status('Tryb offline. Zaloguj się na konto w grze (przycisk Account Switcher).');
  } catch (e) { status(e.message); }
};
$('#nick').value = localStorage.getItem('nick') || '';

// Skin na srodku = skin gracza o wpisanym nicku (jesli to konto premium).
let nickTimer, nickSeq = 0;
async function nickPreview() {
  if (loggedIn) return;
  const name = $('#nick').value.trim(), seq = ++nickSeq;
  $('#nametag').textContent = name || 'Niezalogowany';
  let skin = null;
  try { skin = name ? await call('skinByName', { name }) : null; } catch {}
  if (seq !== nickSeq || loggedIn) return;
  current = skin ? { img: await loadImage(skin.url), slim: skin.slim } : { img: view.fallback(), slim: false };
  if (!pending) hint(name && !skin ? 'Nie znaleziono skina premium dla tego nicku.' : DEFAULT_HINT);
  drawSkin();
}
$('#nick').oninput = () => { clearTimeout(nickTimer); nickTimer = setTimeout(nickPreview, 600); };
if ($('#nick').value) nickPreview();

$('#play').onclick = async () => {
  $('#play').disabled = true;
  $('#bar').classList.add('busy');
  try {
    const r = await call('play', { slugs: slugs.filter(s => !off.has(s)), memoryMb: $('#ram').value, theme, version: $('#version').value });
    status(`Gra uruchomiona. Zainstalowane mody: ${r.installed}.` +
      (r.skipped.length ? '\nPominięte: ' + r.skipped.map(s => `${s.slug} (${s.reason})`).join(', ') : ''));
  } catch (e) { status(e.message); }
  $('#bar').classList.remove('busy');
  $('#play').disabled = !loggedIn;
};

window.siurak.on('status', status);
window.siurak.on('code', c => status(`Wejdź na ${c.url} i wpisz kod: ${c.code}`));

const pretty = slug => slug.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');

function showMods() {
  const v = $('#version').value;
  const groups = v === '1.8.9' || v === '1.12.2' ? cfg.legacyMods : cfg.mods;
  const query = $('#search').value.trim().toLowerCase();
  slugs = Object.values(groups).flat();
  const summary = () => {
    const on = slugs.filter(s => !off.has(s)).length;
    $('#sMods').textContent = on;
    $('#count').textContent = `Minecraft ${v} · włączone ${on} z ${slugs.length}`;
    $('#info').replaceChildren(...[`Minecraft ${v}`, 'Fabric', `${on} modów wybranych`].map(t => {
      const chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = t; return chip;
    }));
  };
  $('#list').replaceChildren();
  for (const [group, list] of Object.entries(groups)) {
    const found = list.filter(s => s.includes(query) || pretty(s).toLowerCase().includes(query));
    if (!found.length) continue;
    const h = document.createElement('h3'); h.textContent = group;
    const grid = document.createElement('div'); grid.className = 'grid';
    for (const slug of found) {
      const label = document.createElement('label'); label.className = 'mod';
      const icon = document.createElement('i'); icon.textContent = slug[0].toUpperCase();
      const name = document.createElement('span'); name.textContent = pretty(slug); name.title = slug;
      const box = document.createElement('input'); box.type = 'checkbox'; box.className = 'switch'; box.checked = !off.has(slug);
      box.onchange = () => {
        box.checked ? off.delete(slug) : off.add(slug);
        localStorage.setItem('off', JSON.stringify([...off]));
        summary();
      };
      label.append(icon, name, box); grid.append(label);
    }
    $('#list').append(h, grid);
  }
  summary();
  document.querySelectorAll('#quick button').forEach(b => b.classList.toggle('on', b.textContent === v));
}

function setAll(enabled) {
  for (const s of slugs) enabled ? off.delete(s) : off.add(s);
  localStorage.setItem('off', JSON.stringify([...off]));
  showMods();
}
$('#allOn').onclick = () => setAll(true);
$('#allOff').onclick = () => setAll(false);
$('#search').oninput = showMods;

let chosen = null;
function showSources(found) {
  chosen = null;
  $('#doImport').disabled = true;
  $('#sources').replaceChildren(...found.map(s => {
    const label = document.createElement('label'); label.className = 'mod';
    const radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'source';
    radio.onchange = () => { chosen = s.id; $('#doImport').disabled = false; };
    const name = document.createElement('span'); name.textContent = s.label; label.title = s.dir;
    label.append(radio, name);
    return label;
  }));
  $('#impStatus').textContent = found.length ? '' : 'Nie znaleziono instalacji. Wskaż folder ręcznie.';
}
async function loadSources(name) {
  try { showSources(await call(name)); } catch (e) { $('#impStatus').textContent = e.message; }
}
$('#rescan').onclick = () => loadSources('sources');
$('#browse').onclick = () => loadSources('browse');
document.querySelector('nav [data-tab=import]').addEventListener('click', () => {
  $('#impTarget').textContent = `Cel: Minecraft ${$('#version').value} (wersję zmienisz w zakładce Graj).`;
  loadSources('sources');
});
$('#doImport').onclick = async () => {
  $('#doImport').disabled = true;
  $('#impStatus').textContent = 'Kopiowanie…';
  try {
    const what = [...document.querySelectorAll('#what input:checked')].map(i => i.value);
    const r = await call('import', { id: chosen, version: $('#version').value, what });
    $('#impStatus').textContent = `Skopiowane pliki: ${r.copied}. Już były: ${r.kept}.` +
      (r.skipped.length ? '\nPominięte:\n' + r.skipped.join('\n') : '');
  } catch (e) { $('#impStatus').textContent = e.message; }
  $('#doImport').disabled = false;
};

for (const [id, name, color] of THEMES) {
  const b = document.createElement('button'); b.className = 'swatch'; b.dataset.id = id; b.title = name;
  b.style.setProperty('--c', color); b.setAttribute('aria-label', name);
  const label = document.createElement('span'); label.textContent = name; b.append(label);
  b.onclick = () => applyTheme(id);
  $('#themes').append(b);
}
applyTheme(theme);

(async () => {
  drawSkin();
  cfg = await call('init');
  const select = $('#version');
  for (const v of cfg.versions) select.add(new Option(v, v));
  const saved = localStorage.getItem('version');
  select.value = cfg.versions.includes(saved) ? saved : cfg.version;
  select.onchange = () => { localStorage.setItem('version', select.value); showMods(); };
  $('#sVer').textContent = cfg.versions.length;
  const quick = [...new Set([cfg.version, '1.21.11', '1.19.4', '1.17.1', '1.12.2', '1.8.9'])].filter(v => cfg.versions.includes(v));
  for (const v of quick) {
    const b = document.createElement('button'); b.className = 'ghost'; b.textContent = v;
    b.onclick = () => { select.value = v; select.onchange(); };
    $('#quick').append(b);
  }
  showMods();
  const ram = $('#ram');
  const gb = mb => (mb / 1024).toFixed(mb % 1024 ? 1 : 0) + ' GB';
  ram.max = cfg.ram.maxMb;
  const savedRam = Number(localStorage.getItem('ram'));
  ram.value = Math.min(cfg.ram.maxMb, savedRam || cfg.ram.recommendedMb);
  $('#ramInfo').textContent = `Twój komputer ma ${gb(cfg.ram.totalMb)} RAM. Maksimum dla gry: ${gb(cfg.ram.maxMb)} (2 GB zostaje dla systemu). Zalecane: ${gb(cfg.ram.recommendedMb)}.`;
  $('#ramAuto').onclick = () => { ram.value = cfg.ram.recommendedMb; ram.oninput(); };
  const show = () => ($('#ramText').textContent = $('#sRam').textContent = gb(Number(ram.value)));
  ram.oninput = () => { show(); localStorage.setItem('ram', ram.value); };
  show();
  try { const user = await call('restore'); if (user) await account(user); } catch (e) { status(e.message); }
})();

