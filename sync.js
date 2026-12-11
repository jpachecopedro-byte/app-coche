'use strict';
/* ===================== Sincronización con Google Drive =====================
   Los datos viven en el móvil (IndexedDB). Al sincronizar se fusionan con el archivo
   «Mi garaje/mi-garaje-datos.json» de tu Drive registro a registro (gana el cambio más
   reciente) y las fotos van a «Mi garaje/Fotos». Así el ordenador y el móvil quedan iguales. */
const GCFG = { clientId: '70567670486-otcp0bf5isk84emgg1hp2ri81e0dicdo.apps.googleusercontent.com' }; // Puedes dejar aquí tu ID de cliente para no tener que escribirlo en cada dispositivo
const IN_CLAUDE = (() => { try { return !!(window.claude && window.claude.use) || /claude\.ai|claudeusercontent|anthropic/.test(location.hostname); } catch (e) { return true; } })();
const DATA_NAME = 'mi-garaje-datos.json';
const API = 'https://www.googleapis.com';
const SETUP_HTML = `<ol class="steps">
<li>Entra en <b>console.cloud.google.com</b> con tu cuenta de Google y crea un proyecto nuevo (por ejemplo «Mi garaje»).</li>
<li>En «APIs y servicios» › «Biblioteca», busca <b>Google Drive API</b> y pulsa «Habilitar».</li>
<li>Configura la <b>pantalla de consentimiento</b> (o «Google Auth Platform»): tipo <b>Externo</b>, nombre «Mi garaje» y tu correo. En «Público» o «Usuarios de prueba», añade tu propio correo.</li>
<li>En «Credenciales» (o «Clientes»), crea un <b>ID de cliente de OAuth</b> de tipo <b>Aplicación web</b>. En «Orígenes de JavaScript autorizados» pon la dirección donde tienes la app, por ejemplo <b>https://tuusuario.github.io</b>.</li>
<li>Copia el ID de cliente (termina en <b>.apps.googleusercontent.com</b>) y pégalo aquí arriba.</li></ol>`;

const Drive = {
  token: null, exp: 0, busy: false, state: 'off',
  usable() { return !IN_CLAUDE && location.protocol === 'https:'; },
  cid() { return (S.sync && S.sync.clientId) || GCFG.clientId; },
  async gis() {
    if (window.google && google.accounts && google.accounts.oauth2) return;
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = res; s.onerror = () => rej(new Error('nogis')); document.head.appendChild(s); });
  },
  valid() { return this.token && Date.now() < this.exp - 60000; },
  async auth() {
    if (this.valid()) return;
    await this.gis();
    await new Promise((res, rej) => {
      const tc = google.accounts.oauth2.initTokenClient({
        client_id: this.cid(), scope: 'https://www.googleapis.com/auth/drive.file',
        callback: r => { if (r.error) return rej(new Error(r.error)); this.token = r.access_token; this.exp = Date.now() + (+r.expires_in || 3600) * 1000; res(); },
        error_callback: e => rej(new Error(e && e.type || 'popup'))
      });
      tc.requestAccessToken({ prompt: S.sync.on ? '' : 'consent', hint: S.sync.email || undefined });
    });
  },
  async req(url, opt = {}) {
    if (!this.valid()) throw new Error('expired');
    const r = await fetch(url, { ...opt, headers: { Authorization: 'Bearer ' + this.token, ...(opt.headers || {}) } });
    if (r.status === 401) { this.token = null; throw new Error('expired'); }
    if (r.status === 404) throw new Error('notfound');
    if (!r.ok) throw new Error('drive' + r.status);
    return r;
  },
  async find(q) { const out = []; let pt = ''; do { const r = await (await this.req(`${API}/drive/v3/files?` + new URLSearchParams({ q, fields: 'nextPageToken,files(id,name)', pageSize: '1000', spaces: 'drive', ...(pt ? { pageToken: pt } : {}) }))).json(); out.push(...(r.files || [])); pt = r.nextPageToken; } while (pt); return out; },
  async folder(name, parent) {
    const q = `name='${name}' and mimeType='application/vnd.google-apps.folder' and trashed=false` + (parent ? ` and '${parent}' in parents` : '');
    const f = await this.find(q); if (f[0]) return f[0].id;
    const r = await this.req(`${API}/drive/v3/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: 'application/vnd.google-apps.folder', ...(parent ? { parents: [parent] } : {}) }) });
    return (await r.json()).id;
  },
  async upload(name, parent, blob, id) {
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify(id ? {} : { name, parents: [parent] })], { type: 'application/json' }));
    fd.append('file', blob);
    const r = await this.req(id ? `${API}/upload/drive/v3/files/${id}?uploadType=multipart&fields=id` : `${API}/upload/drive/v3/files?uploadType=multipart&fields=id`, { method: id ? 'PATCH' : 'POST', body: fd });
    return (await r.json()).id;
  },
  get(id) { return this.req(`${API}/drive/v3/files/${id}?alt=media`); },
  del(id) { return this.req(`${API}/drive/v3/files/${id}`, { method: 'DELETE' }); }
};

function mergeState(R) {
  const del = { ...S.del }; Object.entries(R.del || {}).forEach(([k, v]) => { if (!del[k] || del[k] < v) del[k] = v; });
  SYNC_COLS.forEach(k => {
    const m = new Map();
    [...(S[k] || []), ...(R[k] || [])].forEach(r => { const o = m.get(r.id); if (!o || (r.u || 0) > (o.u || 0)) m.set(r.id, r); });
    S[k] = [...m.values()].filter(r => !(del[r.id] && del[r.id] >= (r.u || 0)));
  });
  S.del = del;
  if ((R.settingsU || 0) > (S.settingsU || 0)) { S.settings = { ...S.settings, ...R.settings }; S.settingsU = R.settingsU; }
  if (!S.cars.find(c => c.id === S.activeCar)) S.activeCar = S.cars[0]?.id || null;
}
const syncable = () => { const o = { settings: S.settings, settingsU: S.settingsU, del: S.del }; SYNC_COLS.forEach(k => o[k] = S[k]); return o; };
const photoRefs = () => new Set([...S.cars.flatMap(c => [...(c.photos || []), ...(c.docs || []).map(d => d.photo)]), ...S.maint.flatMap(m => m.photos || [])].filter(Boolean));
const blobToData = b => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });

function setSyncUI(st) {
  Drive.state = st;
  const b = $('#syncBtn'); if (!b) return;
  b.hidden = !S.sync.on;
  b.className = 'iconbtn sync ' + st;
  b.title = { ok: 'Sincronizado', busy: 'Sincronizando…', need: 'Toca para sincronizar', err: 'Error al sincronizar' }[st] || '';
}
let autoT = null;
onSaved = () => { if (S.sync && S.sync.on && Drive.valid()) { clearTimeout(autoT); autoT = setTimeout(() => syncNow(false), 8000); } else if (S.sync && S.sync.on) setSyncUI('need'); };

async function syncNow(interactive) {
  if (Drive.busy || !Drive.usable()) return;
  if (!Drive.cid()) { toast('Primero pon el ID de cliente en Ajustes'); go('ajustes'); return; }
  if (!interactive && !Drive.valid()) { setSyncUI('need'); return; }
  Drive.busy = true; setSyncUI('busy');
  try {
    if (interactive) await Drive.auth();
    let root, pf, files;
    for (let tries = 0; ; tries++) {
      try {
        root = S.sync.folderId || await Drive.folder('Mi garaje');
        pf = S.sync.photosId || await Drive.folder('Fotos', root);
        files = await Drive.find(`'${root}' in parents and name='${DATA_NAME}' and trashed=false`);
        break;
      } catch (e) { if (e.message === 'notfound' && tries === 0) { S.sync.folderId = S.sync.photosId = null; continue; } throw e; }
    }
    S.sync.folderId = root; S.sync.photosId = pf;
    if (!S.sync.email) try { S.sync.email = (await (await Drive.req(`${API}/drive/v3/about?fields=user(emailAddress)`)).json()).user.emailAddress; } catch (e) { }
    if (files[0]) { const remote = await (await Drive.get(files[0].id)).json(); if (remote && remote.state) mergeState(remote.state); }
    snapInit();
    // Fotos: sube las que faltan en Drive, baja las que faltan aquí y quita las que ya no se usan
    const rp = await Drive.find(`'${pf}' in parents and trashed=false`), rmap = new Map(rp.map(f => [f.name.replace(/\.jpg$/, ''), f.id])), refs = photoRefs();
    for (const id of refs) {
      const have = await Store.get('photos', id);
      if (!have && rmap.has(id)) await Store.put('photos', id, await blobToData(await (await Drive.get(rmap.get(id))).blob()));
      else if (have && !rmap.has(id)) await Drive.upload(id + '.jpg', pf, await (await fetch(have)).blob());
    }
    for (const [id, fid] of rmap) if (!refs.has(id)) await Drive.del(fid).catch(() => { });
    const body = new Blob([JSON.stringify({ app: 'mi-garaje', v: 3, at: new Date().toISOString(), state: syncable() })], { type: 'application/json' });
    await Drive.upload(DATA_NAME, root, body, files[0] && files[0].id);
    S.sync.on = true; S.sync.last = Date.now();
    await Store.put('kv', 'state', JSON.parse(JSON.stringify(S)));
    setSyncUI('ok'); render(true);
    if (interactive) toast('Sincronizado con Google Drive');
  } catch (e) {
    console.error(e);
    const m = e.message;
    if (m === 'expired' || m === 'popup_closed' || m === 'popup_failed_to_open') setSyncUI('need');
    else { setSyncUI('err'); toast(m === 'nogis' ? 'Sin conexión con Google' : m === 'access_denied' ? 'No diste permiso a Drive' : m.startsWith('drive') ? 'Drive ha dado un error, prueba otra vez' : 'No se pudo sincronizar'); }
  } finally { Drive.busy = false; }
}
async function unsync() {
  if (!await ask('¿Desconectar Google Drive? Los datos se quedan en este dispositivo y en tu Drive.', 'Desconectar')) return;
  try { if (Drive.token && window.google) google.accounts.oauth2.revoke(Drive.token, () => { }); } catch (e) { }
  Drive.token = null; S.sync = { clientId: S.sync.clientId }; save(); setSyncUI('off'); render(true);
}
