'use strict';
/* ===================== Formularios, hojas y diálogos ===================== */
const fld = (id, label, control, hint = '') => `<label class="f" for="${id}"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
const inp = (id, val, type = 'text', attrs = '') => `<input id="${id}" name="${id}" type="${type}" value="${esc(val ?? '')}" ${attrs}>`;
const numI = (id, val, attrs = '') => inp(id, val, 'number', `inputmode="decimal" step="any" ${attrs}`);
const sel = (id, val, opts, attrs = '') => `<select id="${id}" name="${id}" ${attrs}>${opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(val ?? '') ? 'selected' : ''}>${esc(l)}</option>`; }).join('')}</select>`;
const tog = (id, on, label) => `<label class="tog" for="${id}"><input type="checkbox" id="${id}" name="${id}" ${on ? 'checked' : ''}><span class="sw"></span>${label}</label>`;
const txa = (id, val, ph = '') => `<textarea id="${id}" name="${id}" placeholder="${esc(ph)}">${esc(val ?? '')}</textarea>`;
const shHead = t => `<div class="sh-h"><h2>${t}</h2><button type="button" class="iconbtn" data-act="close" aria-label="Cerrar">${I('x')}</button></div>`;
const actions = (delAct, id) => `<div class="frm-act">${id && delAct ? `<button type="button" class="btn ghost danger" data-act="${delAct}" data-id="${id}">${I('trash')}Borrar</button>` : ''}<button class="btn" type="submit">${I('check')}Guardar</button></div>`;
const val = (f, n) => { const e = f.elements[n]; return e ? (e.type === 'checkbox' ? e.checked : e.value.trim()) : null; };

let FM = { photos: [], added: [], saved: false };
function sheet(html) { $('#sheetCard').innerHTML = html; $('#sheet').classList.add('open'); $('#sheet').setAttribute('aria-hidden', 'false'); document.body.classList.add('lock'); $('#sheetCard').scrollTop = 0; hydratePhotos($('#sheetCard')); }
function closeSheet() {
  if (!FM.saved) FM.added.forEach(p => Store.del('photos', p));
  FM = { photos: [], added: [], saved: false };
  $('#sheet').classList.remove('open'); $('#sheet').setAttribute('aria-hidden', 'true'); document.body.classList.remove('lock');
}
function toast(m) { const t = $('#toast'); t.textContent = m; t.style.display = 'block'; clearTimeout(t._t); t._t = setTimeout(() => t.style.display = 'none', 2600); }
function ask(msg, ok = 'Aceptar', danger = false, input = null, extra = '') {
  return new Promise(res => {
    const d = $('#dlg');
    d.innerHTML = `<div class="dlg-bg" data-r="0"></div><div class="dlg-box" role="dialog" aria-modal="true"><p>${msg}</p>${input != null ? `<input id="dlg-in" type="text" value="${esc(input)}" style="margin-top:12px" ${extra ? 'list="dc-l"' : ''}>${extra}` : ''}<div class="frm-act"><button class="btn ghost" data-r="0">Cancelar</button><button class="btn ${danger ? 'danger' : ''}" data-r="1">${ok}</button></div></div>`;
    d.classList.add('open'); const ip = $('#dlg-in'); if (ip) ip.focus();
    d.onclick = e => { const b = e.target.closest('[data-r]'); if (!b) return; const r = b.dataset.r === '1'; const v = ip ? ip.value.trim() : true; d.classList.remove('open'); d.onclick = null; res(r ? v : false); };
  });
}
async function lightbox(id) { const v = await Store.get('photos', id); if (!v) return; $('#lb img').src = v; $('#lb').classList.add('open'); }
const thumbs = () => `<div class="thumbs" id="thumbs">${FM.photos.map(p => `<div class="th"><img data-photo="${esc(p)}" alt="" data-act="lb" data-id="${esc(p)}"><button type="button" class="rm" data-act="rmPh" data-id="${esc(p)}" aria-label="Quitar foto">${I('x')}</button></div>`).join('')}<label class="addph">${I('cam')}<span>Añadir foto</span><input type="file" accept="image/*" multiple data-ph="form"></label></div>`;
function refreshThumbs() { const t = $('#thumbs'); if (t) { t.outerHTML = thumbs(); hydratePhotos($('#sheetCard')); } }
async function addFiles(files, target) {
  const ids = [];
  for (const f of files) { try { ids.push(await fileToPhoto(f)); } catch (e) { toast('No se pudo leer una de las fotos'); } }
  if (target === 'form') { FM.photos.push(...ids); FM.added.push(...ids); refreshThumbs(); }
  else if (target === 'car') { const c = car(); c.photos = [...(c.photos || []), ...ids]; if (!c.cover && ids[0]) c.cover = ids[0]; save(); render(); toast(plural(ids.length, 'foto añadida', 'fotos añadidas')); }
  else if (target === 'doc') { const c = car(); for (const p of ids) { const name = await ask(`Nombre del documento${ids.length > 1 ? ` (${ids.indexOf(p) + 1} de ${ids.length})` : ''}`, 'Guardar', false, '', docList()); c.docs = [...(c.docs || []), { id: uid(), name: name || 'Documento', photo: p, date: today() }]; } save(); render(true); }
  else if (target === 'maintDetail') { const m = S.maint.find(x => x.id === FM.detail); if (m) { m.photos = [...(m.photos || []), ...ids]; save(); openMaintDetail(m.id); render(); } }
}

/* ---------- Coche ---------- */
const PAINTS = [['#f4f5f6', 'Blanco'], ['#1a1c1f', 'Negro'], ['#aab3ba', 'Plata'], ['#4a5058', 'Gris'], ['#9b1c1f', 'Rojo'], ['#2c4a7a', 'Azul'], ['#2f5d3a', 'Verde'], ['#c9a46a', 'Beis'], ['#e8590c', 'Naranja']];
const extraRow = (k = '', v = '') => `<div class="g2 xrow"><input name="ca-xk" value="${esc(k)}" placeholder="Dato (p. ej. Llantas)" aria-label="Nombre del dato"><input name="ca-xv" value="${esc(v)}" placeholder="Valor (p. ej. 16 pulgadas)" aria-label="Valor"></div>`;
function openCar(id) {
  const c = id ? S.cars.find(x => x.id === id) : null, v = c || newCar({ fuel: 'Diésel', initKm: null });
  const p = safePaint(v.paint);
  sheet(`<form data-form="car" data-id="${c ? c.id : ''}">${shHead(c ? 'Editar ficha' : 'Nuevo coche')}
  <fieldset class="fset"><legend>Lo básico</legend>
  <div class="g2">${fld('ca-brand', 'Marca', inp('ca-brand', v.brand, 'text', 'required placeholder="Seat"'))}${fld('ca-model', 'Modelo', inp('ca-model', v.model, 'text', 'required placeholder="León"'))}</div>
  <div class="g2">${fld('ca-version', 'Versión', inp('ca-version', v.version, 'text', 'placeholder="1.6 TDI"'))}${fld('ca-nick', 'Apodo (opcional)', inp('ca-nick', v.nick))}</div>
  <div class="g2">${fld('ca-year', 'Año', numI('ca-year', v.year, 'step="1" placeholder="2016"'))}${fld('ca-reg', 'Primera matriculación', inp('ca-reg', v.regDate, 'date'), 'Para calcular la ITV')}</div>
  <div class="g2">${fld('ca-plate', 'Matrícula', inp('ca-plate', v.plate, 'text', 'autocapitalize="characters" placeholder="1234 ABC"'))}${fld('ca-status', 'Estado', sel('ca-status', v.status, Object.entries(STATUS)))}</div>
  ${fld('ca-vin', 'Número de bastidor', inp('ca-vin', v.vin, 'text', 'autocapitalize="characters" placeholder="WAUZZZ…"'))}</fieldset>
  <fieldset class="fset"><legend>Kilómetros</legend>
  <div class="g2">${fld('ca-ikm', c ? 'Km de partida' : 'Km que tiene ahora', numI('ca-ikm', v.initKm, 'step="1"'))}${fld('ca-idate', 'A fecha de', inp('ca-idate', v.initDate || today(), 'date'))}</div>
  <p class="hint">Desde aquí empiezo a contar. Si no lo sabes ahora, déjalo en blanco y lo pones luego.</p></fieldset>
  <fieldset class="fset"><legend>Compra</legend>
  <div class="g3">${fld('ca-bdate', 'Fecha', inp('ca-bdate', v.buyDate, 'date'))}${fld('ca-bkm', 'Km al comprarlo', numI('ca-bkm', v.buyKm, 'step="1"'))}${fld('ca-bprice', 'Precio €', numI('ca-bprice', v.buyPrice))}</div>
  ${fld('ca-ins', 'Aseguradora', inp('ca-ins', v.insurer))}</fieldset>
  <fieldset class="fset"><legend>Motor</legend>
  <div class="g2">${fld('ca-fuel', 'Combustible', sel('ca-fuel', v.fuel, ['Diésel', 'Gasolina', 'Híbrido', 'Híbrido enchufable', 'Eléctrico', 'GLP', 'GNC']))}${fld('ca-engine', 'Motor', inp('ca-engine', v.engine, 'text', 'placeholder="1.9 TDI"'))}</div>
  <div class="g3">${fld('ca-cc', 'Cilindrada (cc)', numI('ca-cc', v.cc, 'step="1"'))}${fld('ca-cv', 'Potencia (CV)', numI('ca-cv', v.cv, 'step="1"'))}${fld('ca-tq', 'Par (Nm)', numI('ca-tq', v.torque, 'step="1"'))}</div>
  <div class="g3">${fld('ca-ecode', 'Código motor', inp('ca-ecode', v.engineCode, 'text', 'autocapitalize="characters" placeholder="ASV"'))}${fld('ca-tank', 'Depósito (L)', numI('ca-tank', v.tank))}${fld('ca-drive', 'Tracción', sel('ca-drive', v.drive, [['', '—'], 'Delantera', 'Trasera', 'Total (4x4)']))}</div>
  <div class="g3">${fld('ca-gear', 'Cambio', inp('ca-gear', v.gearbox, 'text', 'placeholder="Manual 5 vel."'))}${fld('ca-euro', 'Normativa', sel('ca-euro', v.euro, [['', '—'], 'Euro 1', 'Euro 2', 'Euro 3', 'Euro 4', 'Euro 5', 'Euro 6']))}${fld('ca-dgt', 'Etiqueta DGT', sel('ca-dgt', v.dgt, [['', '—'], 'Sin etiqueta', 'B (amarilla)', 'C (verde)', 'ECO', '0 emisiones']))}</div></fieldset>
  <fieldset class="fset"><legend>Aspecto y medidas</legend>
  <div class="g2">${fld('ca-color', 'Color', inp('ca-color', v.color, 'text', 'placeholder="Gris Daytona"'))}${fld('ca-body', 'Carrocería', sel('ca-body', v.body, [['sedan', 'Berlina'], ['hatch', 'Compacto o familiar']]))}</div>
  <div class="f"><span>Color del dibujo</span><div class="swatches">${PAINTS.map(([h, n]) => `<label class="pick" title="${n}"><input type="radio" name="ca-paint" value="${h}" ${p === h ? 'checked' : ''} aria-label="${n}"><span style="background:${h}"></span></label>`).join('')}<input type="color" name="ca-paintc" value="${p}" aria-label="Otro color"></div></div>
  <div class="g3">${fld('ca-doors', 'Puertas', numI('ca-doors', v.doors, 'step="1"'))}${fld('ca-seats', 'Plazas', numI('ca-seats', v.seats, 'step="1"'))}${fld('ca-weight', 'Peso (kg)', numI('ca-weight', v.weight, 'step="1"'))}</div>
  <div class="g2">${fld('ca-tires', 'Neumáticos', inp('ca-tires', v.tires, 'text', 'placeholder="205/55 R16"'))}${fld('ca-press', 'Presiones', inp('ca-press', v.pressure, 'text', 'placeholder="2,3 / 2,1 bar"'))}</div>
  ${fld('ca-oil', 'Aceite recomendado', inp('ca-oil', v.oil, 'text', 'placeholder="5W-30 VW 507.00"'))}</fieldset>
  <fieldset class="fset"><legend>Otros datos</legend><p class="hint" style="margin-top:0">Lo que quieras guardar: llantas, código de color, radio, modificaciones…</p>
  <div id="xrows">${(v.extra || []).map(x => extraRow(x.k, x.v)).join('')}${extraRow()}</div>
  <button type="button" class="btn ghost sm" style="margin-top:10px" data-act="addXRow">${I('plus')}Añadir otro dato</button></fieldset>
  ${fld('ca-notes', 'Notas', txa('ca-notes', v.notes, 'Extras, modificaciones, cosas a tener en cuenta…'))}
  ${actions('delCar', c?.id)}</form>`);
}
function saveCar(f) {
  const id = f.dataset.id, c = id ? S.cars.find(x => x.id === id) : newCar();
  const n = k => num(val(f, k));
  const paintC = f.elements['ca-paintc'].value, paintR = (f.querySelector('input[name="ca-paint"]:checked') || {}).value;
  const oldYear = c.year, oldReg = c.regDate;
  const xk = $$('input[name="ca-xk"]', f).map(x => x.value.trim()), xv = $$('input[name="ca-xv"]', f).map(x => x.value.trim());
  const oldKm = c.initKm, oldD = c.initDate;
  Object.assign(c, { brand: val(f, 'ca-brand'), model: val(f, 'ca-model'), version: val(f, 'ca-version'), nick: val(f, 'ca-nick'), year: n('ca-year'), regDate: val(f, 'ca-reg'), plate: val(f, 'ca-plate').toUpperCase(), status: val(f, 'ca-status'), vin: val(f, 'ca-vin').toUpperCase(), initKm: n('ca-ikm'), initDate: val(f, 'ca-idate') || today(), buyDate: val(f, 'ca-bdate'), buyKm: n('ca-bkm'), buyPrice: n('ca-bprice'), insurer: val(f, 'ca-ins'), fuel: val(f, 'ca-fuel'), engine: val(f, 'ca-engine'), cc: n('ca-cc'), cv: n('ca-cv'), torque: n('ca-tq'), engineCode: val(f, 'ca-ecode').toUpperCase(), tank: n('ca-tank'), drive: val(f, 'ca-drive'), gearbox: val(f, 'ca-gear'), euro: val(f, 'ca-euro'), dgt: val(f, 'ca-dgt'), color: val(f, 'ca-color'), body: val(f, 'ca-body'), paint: safePaint(f._paintPicked ? paintC : (paintR || paintC)), doors: n('ca-doors'), seats: n('ca-seats'), weight: n('ca-weight'), tires: val(f, 'ca-tires'), pressure: val(f, 'ca-press'), oil: val(f, 'ca-oil'), extra: xk.map((k, i) => ({ k, v: xv[i] })).filter(x => x.k || x.v), notes: val(f, 'ca-notes') });
  if (c.initKm !== oldKm || c.initDate !== oldD) c.initAt = Date.now();
  if (!id) { S.cars.push(c); S.activeCar = c.id; S.demo = S.demo && true; toast('Coche añadido'); }
  else { if (oldYear !== c.year || oldReg !== c.regDate) { const t = byCar(S.tasks, c.id).find(x => x.key === 'itv'); if (t && t.auto !== false) { t.everyMonths = itvMonths(c); t.fixedDate = t.lastDate ? itvNext(c, t.lastDate) : null; } } toast('Ficha guardada'); }
  return true;
}
function openDoc(id) {
  const c = car(), d = (c.docs || []).find(x => x.id === id); if (!d) return;
  sheet(`<form data-form="doc" data-id="${d.id}">${shHead('Documento')}<img data-photo="${esc(d.photo)}" alt="" data-act="lb" data-id="${esc(d.photo)}" style="width:100%;border-radius:14px;border:1px solid var(--line)">
  ${fld('dc-name', 'Nombre', inp('dc-name', d.name, 'text', 'list="dc-l" required'))}${docList()}
  ${actions('delDoc', d.id)}</form>`);
}
const docList = () => `<datalist id="dc-l">${['Permiso de circulación', 'Ficha técnica', 'Seguro', 'Recibo del seguro', 'Informe de ITV', 'Impuesto de circulación', 'Contrato de compraventa', 'Garantía', 'Libro de mantenimiento'].map(x => `<option value="${x}">`).join('')}</datalist>`;
function saveDoc(f) { const d = (car().docs || []).find(x => x.id === f.dataset.id); if (d) d.name = val(f, 'dc-name'); toast('Documento guardado'); return true; }

/* ---------- Repostaje ---------- */
function openFuel(id) {
  const c = car(), f = id ? S.fuel.find(x => x.id === id) : null, ki = kmInfo(c);
  const st = [...new Set(S.fuel.map(x => x.station).filter(Boolean))];
  FM.ord = [];
  sheet(`<form data-form="fuel" data-id="${f ? f.id : ''}">${shHead(f ? 'Editar repostaje' : 'Repostaje')}
  <div class="g2">${fld('fu-date', 'Fecha', inp('fu-date', f ? f.date : today(), 'date', 'required'))}${fld('fu-km', 'Km del cuentakilómetros', numI('fu-km', f ? f.km : '', `step="1" placeholder="${ki.est ? Math.round(ki.est) : ''}"`), `<span id="fu-kmh">${ki.est ? 'Estimado hoy: ' + fKm(ki.est) : ''}</span>`)}</div>
  <div class="g3">${fld('fu-l', 'Litros', numI('fu-l', f ? f.liters : '', 'data-calc="l"'))}${fld('fu-p', 'Precio €/L', numI('fu-p', f ? f.price : '', 'step="0.001" data-calc="p"'))}${fld('fu-t', 'Total € *', numI('fu-t', f ? f.total : '', 'data-calc="t"'))}</div>
  <p class="hint">Solo es obligatorio lo que has pagado (€). Con los litros o el precio, además, calculo el consumo; si pones dos de los tres, calculo el que falta.</p>
  ${fld('fu-st', 'Gasolinera', inp('fu-st', f ? f.station : '', 'text', 'list="fu-stl" autocomplete="off" placeholder="Repsol de la entrada del pueblo"'))}<datalist id="fu-stl">${st.map(s => `<option value="${esc(s)}">`).join('')}</datalist>
  ${tog('fu-full', f ? f.full : true, `He llenado el depósito ${qi('lleno')}`)}
  <p class="hint">El consumo exacto se calcula entre dos llenados completos.</p>
  ${fld('fu-r', 'Autonomía que marca después (km, opcional)', numI('fu-r', f ? f.range : '', 'step="1"'))}
  ${fld('fu-n', 'Notas', txa('fu-n', f ? f.notes : ''))}
  ${actions('delFuel', f?.id)}</form>`);
}
function fuelCalc(k) {
  FM.ord = [k, ...(FM.ord || []).filter(x => x !== k)].slice(0, 2);
  const g = x => num($('#fu-' + x).value), l = g('l'), p = g('p'), t = g('t'), miss = ['l', 'p', 't'].find(x => !FM.ord.includes(x));
  if (miss === 't' && l && p) $('#fu-t').value = round(l * p, 2);
  if (miss === 'l' && t && p) $('#fu-l').value = round(t / p, 2);
  if (miss === 'p' && t && l) $('#fu-p').value = round(t / l, 3);
}
function fuelKmHint() {
  const c = car(), km = num($('#fu-km').value), h = $('#fu-kmh'), last = lastExact(c); if (!h) return;
  if (km == null || !last) return;
  const d = km - last.km; h.innerHTML = d >= 0 ? `+${fKm(d)} desde el último dato (${fDate(last.date)})` : `<b style="color:var(--bad)">Es menos que el último dato (${fKm(last.km)})</b>`;
}
function saveFuel(f) {
  const id = f.dataset.id, km = num(val(f, 'fu-km')); let l = num(val(f, 'fu-l')), p = num(val(f, 'fu-p')), t = num(val(f, 'fu-t'));
  if (l == null && t != null && p) l = round(t / p, 2); if (t == null && l != null && p != null) t = round(l * p, 2); if (p == null && t != null && l) p = round(t / l, 3);
  if (!t) { toast('Pon lo que has pagado (€)'); return false; }
  const o = { date: val(f, 'fu-date'), km, liters: l, price: p, total: t, station: val(f, 'fu-st'), full: val(f, 'fu-full'), range: num(val(f, 'fu-r')), notes: val(f, 'fu-n') };
  if (id) Object.assign(S.fuel.find(x => x.id === id), o); else S.fuel.push({ id: uid(), carId: car().id, ...o, at: Date.now() });
  toast('Repostaje guardado'); return true;
}
function openFuelDetail(id) {
  const f = S.fuel.find(x => x.id === id); if (!f) return;
  const c = S.cars.find(x => x.id === f.carId), fs = fuelStats(c), k = fs.cons[f.id];
  sheet(`${shHead('Repostaje')}<p class="sub">${fDate(f.date, true)} · ${esc(carName(c))}</p>
  <div class="big-find">${fEur(f.total)}</div>
  <dl class="kv"><dt>Gasolinera</dt><dd>${esc(f.station || '—')}${f.station ? ` · <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.station)}" target="_blank" rel="noopener" style="color:var(--or)">ver en el mapa</a>` : ''}</dd>
  <dt>Kilómetros</dt><dd>${fKm(f.km)}</dd><dt>Litros</dt><dd>${fN(f.liters, 2)} L ${f.full ? '(lleno)' : '(parcial)'}</dd><dt>Precio</dt><dd>${fN(f.price, 3)} €/L</dd>
  ${k ? `<dt>Recorrido</dt><dd>${fKm(k.d)} desde el llenado anterior</dd><dt>Consumo</dt><dd>${fN(k.c, 2)} L/100 km${fs.avg ? ` (tu media ${fN(fs.avg, 1)})` : ''}</dd><dt>Coste</dt><dd>${fN(k.c / 100 * (f.price || 0) * 100, 2)} € cada 100 km</dd>` : ''}
  ${f.range ? `<dt>Autonomía</dt><dd>${fKm(f.range)}</dd>` : ''}${f.notes ? `<dt>Notas</dt><dd>${esc(f.notes)}</dd>` : ''}</dl>
  <div class="frm-act"><button class="btn ghost danger" data-act="delFuel" data-id="${f.id}">${I('trash')}Borrar</button><button class="btn" data-act="editFuel" data-id="${f.id}">${I('edit')}Editar</button></div>`);
}

/* ---------- Mantenimiento ---------- */
const typePick = (t, on) => `<label class="pick"><input type="checkbox" name="mt-tk" value="${t.id}" ${on ? 'checked' : ''}><span>${I(t.ic)}${esc(t.name)}</span></label>`;
function openMaint(id, pre = []) {
  const c = car(), m = id ? S.maint.find(x => x.id === id) : null, ki = kmInfo(c);
  FM.photos = m ? [...(m.photos || [])] : []; FM.added = [];
  const on = new Set(m ? m.types || [] : pre);
  // primero los que tienen aviso en este coche, luego los más usados, luego el resto
  const used = {}; S.maint.forEach(x => (x.types || []).forEach(t => used[t] = (used[t] || 0) + 1));
  const withTask = new Set(byCar(S.tasks, c.id).map(t => t.typeId));
  const ts = S.types.slice().sort((a, b) => (on.has(b.id) - on.has(a.id)) || (withTask.has(b.id) - withTask.has(a.id)) || ((used[b.id] || 0) - (used[a.id] || 0)) || a.name.localeCompare(b.name, 'es'));
  sheet(`<form data-form="maint" data-id="${m ? m.id : ''}">${shHead(m ? 'Editar mantenimiento' : 'Mantenimiento')}
  <div class="g2">${fld('mt-date', 'Fecha', inp('mt-date', m ? m.date : today(), 'date', 'required'))}${fld('mt-km', 'Km', numI('mt-km', m ? m.km : (ki.est ? Math.round(ki.est) : ''), 'step="1"'))}</div>
  <div class="f"><span>¿Qué se ha hecho?</span><div class="picks" id="mt-picks">${ts.map(t => typePick(t, on.has(t.id))).join('')}<button type="button" class="pick add" data-act="newTypeInline"><span>${I('plus')}Otro…</span></button></div><small>Si alguno tiene aviso, se pone a cero con esta fecha y estos km.</small></div>
  ${fld('mt-title', 'Título', inp('mt-title', m ? m.title : '', 'text', 'placeholder="Se rellena solo con lo que marques"'))}
  <div class="g2">${fld('mt-shop', 'Taller', inp('mt-shop', m ? m.shop : '', 'text', `list="mt-shl" autocomplete="off"`))}${fld('mt-cost', 'Coste €', numI('mt-cost', m ? m.cost : ''))}</div>
  <datalist id="mt-shl">${[...new Set(S.maint.map(x => x.shop).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join('')}</datalist>
  ${tog('mt-free', m ? m.free : false, 'Me salió gratis (no cuenta como gasto)')}
  <p class="hint">Puedes dejar el coste en blanco o poner lo que habría costado: si está marcado como gratis, no se suma a tus gastos.</p>
  ${fld('mt-notes', 'Comentarios', txa('mt-notes', m ? m.notes : '', 'Marca del aceite, piezas, lo que te dijo el mecánico…'))}
  <div class="f"><span>Fotos de la factura</span>${thumbs()}</div>
  ${actions('delMaint', m?.id)}</form>`);
}
function saveMaint(f) {
  const id = f.dataset.id, tk = $$('input[name="mt-tk"]:checked', f).map(x => x.value), km = num(val(f, 'mt-km')), date = val(f, 'mt-date');
  const title = val(f, 'mt-title') || tk.map(x => typeOf(x)?.name).filter(Boolean).join(' + ') || 'Mantenimiento';
  const o = { date, km, types: tk, title, shop: val(f, 'mt-shop'), cost: num(val(f, 'mt-cost')), free: val(f, 'mt-free'), notes: val(f, 'mt-notes'), photos: [...FM.photos] };
  let carId = car().id;
  if (id) { const m = S.maint.find(x => x.id === id); carId = m.carId; (m.photos || []).filter(p => !o.photos.includes(p)).forEach(p => Store.del('photos', p)); Object.assign(m, o); }
  else S.maint.push({ id: uid(), carId, ...o, at: Date.now() });
  const hit = S.tasks.filter(t => t.carId === carId && t.typeId && tk.includes(t.typeId));
  hit.forEach(t => markDone(t, date, km));
  toast(hit.length ? `Guardado · ${plural(hit.length, 'aviso puesto', 'avisos puestos')} a cero` : 'Mantenimiento guardado'); return true;
}
function openMaintDetail(id) {
  const m = S.maint.find(x => x.id === id); if (!m) return; FM.detail = id;
  sheet(`${shHead(esc(m.title || 'Mantenimiento'))}<p class="sub">${fDate(m.date, true)} · ${fKm(m.km)}</p>
  <div class="big-find">${m.free ? 'Gratis' : fEur(m.cost)}</div>${m.free && m.cost ? `<p class="hint">Habría costado ${fEur(m.cost)}</p>` : ''}
  ${(m.types || []).length ? `<div class="picks">${m.types.map(typeOf).filter(Boolean).map(t => `<span class="pick"><span>${I(t.ic)}${esc(t.name)}</span></span>`).join('')}</div>` : ''}
  <dl class="kv">${m.shop ? `<dt>Taller</dt><dd>${esc(m.shop)}</dd>` : ''}${m.notes ? `<dt>Notas</dt><dd style="white-space:pre-wrap">${esc(m.notes)}</dd>` : ''}</dl>
  ${secH('Facturas y fotos')}<div class="photos">${(m.photos || []).map(p => `<img data-photo="${esc(p)}" alt="Factura" data-act="lb" data-id="${esc(p)}">`).join('')}<label class="addph" style="width:auto;height:auto;aspect-ratio:1">${I('cam')}<span>Añadir</span><input type="file" accept="image/*" multiple data-ph="maintDetail"></label></div>
  <div class="frm-act"><button class="btn ghost danger" data-act="delMaint" data-id="${m.id}">${I('trash')}Borrar</button><button class="btn" data-act="editMaint" data-id="${m.id}">${I('edit')}Editar</button></div>`);
}
function openType(id) {
  const t = id ? S.types.find(x => x.id === id) : { name: '', ic: 'wrench' }, n = id ? S.maint.filter(m => (m.types || []).includes(id)).length : 0;
  sheet(`<form data-form="type" data-id="${id || ''}">${shHead(id ? 'Tipo de mantenimiento' : 'Nuevo tipo')}
  ${fld('ty-name', 'Nombre', inp('ty-name', t.name, 'text', 'required placeholder="Cambio de termostato"'))}
  <div class="f"><span>Icono</span><div class="picks">${TASK_ICONS.map(([k, l]) => `<label class="pick"><input type="radio" name="ty-ic" value="${k}" ${t.ic === k ? 'checked' : ''}><span>${I(k)}${l}</span></label>`).join('')}</div></div>
  ${id ? `<p class="hint">Usado en ${plural(n, 'mantenimiento', 'mantenimientos')}.</p>` : ''}
  ${actions('delType', id)}</form>`);
}
function saveType(f) {
  const id = f.dataset.id, o = { name: val(f, 'ty-name'), ic: (f.querySelector('input[name="ty-ic"]:checked') || {}).value || 'wrench' };
  if (id) Object.assign(S.types.find(x => x.id === id), o); else S.types.push({ id: uid(), key: 'custom', custom: true, ...o });
  toast('Tipo guardado'); return true;
}

/* ---------- Lectura de km ---------- */
function openOdo(id) {
  const c = car(), o = id ? S.odo.find(x => x.id === id) : null, ki = kmInfo(c);
  sheet(`<form data-form="odo" data-id="${o ? o.id : ''}">${shHead(o ? 'Editar lectura' : 'Km exactos')}
  <p class="sub">${ki.last ? `Último dato: ${fKm(ki.last.km)} (${fDate(ki.last.date)})${ki.est && ki.add >= 1 ? ` · estimado hoy ${fKm(ki.est)}` : ''}` : ''}</p>
  <div class="g2">${fld('od-km', 'Km que marca el coche', numI('od-km', o ? o.km : '', 'step="1" required autofocus'))}${fld('od-date', 'Fecha', inp('od-date', o ? o.date : today(), 'date', 'required'))}</div>
  ${fld('od-note', 'Nota (opcional)', inp('od-note', o ? o.note : ''))}
  ${tog('od-fix', o ? o.fix : false, 'Es una corrección: no son km que acabe de hacer')}
  <p class="hint">Márcalo si el número de antes estaba mal o llevabas tiempo sin apuntar: se actualiza el cuentakilómetros pero no se cuenta como km recorridos.</p>
  <p class="hint">Los viajes que marques como hechos hoy <b>después</b> de guardar estos km se sumarán. Los que marcaste antes se dan por incluidos.</p>
  ${actions('delOdo', o?.id)}</form>`);
}
function saveOdo(f) {
  const id = f.dataset.id, km = num(val(f, 'od-km')); if (km == null) { toast('Pon los km'); return false; }
  const o = { km, date: val(f, 'od-date'), note: val(f, 'od-note'), fix: val(f, 'od-fix') };
  if (id) Object.assign(S.odo.find(x => x.id === id), o); else S.odo.push({ id: uid(), carId: car().id, ...o, at: Date.now() });
  toast('Km actualizados'); return true;
}

/* ---------- Viaje habitual ---------- */
function openTrip(id) {
  const c = car(), t = id ? S.trips.find(x => x.id === id) : { freq: 'weekdays', round: true, times: 1, days: [], from: 'Mi casa', start: today(), active: true };
  sheet(`<form data-form="trip" data-id="${id || ''}">${shHead(id ? 'Editar viaje' : 'Viaje habitual')}
  ${fld('tr-name', 'Nombre', inp('tr-name', t.name, 'text', 'placeholder="Casa → Trabajo"'))}
  <div class="g2">${fld('tr-from', 'Desde', inp('tr-from', t.from, 'text', 'data-maps'))}${fld('tr-to', 'Hasta', inp('tr-to', t.to, 'text', 'data-maps required placeholder="Pueblo, calle o sitio"'))}</div>
  <div class="g2" style="align-items:end">${fld('tr-km', 'Km (solo ida)', numI('tr-km', t.km, 'required'))}<a id="tr-maps" class="btn ghost" style="margin-top:12px" href="${esc(mapsLink(t.from, t.to))}" target="_blank" rel="noopener">${I('map')}Mirar en Maps</a></div>
  <p class="hint">Pulsa «Mirar en Maps», mira los km de la ruta y escríbelos aquí.</p>
  ${tog('tr-round', t.round, 'Ida y vuelta')}
  ${fld('tr-freq', 'Cada cuánto', sel('tr-freq', t.freq, Object.entries(FREQ)))}
  <div class="f" id="tr-days" ${t.freq === 'days' ? '' : 'hidden'}><span>Qué días</span><div class="picks">${DIA.map((d, i) => `<label class="pick"><input type="checkbox" name="tr-d" value="${i}" ${(t.days || []).includes(i) ? 'checked' : ''}><span>${DIAL[i]}</span></label>`).join('')}</div></div>
  <div id="tr-times" ${['weekly', 'monthly'].includes(t.freq) ? '' : 'hidden'}>${fld('tr-n', 'Cuántas veces', numI('tr-n', t.times || 1, 'step="1" min="1"'))}</div>
  <div class="g2">${fld('tr-start', 'Desde el día', inp('tr-start', t.start || today(), 'date'))}${fld('tr-end', 'Hasta (opcional)', inp('tr-end', t.end || '', 'date'))}</div>
  ${tog('tr-act', t.active !== false, 'Activo (cuenta para los km estimados)')}
  <p class="hint" id="tr-sum"></p>
  ${actions('delTrip', id)}</form>`);
  tripLive();
}
function tripLive() {
  const f = $('form[data-form="trip"]'); if (!f) return;
  const fr = val(f, 'tr-freq'); $('#tr-days').hidden = fr !== 'days'; $('#tr-times').hidden = !['weekly', 'monthly'].includes(fr);
  $('#tr-maps').href = mapsLink(val(f, 'tr-from'), val(f, 'tr-to'));
  const t = tripFromForm(f); $('#tr-sum').textContent = t.km ? `Esto suma unos ${fKm(tripMonthKm(t))} al mes.` : '';
}
const tripFromForm = f => ({ name: val(f, 'tr-name') || `${val(f, 'tr-from')} → ${val(f, 'tr-to')}`, from: val(f, 'tr-from'), to: val(f, 'tr-to'), km: num(val(f, 'tr-km')) || 0, round: val(f, 'tr-round'), freq: val(f, 'tr-freq'), days: $$('input[name="tr-d"]:checked', f).map(x => +x.value), times: Math.max(1, num(val(f, 'tr-n')) || 1), start: val(f, 'tr-start') || null, end: val(f, 'tr-end') || null, active: val(f, 'tr-act') });
function saveTrip(f) {
  const id = f.dataset.id, o = tripFromForm(f); if (!o.km) { toast('Pon los km del viaje'); return false; }
  if (id) Object.assign(S.trips.find(x => x.id === id), o); else S.trips.push({ id: uid(), carId: car().id, ...o });
  toast('Viaje guardado'); return true;
}

/* ---------- Diario de viajes ---------- */
function openLog(id, tpl, date) {
  const l = id ? S.log.find(x => x.id === id) : { date: date || today(), from: tpl ? tpl.from : 'Mi casa', to: tpl ? tpl.to : '', km: tpl ? tpl.km : '', round: tpl ? tpl.round : true, tplId: tpl ? tpl.id : null, purpose: tpl ? (tpl.name || '') : '' };
  sheet(`<form data-form="log" data-id="${id || ''}" data-tpl="${l.tplId || ''}">${shHead(id ? 'Editar viaje' : 'Apuntar viaje')}
  <div class="g2">${fld('lg-from', 'Desde', inp('lg-from', l.from))}${fld('lg-to', 'Hasta', inp('lg-to', l.to, 'text', 'required'))}</div>
  <div class="g2" style="align-items:end">${fld('lg-km', 'Km (solo ida)', numI('lg-km', l.km, 'required'))}<a id="lg-maps" class="btn ghost" style="margin-top:12px" href="${esc(mapsLink(l.from, l.to))}" target="_blank" rel="noopener">${I('map')}Mirar en Maps</a></div>
  ${tog('lg-round', l.round, 'Ida y vuelta')}
  <div class="g2">${fld('lg-date', 'Fecha', inp('lg-date', l.date, 'date', 'required'))}${fld('lg-pur', 'Motivo', inp('lg-pur', l.purpose, 'text', 'list="lg-pl" placeholder="Trabajo, familia, ocio…"'))}</div>
  <datalist id="lg-pl">${[...new Set(['Trabajo', 'Estudios', 'Familia', 'Ocio', 'Compras', 'Gestiones', ...S.log.map(x => x.purpose).filter(Boolean)])].map(s => `<option value="${esc(s)}">`).join('')}</datalist>
  ${fld('lg-end', 'Km del coche al llegar (opcional)', numI('lg-end', l.endKm, 'step="1"'), 'Si lo pones, cuenta como dato exacto')}
  ${fld('lg-notes', 'Notas', txa('lg-notes', l.notes))}
  ${actions('delLog', id)}</form>`);
}
function saveLog(f) {
  const id = f.dataset.id, km = num(val(f, 'lg-km')); if (!km) { toast('Pon los km'); return false; }
  const o = { from: val(f, 'lg-from'), to: val(f, 'lg-to'), km, round: val(f, 'lg-round'), date: val(f, 'lg-date'), purpose: val(f, 'lg-pur'), endKm: num(val(f, 'lg-end')), notes: val(f, 'lg-notes') };
  if (id) Object.assign(S.log.find(x => x.id === id), o); else S.log.push({ id: uid(), carId: car().id, tplId: f.dataset.tpl || null, ...o, at: Date.now() });
  toast('Viaje apuntado'); return true;
}

/* ---------- Avisos ---------- */
const alertChips = (name, arr, unit) => `<div class="achips" data-alist="${name}">${arr.slice().sort((a, b) => b - a).map(v => `<span class="achip">${fN(v)} ${unit}<button type="button" data-act="rmAlert" data-v="${v}" aria-label="Quitar">${I('x')}</button><input type="hidden" name="${name}" value="${v}"></span>`).join('')}</div>`;
function openTask(id, tplKey) {
  const c = id ? S.cars.find(x => x.id === S.tasks.find(t => t.id === id)?.carId) : car();
  let t = id ? S.tasks.find(x => x.id === id) : null;
  if (!t) { const p = templates(c).find(x => x.key === tplKey); t = p ? taskFromTpl(c, p) : { id: null, carId: c.id, key: 'custom', name: '', ic: 'wrench', typeId: null, everyKm: null, everyMonths: 12, fixed: false, enabled: true, alerts: defAlerts(), notes: '' }; }
  const itv = t.key === 'itv', al = t.alerts || defAlerts(), mode = t.fixed ? 'date' : 'every';
  sheet(`<form data-form="task" data-id="${id || ''}" data-key="${esc(t.key || 'custom')}">${shHead(id ? 'Editar aviso' : 'Nuevo aviso')}
  ${id ? '' : `<div class="f"><span>Empezar desde</span><div class="picks"><button type="button" class="pick ${!tplKey ? 'on' : ''}" data-act="tplPick" data-k=""><span>${I('edit')}En blanco</span></button>${templates(c).map(p => `<button type="button" class="pick ${tplKey === p.key ? 'on' : ''}" data-act="tplPick" data-k="${p.key}"><span>${I(p.ic)}${esc(p.name)}</span></button>`).join('')}</div></div>`}
  ${fld('tk-name', 'Nombre del aviso', inp('tk-name', t.name, 'text', 'required placeholder="Cambiar el aceite"'))}
  <div class="g2">${fld('tk-ic', 'Icono', sel('tk-ic', t.ic, TASK_ICONS))}${fld('tk-type', 'Se pone a cero con', sel('tk-type', t.typeId || '', [['', 'Nada (lo marco a mano)'], ...S.types.map(x => [x.id, x.name])]), 'Al apuntar ese mantenimiento en el taller')}</div>
  ${itv ? `<div class="panel" style="margin-top:12px"><b>ITV automática</b><p>${esc(itvRule(c))}</p></div>${tog('tk-auto', t.auto !== false, 'Calcular la fecha según la antigüedad del coche')}` : ''}
  <fieldset class="fset"><legend>Cuándo toca</legend>
  <div class="seg" style="margin-top:6px"><button type="button" class="${mode === 'every' ? 'on' : ''}" data-act="tkMode" data-m="every">Cada X km o meses</button><button type="button" class="${mode === 'date' ? 'on' : ''}" data-act="tkMode" data-m="date">En una fecha</button></div>
  <input type="hidden" name="tk-mode" value="${mode}">
  <div class="g2" id="tk-every">${fld('tk-km', 'Cada (km)', numI('tk-km', t.everyKm, 'step="1" placeholder="Sin límite"'))}${fld('tk-m', 'Cada (meses)', numI('tk-m', t.everyMonths, 'step="1" placeholder="Sin límite"'))}</div>
  <div id="tk-date" ${mode === 'date' ? '' : 'hidden'}>${fld('tk-fd', 'Fecha', inp('tk-fd', t.fixedDate, 'date'), itv ? 'Déjala vacía y se calcula sola' : '')}<p class="hint">Al marcarlo como hecho, la siguiente fecha será dentro de los meses que pongas arriba.</p></div>
  <p class="hint">Si pones km y meses, salta con lo que llegue antes.</p></fieldset>
  <fieldset class="fset"><legend>Alertas previas ${qi('alertas')}</legend><p class="hint" style="margin-top:0">Pon todas las que quieras: por ejemplo 30, 15 y 1 día antes.</p>
  <div class="f"><span>Días antes</span>${alertChips('tk-ad', al.days, 'días')}<div class="addal"><input type="number" inputmode="numeric" min="0" step="1" id="tk-adn" placeholder="15" aria-label="Días antes"><button type="button" class="btn sm soft" data-act="addAlert" data-l="tk-ad" data-u="días" data-in="tk-adn">${I('plus')}Añadir</button></div></div>
  <div class="f"><span>Km antes</span>${alertChips('tk-ak', al.km, 'km')}<div class="addal"><input type="number" inputmode="numeric" min="0" step="1" id="tk-akn" placeholder="500" aria-label="Km antes"><button type="button" class="btn sm soft" data-act="addAlert" data-l="tk-ak" data-u="km" data-in="tk-akn">${I('plus')}Añadir</button></div></div></fieldset>
  <fieldset class="fset"><legend>La última vez</legend><div class="g2">${fld('tk-ld', 'Fecha', inp('tk-ld', t.lastDate, 'date'))}${fld('tk-lk', 'Km', numI('tk-lk', t.lastKm, 'step="1"'))}</div><p class="hint">Si lo dejas en blanco y ya tienes ese mantenimiento en el taller, lo cojo de ahí.</p></fieldset>
  ${fld('tk-notes', 'Notas', txa('tk-notes', t.notes, 'Referencia del filtro, aceite que lleva…'))}
  ${tog('tk-on', t.enabled !== false, 'Aviso activo')}
  ${actions('delTask', id)}</form>`);
}
function saveTask(f) {
  const id = f.dataset.id, t = id ? S.tasks.find(x => x.id === id) : { id: uid(), carId: car().id, key: f.dataset.key || 'custom' };
  const list = n => [...new Set($$(`input[name="${n}"]`, f).map(x => +x.value).filter(x => x >= 0))];
  const mode = val(f, 'tk-mode');
  Object.assign(t, { name: val(f, 'tk-name') || 'Aviso', ic: val(f, 'tk-ic'), typeId: val(f, 'tk-type') || null, everyKm: num(val(f, 'tk-km')), everyMonths: num(val(f, 'tk-m')), fixed: mode === 'date', fixedDate: mode === 'date' ? (val(f, 'tk-fd') || null) : null, lastDate: val(f, 'tk-ld') || null, lastKm: num(val(f, 'tk-lk')), enabled: val(f, 'tk-on'), alerts: { days: list('tk-ad'), km: list('tk-ak') }, notes: val(f, 'tk-notes') });
  if (t.key === 'itv') { t.fixed = true; t.auto = f.elements['tk-auto'] ? val(f, 'tk-auto') : true; if (t.auto && !val(f, 'tk-fd') && t.lastDate) t.fixedDate = itvNext(S.cars.find(x => x.id === t.carId), t.lastDate); }
  if (!t.lastDate && t.typeId) fillFromHistory(t);
  if (!id) S.tasks.push(t);
  toast('Aviso guardado'); return true;
}
function openTplBulk() {
  const c = car(), have = new Set(byCar(S.tasks, c.id).map(t => t.key));
  sheet(`<form data-form="bulk">${shHead('Lista recomendada')}<p class="hint" style="margin-top:0">Intervalos orientativos. Después ajusta cada aviso a lo que diga el libro de tu coche o tu mecánico.</p>
  <div class="list" style="margin-top:10px">${templates(c).map(p => `<label class="row chkrow"><input type="checkbox" name="bk" value="${p.key}" ${have.has(p.key) ? 'disabled' : ''}><span class="icobox ${have.has(p.key) ? 'n' : ''}">${I(p.ic)}</span><span class="row-mid"><b>${esc(p.name)}</b><small>${have.has(p.key) ? 'Ya lo tienes' : esc(intervalText({ everyKm: p.key === 'fuelf' && !isDiesel(c) ? 60000 : p.km, everyMonths: p.key === 'itv' ? itvMonths(c) : p.m, fixed: p.fixed }))}</small></span></label>`).join('')}</div>
  <div class="frm-act"><button type="button" class="btn ghost" data-act="bulkAll">Marcar todos</button><button class="btn" type="submit">${I('check')}Añadir</button></div></form>`);
}
function saveBulk(f) {
  const c = car(), keys = $$('input[name="bk"]:checked', f).map(x => x.value); if (!keys.length) { toast('No has marcado ninguno'); return false; }
  templates(c).filter(p => keys.includes(p.key)).forEach(p => S.tasks.push(fillFromHistory(taskFromTpl(c, p))));
  toast(plural(keys.length, 'aviso añadido', 'avisos añadidos')); return true;
}

/* ---------- Menús ---------- */
function openQuick() {
  sheet(`${shHead('Apuntar')}<div class="quick">
  <button data-act="newFuel"><span class="icobox b">${I('fuel')}</span>Repostaje</button>
  <button data-act="newMaint"><span class="icobox">${I('wrench')}</span>Mantenimiento</button>
  <button data-act="newOdo"><span class="icobox n">${I('gauge')}</span>Km exactos</button>
  <button data-act="newLog"><span class="icobox n">${I('route')}</span>Viaje hecho</button></div>`);
}
function openMenu() {
  const ic = inCar();
  const it = ic ? [['garaje', 'garage', 'Cambiar de coche'], ['ficha', 'car', 'Ficha del coche'], ['calendario', 'cal', 'Calendario'], ['check', 'check', 'Revisión antes de viajar'], ['stats', 'chart', 'Estadísticas'], ['informes', 'report', 'Informes'], ['logros', 'trophy', 'Logros'], ['ayuda', 'dot', 'Cómo funciona'], ['ajustes', 'gear', 'Ajustes, apariencia y Google Drive']]
    : [['garaje', 'garage', 'Mis coches'], ['informes', 'report', 'Informes'], ['logros', 'trophy', 'Logros'], ['ayuda', 'dot', 'Cómo funciona'], ['ajustes', 'gear', 'Ajustes, apariencia y Google Drive']];
  sheet(`${shHead('Menú')}<div class="menu">${it.map(([r, i, l]) => `<button class="row" data-go="${r}"><span class="icobox n">${I(i)}</span><span class="row-mid"><b>${l}</b></span>${I('right')}</button>`).join('')}</div>`);
}
