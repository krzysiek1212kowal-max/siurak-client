// Logowanie Microsoft (device code) -> Xbox Live -> XSTS -> Minecraft.
const MS = 'https://login.microsoftonline.com/consumers/oauth2/v2.0';

async function post(url, body, form) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': form ? 'application/x-www-form-urlencoded' : 'application/json', Accept: 'application/json' },
    body: form ? new URLSearchParams(body) : JSON.stringify(body),
  });
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
}

async function must(label, p) {
  const r = await p;
  if (!r.ok) throw new Error(`${label}: błąd ${r.status} ${r.data.XErr || r.data.error || r.data.errorMessage || ''}`);
  return r.data;
}

async function deviceLogin(clientId, onCode) {
  const scope = 'XboxLive.signin offline_access';
  const d = await must('Microsoft', post(`${MS}/devicecode`, { client_id: clientId, scope }, true));
  onCode({ code: d.user_code, url: d.verification_uri });
  let wait = d.interval || 5;
  const end = Date.now() + d.expires_in * 1000;
  while (Date.now() < end) {
    await new Promise(r => setTimeout(r, wait * 1000));
    const r = await post(`${MS}/token`, { grant_type: 'urn:ietf:params:oauth:grant-type:device_code', client_id: clientId, device_code: d.device_code }, true);
    if (r.ok) return r.data;
    if (r.data.error === 'slow_down') wait += 5;
    else if (r.data.error !== 'authorization_pending') throw new Error('Logowanie przerwane: ' + r.data.error);
  }
  throw new Error('Kod logowania wygasł.');
}

const refresh = (clientId, token) =>
  must('Odświeżanie sesji', post(`${MS}/token`, { grant_type: 'refresh_token', client_id: clientId, refresh_token: token, scope: 'XboxLive.signin offline_access' }, true));

async function minecraftSession(msAccessToken) {
  const xbl = await must('Xbox Live', post('https://user.auth.xboxlive.com/user/authenticate', {
    Properties: { AuthMethod: 'RPS', SiteName: 'user.auth.xboxlive.com', RpsTicket: 'd=' + msAccessToken },
    RelyingParty: 'http://auth.xboxlive.com', TokenType: 'JWT',
  }));
  const xsts = await must('XSTS', post('https://xsts.auth.xboxlive.com/xsts/authorize', {
    Properties: { SandboxId: 'RETAIL', UserTokens: [xbl.Token] },
    RelyingParty: 'rp://api.minecraftservices.com/', TokenType: 'JWT',
  }));
  const mc = await must('Minecraft (czy aplikacja ma zgodę Mojang?)', post('https://api.minecraftservices.com/authentication/login_with_xbox', {
    identityToken: `XBL3.0 x=${xsts.DisplayClaims.xui[0].uhs};${xsts.Token}`,
  }));
  const res = await fetch('https://api.minecraftservices.com/minecraft/profile', { headers: { Authorization: 'Bearer ' + mc.access_token } });
  if (!res.ok) throw new Error('To konto nie ma Minecraft Java Edition.');
  const profile = await res.json();
  return { accessToken: mc.access_token, uuid: profile.id, name: profile.name, skin: activeSkin(profile) };
}

const activeSkin = profile => (profile.skins || []).find(s => s.state === 'ACTIVE') || null;

// Aktualny skin jako data URL (okno aplikacji nie laduje nic z sieci).
async function skinImage(skin) {
  if (!skin) return null;
  const url = new URL(skin.url);
  if (url.hostname !== 'textures.minecraft.net') return null;
  url.protocol = 'https:';
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = Buffer.from(await res.arrayBuffer()).toString('base64');
  return { url: 'data:image/png;base64,' + data, slim: skin.variant === 'SLIM' };
}

const skinCache = new Map();
// Skin dowolnego gracza premium po nicku (publiczne API Mojang).
async function skinByName(name) {
  name = String(name || '').trim();
  if (!/^\w{3,16}$/.test(name)) return null;
  const key = name.toLowerCase();
  if (skinCache.has(key)) return skinCache.get(key);
  let out = null;
  try {
    const r = await fetch('https://api.mojang.com/users/profiles/minecraft/' + encodeURIComponent(name));
    if (r.ok) {
      const { id } = await r.json();
      const p = await fetch('https://sessionserver.mojang.com/session/minecraft/profile/' + id);
      if (p.ok) {
        const prop = (await p.json()).properties?.find(x => x.name === 'textures');
        const skin = prop && JSON.parse(Buffer.from(prop.value, 'base64').toString()).textures?.SKIN;
        if (skin) out = await skinImage({ url: skin.url, variant: skin.metadata?.model === 'slim' ? 'SLIM' : 'CLASSIC' });
      }
    } else if (r.status !== 204 && r.status !== 404) return null; // blad chwilowy: bez cache
  } catch { return null; }
  skinCache.set(key, out);
  return out;
}

async function uploadSkin(accessToken, png, slim) {
  const form = new FormData();
  form.append('variant', slim ? 'slim' : 'classic');
  form.append('file', new Blob([png], { type: 'image/png' }), 'skin.png');
  const res = await fetch('https://api.minecraftservices.com/minecraft/profile/skins', {
    method: 'POST', headers: { Authorization: 'Bearer ' + accessToken }, body: form,
  });
  if (!res.ok) throw new Error('Nie udało się zmienić skina (błąd ' + res.status + '). Zaloguj się ponownie i spróbuj jeszcze raz.');
}

module.exports = { deviceLogin, refresh, minecraftSession, skinImage, skinByName, uploadSkin };
