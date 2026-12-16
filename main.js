'use strict';
/* ===================== Arranque, rutas y eventos ===================== */
const ROUTES = ['check', 'ayuda', 'garaje', 'inicio', 'repostajes', 'taller', 'km', 'avisos', 'ficha', 'stats', 'logros', 'ajustes', 'informes'];
const CAR_ROUTES = ['inicio', 'repostajes', 'taller', 'km', 'avisos', 'ficha', 'stats', 'check'];
const inCar = () => CAR_ROUTES.includes(R.tab) && !!car();
let DL = null;
const APP_VERSION = '5.5';
const NOVEDADES = 'Km recorridos más fiables y botón para reiniciar el contador (Km › Recorridos).';

function render(keepScroll) {
  CH = {}; chN = 0; applyLook();
  renderTop();
  const v = V[R.tab] || V.inicio;
  try { $('#view').innerHTML = v(); } catch (e) { console.error(e); $('#view').innerHTML = `<div class="sec"><p class="empty">Algo ha fallado al mostrar esta pantalla.</p></div>`; }
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.go === R.tab));
  $('#tabs').hidden = !inCar(); document.body.classList.toggle('notabs', !inCar());
  const c = car(), n = c ? tasksInfo(c).filter(x => x.level === 'over' || x.level === 'soon').length : 0, bd = $('#badge');
  bd.textContent = n; bd.hidden = !n;
  $('#fab').hidden = !inCar() || R.tab !== 'inicio';
  if (R.tab === 'km' && R.sub.km === 'calc') calcTrip();
  mountCharts(); hydratePhotos($('#view')); hydratePhotos($('#top'));
  requestAnimationFrame(() => requestAnimationFrame(() => $$('.odo .st').forEach(el => el.style.transform = `translateY(${-el.dataset.d * 10}%)`)));
  if (!keepScroll) window.scrollTo(0, 0);
}
function renderTop() {
  const c = car(), ic = inCar();
  $('#backBtn').hidden = !ic && !['informes', 'logros', 'ajustes', 'ayuda'].includes(R.tab);
  $('#topTitle').innerHTML = ic ? `<i class="sw" style="background:${safePaint(c.paint)}"></i><span>${esc(carName(c))}</span>${c.plate ? `<small>${esc(c.plate)}</small>` : ''}` : R.tab === 'garaje' ? '' : `<span>Mi garaje</span>`;
  setSyncUI(Drive.state);
}
function route() {
  let h = location.hash.slice(1) || 'garaje';
  if (h === 'calendario') { R.sub.avisos = 'cal'; h = 'avisos'; }
  R.tab = ROUTES.includes(h) ? h : 'garaje';
  if (CAR_ROUTES.includes(R.tab) && !car()) R.tab = 'garaje';
  render();
}
function go(r) { closeSheet(); if (location.hash === '#' + r) route(); else location.hash = r; }
function commit() { FM.saved = true; save(); closeSheet(); render(true); }
async function saveFile(name, data) {
  try {
    if (DL) { await DL.save({ filename: name, data }); return true; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: name.endsWith('.csv') ? 'text/csv' : name.endsWith('.json') ? 'application/json' : 'text/html' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); return true;
  } catch (e) {
    if (e && e.code === 'declined') return false;
    if (e && e.code === 'host_unavailable') toast('Esta app no deja guardar archivos: ábrelo en el navegador');
    else toast('No se pudo descargar el archivo');
    return false;
  }
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Copiado'); } catch (e) { toast('No se pudo copiar'); } }

/* Notificaciones: se lanzan al abrir la app y, si el móvil lo permite, en segundo plano (sw.js) */
async function checkNotifs(force) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const sent = new Set((await Store.get('kv', 'notified')) || []), reg = await navigator.serviceWorker?.ready, fresh = dueAlerts().filter(a => force || !sent.has(a.key));
    for (const a of fresh.slice(0, 6)) { const o = { body: a.body, tag: a.tag, icon: 'icon-192.png', badge: 'icon-192.png', data: { url: './#avisos' } }; reg ? await reg.showNotification(a.title, o) : new Notification(a.title, o); sent.add(a.key); }
    await Store.put('kv', 'notified', [...sent].slice(-400));
  } catch (e) { console.error(e); }
}
async function setupPeriodic() { try { const r = await navigator.serviceWorker.ready; if (r.periodicSync) await r.periodicSync.register('avisos', { minInterval: 12 * 3600 * 1000 }); } catch (e) { } }

const ACT = {
  close: closeSheet, closeLb: () => $('#lb').classList.remove('open'), menu: openMenu, quick: openQuick,
  openCar: b => { S.activeCar = b.dataset.id; save(); R.sub = { ...R.sub, km: 'historial', avisos: 'proximos', repostajes: 'lista', taller: 'lista', ficha: 'datos' }; R.q = ''; go('inicio'); },
  tplPickNew: b => openTask(null, b.dataset.k),
  per: b => { R.per = b.dataset.p; S.settings.per = R.per; save(); const y = window.scrollY; render(true); window.scrollTo(0, y); },
  help: b => openHelp(b.dataset.k),
  hideSetup: () => { car().setupHidden = true; save(); render(true); },
  goFotos: () => { R.sub.ficha = 'fotos'; go('ficha'); },
  setLook: b => { S.settings[b.dataset.k] = b.dataset.v; save(); render(true); },
  checkReset: () => { car().check = {}; save(); render(true); },
  checkAdd: () => { const v = $('#ck-new').value.trim(); if (!v) return; S.settings.checkExtra = [...(S.settings.checkExtra || []), v]; save(); render(true); },
  checkUpdate: async () => { try { const r = await navigator.serviceWorker?.getRegistration(); if (r) await r.update(); toast('Buscando la última versión…'); setTimeout(() => location.reload(), 1200); } catch (e) { location.reload(); } },
  ctLog: () => { const km = num($('#ct-km').value); if (!km) return toast('Pon los km del viaje'); openLog(null, { from: $('#ct-from').value, to: $('#ct-to').value, km, round: $('#ct-round').checked, id: null }); },
  newCar: () => openCar(), editCar: b => openCar(b.dataset.id),
  delCar: async b => { const c = S.cars.find(x => x.id === b.dataset.id); if (!await ask(`¿Eliminar el <b>${esc(carName(c))}</b> y todo su historial? No se puede deshacer.`, 'Eliminar', true)) return; const id = c.id; [...(c.photos || []), ...(c.docs || []).map(d => d.photo), ...byCar(S.maint, id).flatMap(m => m.photos || [])].forEach(p => Store.del('photos', p)); ['odo', 'fuel', 'maint', 'tasks', 'trips', 'log'].forEach(k => S[k] = S[k].filter(x => x.carId !== id)); S.cars = S.cars.filter(x => x.id !== id); S.activeCar = S.cars[0]?.id || null; save(); closeSheet(); go('garaje'); },
  newFuel: () => openFuel(), editFuel: b => openFuel(b.dataset.id), fuel: b => openFuelDetail(b.dataset.id),
  delFuel: async b => { if (!await ask('¿Borrar este repostaje?', 'Borrar', true)) return; S.fuel = S.fuel.filter(x => x.id !== b.dataset.id); commit(); },
  newMaint: () => openMaint(), editMaint: b => openMaint(b.dataset.id), maint: b => openMaintDetail(b.dataset.id),
  delMaint: async b => { if (!await ask('¿Borrar este mantenimiento y sus fotos?', 'Borrar', true)) return; const m = S.maint.find(x => x.id === b.dataset.id); (m.photos || []).forEach(p => Store.del('photos', p)); S.maint = S.maint.filter(x => x !== m); commit(); },
  newOdo: () => openOdo(), odo: b => openOdo(b.dataset.id),
  delOdo: async b => { if (!await ask('¿Borrar esta lectura?', 'Borrar', true)) return; S.odo = S.odo.filter(x => x.id !== b.dataset.id); commit(); },
  newTrip: () => openTrip(), trip: b => openTrip(b.dataset.id),
  delTrip: async b => { if (!await ask('¿Borrar este viaje habitual?', 'Borrar', true)) return; S.trips = S.trips.filter(x => x.id !== b.dataset.id); commit(); },
  newLog: () => openLog(), log: b => openLog(b.dataset.id),
  logFromTrip: b => openLog(null, S.trips.find(x => x.id === b.dataset.id)),
  kcalMove: b => { const base = R.kcal || today().slice(0, 7); R.kcal = addMonths(base + '-01', +b.dataset.n).slice(0, 7); R.kday = null; render(true); },
  kcalDay: b => { R.kday = b.dataset.d; render(true); },
  skipTrip: b => { const t = S.trips.find(x => x.id === b.dataset.id); t.skip = [...new Set([...(t.skip || []), b.dataset.d])]; save(); render(true); toast('Marcado como no hecho'); },
  unskipTrip: b => { const t = S.trips.find(x => x.id === b.dataset.id); t.skip = (t.skip || []).filter(x => x !== b.dataset.d); save(); render(true); },
  logOnDay: b => openLog(null, null, b.dataset.d),
  resetCount: async () => { if (!await ask('¿Reiniciar el contador de km recorridos? Empezará a contar desde ahora. No se borra nada: tus viajes, repostajes y lecturas se quedan.', 'Reiniciar')) return; const c = car(); c.countFrom = today(); c.countAt = Date.now(); save(); render(true); toast('Contador reiniciado'); },
  undoReset: () => { const c = car(); delete c.countFrom; delete c.countAt; save(); render(true); },
  logTplOnDay: b => openLog(null, S.trips.find(x => x.id === b.dataset.id), b.dataset.d),
  undoTripToday: async b => { const l = S.log.find(x => x.tplId === b.dataset.id && x.date === today()); if (!l || !await ask('¿Quitar el viaje de hoy del diario? Luego puedes volver a marcarlo.', 'Quitar')) return; S.log = S.log.filter(x => x !== l); save(); render(true); toast('Quitado. Si ya pusiste los km de antes de salir, vuelve a pulsar «Hecho hoy»'); },
  delLog: async b => { if (!await ask('¿Borrar este viaje del diario?', 'Borrar', true)) return; S.log = S.log.filter(x => x.id !== b.dataset.id); commit(); },
  newTask: () => openTask(), editTask: b => openTask(b.dataset.id),
  taskDone: async b => {
    const t = S.tasks.find(x => x.id === b.dataset.id); if (!t) return;
    if (t.carId !== S.activeCar) S.activeCar = t.carId;
    if (t.typeId) return openMaint(null, [t.typeId]);
    if (!await ask(`¿Marcar «${esc(t.name)}» como hecho hoy?`, 'Hecho')) return;
    markDone(t, today(), kmInfo(car()).est != null ? Math.round(kmInfo(car()).est) : null); save(); render(true); toast('Aviso puesto a cero');
  },
  tplBulk: openTplBulk, bulkAll: () => $$('input[name="bk"]:not(:disabled)').forEach(x => x.checked = true),
  tplPick: b => openTask(null, b.dataset.k || null),
  tkMode: b => { const f = b.closest('form'); f.elements['tk-mode'].value = b.dataset.m; $$('.seg button', f).forEach(x => x.classList.toggle('on', x === b)); $('#tk-date').hidden = b.dataset.m !== 'date'; },
  addAlert: b => { const i = $('#' + b.dataset.in), v = num(i.value); if (v == null || v < 0) return toast('Pon un número'); const box = $(`[data-alist="${b.dataset.l}"]`); if ($$(`input[name="${b.dataset.l}"]`).some(x => +x.value === v)) return; box.insertAdjacentHTML('beforeend', `<span class="achip">${fN(v)} ${b.dataset.u}<button type="button" data-act="rmAlert" aria-label="Quitar">${I('x')}</button><input type="hidden" name="${b.dataset.l}" value="${v}"></span>`); i.value = ''; },
  rmAlert: b => b.closest('.achip').remove(),
  ics: async () => { const cars = S.cars.filter(c => c.status !== 'vendido'); if (await saveFile(`Avisos Mi garaje ${today()}.ics`, icsAvisos(cars))) toast('Ábrelo con tu app de calendario'); },
  newType: () => openType(), editType: b => openType(b.dataset.id),
  newTypeInline: async () => { const n = await ask('¿Qué se ha hecho? Le pongo nombre y lo guardo para la próxima vez.', 'Crear', false, ''); if (!n) return; const t = { id: uid(), key: 'custom', custom: true, name: n, ic: 'wrench' }; S.types.push(t); $('#mt-picks').insertAdjacentHTML('afterbegin', typePick(t, true)); },
  delType: async b => { const n = S.maint.filter(m => (m.types || []).includes(b.dataset.id)).length; if (!await ask(n ? `Este tipo está en ${plural(n, 'mantenimiento', 'mantenimientos')}. Se quitará de ellos, pero los mantenimientos se quedan. ¿Borrarlo?` : '¿Borrar este tipo?', 'Borrar', true)) return; S.types = S.types.filter(t => t.id !== b.dataset.id); S.maint.forEach(m => m.types = (m.types || []).filter(x => x !== b.dataset.id)); S.tasks.forEach(t => { if (t.typeId === b.dataset.id) t.typeId = null; }); commit(); },
  doc: b => openDoc(b.dataset.id),
  delDoc: async b => { if (!await ask('¿Borrar este documento?', 'Borrar', true)) return; const c = car(), d = c.docs.find(x => x.id === b.dataset.id); Store.del('photos', d.photo); c.docs = c.docs.filter(x => x !== d); commit(); },
  addXRow: () => $('#xrows').insertAdjacentHTML('beforeend', extraRow()),
  sync: () => syncNow(true), unsync,
  setCid: () => { const v = $('#sy-cid').value.trim(); if (!/\.apps\.googleusercontent\.com$/.test(v)) return toast('Ese ID no parece correcto'); S.sync.clientId = v; save(); render(true); },
  clearCid: () => { S.sync = {}; save(); render(true); },
  notifOn: async () => { try { const p = await Notification.requestPermission(); if (p === 'granted') { await setupPeriodic(); checkNotifs(true); toast('Notificaciones activadas'); } else toast('No se han permitido'); } catch (e) { toast('Este navegador no deja'); } render(true); },
  testNotif: async () => { const r = await navigator.serviceWorker?.ready; (r ? r.showNotification('Mi garaje', { body: 'Así te llegarán los avisos.', icon: 'icon-192.png', badge: 'icon-192.png' }) : new Notification('Mi garaje', { body: 'Así te llegarán los avisos.' })); },
  delTask: async b => { if (!await ask('¿Quitar esta tarea del plan?', 'Quitar', true)) return; S.tasks = S.tasks.filter(x => x.id !== b.dataset.id); commit(); },
  sub: b => { R.sub[b.dataset.tab] = b.dataset.sub; if (R.tab !== b.dataset.tab) go(b.dataset.tab); else { const y = window.scrollY; render(true); window.scrollTo(0, Math.min(y, 0)); } },
  calMove: b => { const base = R.cal || today().slice(0, 7); R.cal = addMonths(base + '-01', +b.dataset.n).slice(0, 7); R.calSel = null; render(true); },
  calDay: b => { R.calSel = b.dataset.d; render(true); },
  range: b => { R.range = b.dataset.r; render(true); },
  lb: b => lightbox(b.dataset.id),
  rmPh: b => { FM.photos = FM.photos.filter(p => p !== b.dataset.id); if (FM.added.includes(b.dataset.id)) { Store.del('photos', b.dataset.id); FM.added = FM.added.filter(p => p !== b.dataset.id); } refreshThumbs(); },
  cover: b => { car().cover = b.dataset.id; save(); render(true); },
  delCarPhoto: async b => { if (!await ask('¿Borrar esta foto?', 'Borrar', true)) return; const c = car(); c.photos = c.photos.filter(p => p !== b.dataset.id); if (c.cover === b.dataset.id) c.cover = c.photos[0] || null; Store.del('photos', b.dataset.id); save(); render(true); },
  galMove: b => { const g = $('#gal'); if (g) g.scrollBy({ left: g.clientWidth * +b.dataset.n, behavior: 'smooth' }); },
  clearDemo: async () => { if (!await ask('¿Quitar los datos de ejemplo y empezar con los tuyos?', 'Empezar')) return; await Store.clear('photos'); S = { ...blank(), sync: S.sync }; snapInit(); save(); go('garaje'); },
  loadDemo: async () => { if (S.cars.length && !await ask('Esto sustituye lo que tienes en este dispositivo por los datos de ejemplo. ¿Seguro?', 'Cargar', true)) return; S = { ...demoState(), sync: {} }; snapInit(); save(); go('garaje'); },
  wipe: async () => { if (!await ask('¿Borrar <b>todos</b> los coches, datos y fotos de este dispositivo? No se puede deshacer. Si usas Google Drive, se desconecta y tu copia de Drive no se toca.', 'Borrar todo', true)) return; await Store.clear('photos'); S = blank(); snapInit(); save(); setSyncUI('off'); go('garaje'); },
  backup: async () => { const photos = Object.fromEntries(await Store.all('photos')); const ok = await saveFile(`Mi garaje copia ${today()}.json`, JSON.stringify({ app: 'mi-garaje', v: 2, date: today(), state: S, photos })); if (ok) toast('Copia descargada'); },
  rpSet: b => { R.rp[b.dataset.k] = b.dataset.v; if (b.dataset.k === 'type' && !['maint', 'all'].includes(b.dataset.v)) R.rp.task = ''; render(true); },
  rpLoad: b => { const p = S.reports.find(x => x.id === b.dataset.id); if (p) { R.rp = { ...R.rp, task: '', from: '', to: '', ...p }; render(true); } },
  rpSave: async () => { const r = buildReport(R.rp), n = await ask('Nombre de la plantilla', 'Guardar', false, r.title + (R.rp.q ? ' · ' + R.rp.q : '')); if (!n) return; const { type, period, car: cc, q, task, from, to, photos } = R.rp; S.reports.push({ id: uid(), name: n, type, period, car: cc, q, task, from, to, photos }); save(); render(true); toast('Plantilla guardada'); },
  rpHtml: async () => { const r = buildReport(R.rp); if (await saveFile(fileName(r, 'html'), await reportHTML(r, R.rp.photos))) toast('Informe descargado'); },
  rpCsv: async () => { const r = buildReport(R.rp), csv = reportCSV(r); if (!csv) return toast('No hay datos que exportar'); if (await saveFile(fileName(r, 'csv'), csv)) toast('CSV descargado'); },
  rpCopy: () => copyText(reportText(buildReport(R.rp)))
};

document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(g.dataset.go); return; }
  const a = e.target.closest('[data-act]'); if (!a) return;
  if (a.tagName === 'LABEL' || (a.tagName === 'IMG' && !ACT[a.dataset.act])) return;
  const fn = ACT[a.dataset.act]; if (fn) { e.preventDefault(); fn(a); }
});
$('#sheet').addEventListener('click', e => { if (e.target.classList.contains('sheet-bg')) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#lb').classList.contains('open')) $('#lb').classList.remove('open'); else if ($('#sheet').classList.contains('open')) closeSheet(); } });
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
  if (f.dataset.form === 'odo' && !f.elements['od-fix'].checked) {
    const c = car(), ki = kmInfo(c), km = num(f.elements['od-km'].value), ref = ki.est ?? ki.last?.km;
    if (km != null && ref != null && km - ref > 1000 && !f._asked) { f._asked = true; ask(`Son ${fKm(km - ref)} más de lo que calculaba. ¿Es una corrección (el número de antes estaba mal o llevabas tiempo sin apuntar)?`, 'Sí, es corrección').then(r => { if (r) f.elements['od-fix'].checked = true; f.requestSubmit(); }); return; }
  }
  const ok = { car: saveCar, fuel: saveFuel, maint: saveMaint, odo: saveOdo, trip: saveTrip, log: saveLog, task: saveTask, type: saveType, doc: saveDoc, bulk: saveBulk }[f.dataset.form](f);
  if (ok) { const isNewCar = f.dataset.form === 'car' && !f.dataset.id; commit(); if (isNewCar) go('inicio'); }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.calc) fuelCalc(t.dataset.calc);
  if (t.dataset.ct !== undefined || t.id === 'ct-round') calcTrip();
  if (t.id === 'fu-km') fuelKmHint();
  if (t.closest && t.closest('form[data-form="trip"]')) tripLive();
  if (t.id === 'lg-from' || t.id === 'lg-to') $('#lg-maps').href = mapsLink($('#lg-from').value, $('#lg-to').value);
  if (t.name === 'ca-paintc') { t.form._paintPicked = true; $$('input[name="ca-paint"]', t.form).forEach(x => x.checked = false); }
  if (t.name === 'ca-paint') t.form._paintPicked = false;
  if (t.dataset.live === 'q') { R.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(true); const n = $('#tq'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 250); }
  if (t.dataset.rp === 'q') { R.rp.q = t.value; clearTimeout(t._t); t._t = setTimeout(() => { render(true); const n = $('#rp-q'); if (n) { n.focus(); n.setSelectionRange(n.value.length, n.value.length); } }, 400); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset.ph) { const files = [...t.files]; t.value = ''; if (files.length) await addFiles(files, t.dataset.ph); return; }
  if (t.dataset.check !== undefined) { const c = car(); c.check = { ...(c.check || {}), [t.dataset.check]: t.checked }; save(); render(true); return; }
  if (t.dataset.setlist) { const v = [...new Set(t.value.split(/[,;\s]+/).map(Number).filter(x => isFinite(x) && x >= 0))]; S.settings[t.dataset.setlist] = v; save(); toast('Guardado'); return; }
  if (t.dataset.rp && t.dataset.rp !== 'q') { R.rp[t.dataset.rp] = t.value; render(true); return; }
  if (t.id === 'rp-ph') { R.rp.photos = t.checked; return; }
  if (t.dataset.actFile === 'restore' && t.files && t.files[0]) {
    const file = t.files[0]; t.value = '';
    try {
      const d = JSON.parse(await file.text()); if (d.app !== 'mi-garaje' || !d.state) throw 0;
      if ((d.state.v || 1) < 3 && d.state.demo) d.state.demo = false;
      if (!await ask(`¿Restaurar la copia del ${esc(fDate(d.date, true))}? Sustituye todo lo que hay ahora.`, 'Restaurar', true)) return;
      await Store.clear('photos'); for (const [k, v] of Object.entries(d.photos || {})) await Store.put('photos', k, v);
      let st = d.state; if ((st.v || 1) < 3) st = migrate(st) || blank(); S = Object.assign(blank(), st, { sync: S.sync }); snapInit(); save(); go('garaje'); toast('Copia restaurada');
    } catch (err) { toast('Ese archivo no es una copia de Mi garaje'); }
  }
});
window.addEventListener('hashchange', route);

(async function start() {
  $$('#tabs [data-i], #top [data-i]').forEach(s => s.outerHTML = I(s.dataset.i));
  await Store.open();
  S = (await loadState()) || blank();
  if (!S.cars.find(c => c.id === S.activeCar)) S.activeCar = S.cars[0]?.id || null;
  R.per = S.settings.per || '30d';
  snapInit(); save(); route(); setSyncUI(S.sync.on ? (Drive.valid() ? 'ok' : 'need') : 'off');
  if (!IN_CLAUDE) checkNotifs(false);
  try { const seen = await Store.get('kv', 'version'); if (seen && seen !== APP_VERSION) toast(`Actualizada a la versión ${APP_VERSION}. ${NOVEDADES}`); await Store.put('kv', 'version', APP_VERSION); } catch (e) { }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { render(true); if (!IN_CLAUDE) checkNotifs(false); if (S.sync.on && Drive.valid()) syncNow(false); } });
  try { if (window.claude && window.claude.use) window.claude.use('downloads').then(d => { DL = d; }).catch(() => { }); } catch (e) { }
  // Avisos del sistema en la app final (sin efecto en la vista previa)
  if ('serviceWorker' in navigator && !IN_CLAUDE && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
