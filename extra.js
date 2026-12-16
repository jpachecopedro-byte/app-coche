'use strict';
/* ===================== Periodos, ayuda, primeros pasos, apariencia y herramientas ===================== */
const PERS = [['7d', 'Semana'], ['30d', 'Mes'], ['90d', '3 meses'], ['1y', 'Año'], ['all', 'Todo']];
const PER_TXT = { '7d': 'en los últimos 7 días', '30d': 'en el último mes', '90d': 'en los últimos 3 meses', '1y': 'en el último año', all: 'desde que hay datos' };
R.per = '30d';
function perRange(c) {
  const T = today(), p = R.per;
  if (p === 'all') { const r = c ? readings(c) : []; const f = [r[0]?.date, ...(c ? [...byCar(S.fuel, c.id), ...byCar(S.maint, c.id)] : [...S.fuel, ...S.maint]).map(x => x.date)].filter(Boolean).sort()[0]; return [f || T, T]; }
  return [addDays(T, { '7d': -6, '30d': -29, '90d': -89, '1y': -364 }[p]), T];
}
const perBar = () => `<div class="perbar" role="group" aria-label="Periodo">${PERS.map(([k, l]) => `<button class="chip ${R.per === k ? 'on' : ''}" data-act="per" data-p="${k}">${l}</button>`).join('')}</div>`;
const inPer = (x, from, to) => x.date >= from && x.date <= to;
// Km que tenía el coche un día (dato real anterior + viajes desde entonces)
function kmAt(c, date) {
  const r = readings(c).filter(x => x.date <= date); if (!r.length) return null;
  const l = r[r.length - 1];
  const hasTrips = byCar(S.trips, c.id).some(x => x.active !== false) || S.log.some(x => x.carId === c.id);
  if (hasTrips) return l.km + tripKm(c, l.date, date, l.at || 0);
  const rr = realRate(c); return l.km + (rr ? rr * diffDays(l.date, date) : 0);
}
/* Km recorridos en un periodo.
   - trips: lo que dicen tus viajes (habituales en sus días + viajes sueltos del diario), día a día.
   - real: diferencia entre tus km reales. El primer día que usas la app solo sirve de punto de partida
     (si corriges los km ese día no cuenta como recorrido).
   - aprox: lo mayor de los dos. Si tus km reales dicen que has hecho más que tus viajes, mandan ellos. */
function tripsInRange(c, from, to) {
  let k = 0; const ts = byCar(S.trips, c.id).filter(t => t.active !== false), T = today();
  for (let d = from; d <= to; d = addDays(d, 1)) if (d !== T) ts.forEach(t => k += tripOnDay(t, d)); // hoy solo cuenta lo marcado como hecho
  byCar(S.log, c.id).forEach(l => {
    if (l.date < from || l.date > to) return;
    if (c.countFrom && l.date === c.countFrom && (l.at || 0) <= (c.countAt || 0)) return; // apuntado antes de reiniciar
    const tpl = l.tplId && S.trips.find(x => x.id === l.tplId);
    if (l.date === T || !(tpl && tpl.active !== false && tripOnDay(tpl, l.date) > 0)) k += logKm(l);
  });
  return k;
}
function periodKm(c, from, to) {
  if (c.countFrom && from < c.countFrom) from = c.countFrom; // contador reiniciado
  const r = readings(c).filter(x => x.date <= to);
  let real = 0;
  if (r.length) {
    // suma tramo a tramo sobre el máximo visto: un número mal escrito (más bajo) no infla nada;
    // las correcciones, el primer día y lo anterior a un reinicio solo ajustan el número
    const first = r[0].date; let top = r[0].km;
    for (let i = 1; i < r.length; i++) {
      const b = r[i], before = c.countFrom && (b.date < c.countFrom || (b.date === c.countFrom && (b.at || 0) <= (c.countAt || 0)));
      if (b.km > top) { if (!(b.date < from || b.date === first || b.fix || before)) real += b.km - top; top = b.km; }
    }
  }
  const start = r.length && r[0].date > from ? r[0].date : from; // no cuento días antes de empezar a llevar el coche
  const trips = tripsInRange(c, byCar(S.trips, c.id).length || byCar(S.log, c.id).length ? (r.length ? start : from) : from, to);
  return { aprox: Math.max(trips, real), real, trips, days: Math.max(1, diffDays(start, to) + 1) };
}

/* ----- Ayuda: «?» junto a cada dato ----- */
const HELP = {
  aprox: ['Km aproximados', 'En «Km recorridos» sumo tus viajes (los habituales en sus días y los sueltos del diario); si tus km reales dicen que has hecho más, uso los reales. En el cuentakilómetros, son los km que calculo que lleva el coche hoy. Parto de tu último dato real y le sumo los viajes habituales que tienes programados (por ejemplo, ir al trabajo de lunes a viernes) y los viajes sueltos del diario. Si no tienes viajes, uso tu ritmo de los últimos meses.'],
  reales: ['Km reales', 'Es el último número que has visto tú en el cuentakilómetros: el que pones a mano, al repostar, en el taller o al terminar un viaje del diario. Cada vez que pones uno, los aproximados empiezan a contar desde ahí.'],
  consumo: ['Consumo medio', 'Los litros que gasta el coche cada 100 km. Se calcula entre dos repostajes con el depósito lleno: los litros que echas al llenar divididos por los km que has hecho desde el llenado anterior. Por eso hace falta marcar «He llenado el depósito».'],
  costekm: ['Coste por km', 'Lo que te cuesta cada km: todo lo que has gastado (gasolina y taller) dividido entre los km recorridos. Multiplícalo por 100 y sabrás lo que te cuestan 100 km.'],
  estado: ['Estado del coche', 'Una nota de 0 a 100 según tus avisos: los que están al día suman, los que están cerca restan un poco y los vencidos restan más. Con 100 lo tienes todo en orden.'],
  ritmo: ['Ritmo', 'Cuántos km haces al mes, más o menos. Sale de tus viajes habituales o, si no tienes, de tus datos reales.'],
  gasto: ['Gasto', 'Todo lo que has apuntado en el periodo elegido: repostajes y taller (mantenimientos, ITV, seguro… si los apuntas como mantenimiento).'],
  precio: ['Precio medio del litro', 'Lo que has pagado de media por cada litro en el periodo: el total gastado en combustible dividido entre los litros.'],
  habituales: ['Viajes habituales', 'Los viajes que repites siempre (al trabajo, a clase, a ver a la familia). Les dices los km, los días y si es ida y vuelta, y yo voy sumando esos km cada día para calcular los aproximados sin que tengas que hacer nada.'],
  diario: ['Diario de viajes', 'Para apuntar los viajes que haces de verdad, sobre todo los que no son habituales (una escapada, un viaje largo). Los sueltos también suman a los km aproximados. Si al llegar pones los km del coche, cuenta como dato real.'],
  lecturas: ['Lecturas', 'Todos los km reales que has metido, estén donde estén: lecturas a mano, repostajes, taller y diario. Sirve para ver cuánto haces entre una y otra.'],
  avisos: ['Avisos', 'Recordatorios de mantenimiento: cambiar el aceite cada X km, la ITV, el seguro… Cada uno puede saltar por km, por tiempo o en una fecha, y le pones las alertas que quieras antes (por ejemplo 30 y 7 días, o 1.000 km).'],
  alertas: ['Alertas previas', 'Cuánto antes quieres que te avise. Puedes poner varias: con 30 y 15 días, el aviso se pone en «Pronto» a los 30 días y te vuelve a avisar a los 15.'],
  lleno: ['Depósito lleno', 'Márcalo cuando llenes hasta arriba. Es la única forma de saber exactamente cuánto ha gastado el coche. Si echas solo un poco, desmárcalo y se suma al siguiente llenado.'],
  tipos: ['Tipos de mantenimiento', 'La lista de cosas que se le hacen al coche (aceite, frenos, ITV…). Si algo no está, créalo con «Otro…». Si un tipo tiene un aviso, al apuntarlo en el taller el aviso se pone a cero.']
};
const qi = k => k && HELP[k] ? `<button class="qi" data-act="help" data-k="${k}" aria-label="¿Qué es ${esc(HELP[k][0])}?">?</button>` : '';
function openHelp(k) { const [t, d] = HELP[k] || ['', '']; sheet(`${shHead(esc(t))}<p style="font-size:17px">${esc(d)}</p><div class="frm-act"><button class="btn" data-act="close">Entendido</button></div>`); }

/* ----- Primeros pasos de cada coche ----- */
function setupSteps(c) {
  return [
    ['Pon los km que tiene ahora', !!lastExact(c), 'newOdo'],
    ['Completa la ficha (año, matrícula, motor…)', !!(c.year && (c.plate || c.engine)), 'editCar'],
    ['Pon una foto de tu coche de fondo', !!c.cover, 'goFotos'],
    ['Añade tus viajes habituales (al trabajo…)', byCar(S.trips, c.id).length > 0, 'newTrip'],
    ['Crea tus avisos: aceite, ITV, seguro…', byCar(S.tasks, c.id).length > 0, 'tplBulk'],
    ['Apunta tu primer repostaje', byCar(S.fuel, c.id).length > 0, 'newFuel']
  ];
}
function setupCard(c) {
  if (c.setupHidden) return '';
  const st = setupSteps(c), done = st.filter(x => x[1]).length; if (done === st.length) return '';
  return `<div class="sec"><div class="panel setup"><div class="tk-top"><div><h3 style="color:var(--ink);font:700 22px var(--fd)">Primeros pasos</h3><p class="mute">${done} de ${st.length} hechos</p></div><button class="lnk" data-act="hideSetup">Ocultar</button></div>
  <div class="meter" style="height:8px"><i style="width:${done / st.length * 100}%;background:var(--or)"></i></div>
  <div class="steps2">${st.map(([l, ok, act]) => `<button class="step ${ok ? 'ok' : ''}" ${ok ? 'disabled' : `data-act="${act}" data-id="${c.id}"`}><span class="ck">${ok ? I('check') : ''}</span><span>${l}</span>${ok ? '' : I('right')}</button>`).join('')}</div></div></div>`;
}

/* ----- Inicio ----- */
V.inicio = () => {
  const c = car(); if (!c) return noCar();
  const ki = kmInfo(c), ti = tasksInfo(c), h = health(ti), [from, to] = perRange(c);
  const fs = fuelStats(c, from, to), cc = costs(c, from, to), pk = periodKm(c, from, to);
  const pend = ti.filter(x => x.level === 'over' || x.level === 'soon');
  const top = (pend.length ? pend : ti.filter(x => x.level !== 'nodata')).slice(0, 2);
  const last = ki.last, srcTxt = { viajes: 'por tus viajes', ritmo: 'según tu ritmo', exacto: '' }[ki.src];
  const bgPhoto = c.cover && S.settings.heroBg !== 'dibujo';
  return `<section class="hero ${bgPhoto ? 'photo' : ''}">${bgPhoto ? `<img class="hero-bg" data-photo="${esc(c.cover)}" alt="">` : ''}<div class="sec">
  <div class="hero-head"><div><h1>${esc(carName(c))}</h1><p class="spec">${specLine(c) || 'Completa la ficha del coche'}</p><div class="tags">${plateHTML(c)}${statusTag(c)}</div></div></div>
  ${bgPhoto ? '' : `<div class="hero-pic">${carSVG(c)}</div>`}</div>${bgPhoto ? '<i class="stripe"></i>' : ''}</section>
  ${demoBanner()}${setupCard(c)}
  <div class="sec" style="margin-top:14px"><div class="cluster">
   <div class="lab">${ki.src === 'exacto' ? 'Kilómetros' : 'Kilómetros aproximados hoy'} ${qi(ki.src === 'exacto' ? 'reales' : 'aprox')}</div>
   ${last ? odoHTML(ki.est) : `<p class="nokm">¿Cuántos km tiene ahora?</p>`}
   ${last ? `<div class="kmpair"><div><span>Reales (los tuyos)</span><b>${fKm(last.km)}</b><small>${fDate(last.date)} · ${SRC[last.src][0].toLowerCase()}</small></div><div><span>Aproximados hoy</span><b>${fKm(ki.est)}</b><small>${ki.add >= 1 ? `<span class="up">+${fKm(ki.add)}</span> ${srcTxt}` : 'sin viajes desde entonces'}</small></div></div>` : '<p class="odo-meta">Míralo en el cuadro del coche y ponlo aquí. A partir de ahí lo calculo yo.</p>'}
   <div class="row2"><span></span><button class="btn" data-act="newOdo">${I('gauge')}${last ? 'Poner km reales' : 'Poner los km'}</button></div>
  </div></div>
  <div class="sec">${secH('Resumen', `<button class="lnk" data-act="resetCount">${I('clock')} Reiniciar km</button>`)}${c.countFrom ? `<p class="hint">Km contados desde el ${fDate(c.countFrom)}. <button class="lnk" data-act="undoReset">Quitar reinicio</button></p>` : ''}${perBar()}
  ${figs([['Km recorridos', fKm(pk.aprox), PER_TXT[R.per], 'aprox'], ['Gasto', fEur(cc.total, 0), `Gasolina ${fEur(cc.fuel, 0)} · taller ${fEur(cc.maint, 0)}`, 'gasto'], ['Coste por km', pk.aprox > 50 && cc.total ? fN(cc.total / pk.aprox, 3) + ' €' : '—', pk.aprox > 50 && cc.total ? `${fEur(cc.total / pk.aprox * 100, 0)} cada 100 km` : 'Faltan datos', 'costekm'], ['Repostajes', fN(fs.list.length), fs.liters ? `${fN(fs.liters, 0)} litros` : '']])}
  <div class="grid2" style="margin-top:10px">
   <div class="panel"><h3>Consumo medio ${qi('consumo')}</h3>${gaugeSVG(fs.avg, 3, 11)}<div class="gval"><b>${fs.avg ? fN(fs.avg, 1) : '—'}</b><span>L/100 km</span></div><p class="pmeta">${fs.avg ? PER_TXT[R.per] : 'Faltan dos llenados en este periodo'}</p></div>
   <div class="panel"><h3>Estado del coche ${qi('estado')}</h3><div class="ring">${ringSVG(h)}<div><b>${h ?? '—'}</b><span>de 100</span></div></div><p class="pmeta">${!ti.length ? 'Crea avisos para verlo' : pend.length ? `${plural(pend.length, 'aviso pendiente', 'avisos pendientes')}` : 'Todo al día'}</p></div>
  </div>
  ${secH('Próximos avisos', `<button class="lnk" data-go="avisos">Ver todos</button>`)}
  <div class="stack">${top.length ? top.map(taskRow).join('') : emptyBox(byCar(S.tasks, c.id).length ? 'Nada pendiente. Todo en orden.' : 'Aún no tienes avisos para este coche. Créalos y te aviso del aceite, la ITV, el seguro…', byCar(S.tasks, c.id).length ? '' : `<button class="btn" data-act="tplBulk">${I('plus')}Crear avisos</button>`)}</div>
  ${secH('Últimos movimientos')}
  ${activityRows(c, 3)}
  ${secH('Herramientas')}
  <div class="shortcuts"><button data-act="sub" data-tab="km" data-sub="calc">${I('euro')}Calcular viaje</button><button data-go="check">${I('check')}Revisión</button><button data-go="calendario">${I('cal')}Calendario</button><button data-go="stats">${I('chart')}Estadísticas</button><button data-go="informes">${I('report')}Informes</button><button data-act="sub" data-tab="km" data-sub="diario">${I('route')}Diario</button><button data-go="logros">${I('trophy')}Logros</button><button data-go="ayuda">${I('dot')}Ayuda</button></div>
  </div>`;
};

/* ----- Calculadora de viaje ----- */
function calcView(c) {
  const fs = fuelStats(c), cons = fs.avg ? round(fs.avg, 1) : (isDiesel(c) ? 5.5 : 6.5), price = fs.lastPrice || 1.5;
  return `<p class="hint">Cuánto te cuesta un viaje con este coche. Pongo tu consumo y el último precio; cámbialos si quieres.</p>
  <div class="panel" style="margin-top:10px">
  <div class="g2">${fld('ct-from', 'Desde', inp('ct-from', 'Mi casa', 'text', 'data-ct'))}${fld('ct-to', 'Hasta', inp('ct-to', '', 'text', 'data-ct placeholder="Valencia"'))}</div>
  <div class="g2" style="align-items:end">${fld('ct-km', 'Km (solo ida)', numI('ct-km', '', 'data-ct placeholder="350"'))}<a id="ct-maps" class="btn ghost" style="margin-top:12px" href="${esc(mapsLink('', ''))}" target="_blank" rel="noopener">${I('map')}Ver en Maps</a></div>
  ${tog('ct-round', true, 'Ida y vuelta')}
  <div class="g2">${fld('ct-cons', 'Consumo (L/100 km)', numI('ct-cons', cons, 'data-ct'))}${fld('ct-price', 'Precio (€/L)', numI('ct-price', price, 'data-ct step="0.001"'))}</div>
  <div class="g2">${fld('ct-toll', 'Peajes y parking (€)', numI('ct-toll', '', 'data-ct placeholder="0"'))}${fld('ct-ppl', 'Personas', numI('ct-ppl', 1, 'data-ct step="1" min="1"'))}</div></div>
  <div class="cluster ct-out" id="ct-out" style="margin-top:12px"></div>
  <button class="btn block ghost" style="margin-top:10px" data-act="ctLog">${I('route')}Apuntarlo en el diario</button>`;
}
function calcTrip() {
  const g = id => num($('#' + id)?.value), km = (g('ct-km') || 0) * ($('#ct-round')?.checked ? 2 : 1), cons = g('ct-cons') || 0, price = g('ct-price') || 0, toll = g('ct-toll') || 0, ppl = Math.max(1, g('ct-ppl') || 1);
  const L = km * cons / 100, fuel = L * price, tot = fuel + toll, c = car(), co2 = L * (isDiesel(c) ? 2.65 : 2.31), range = c.tank && cons ? c.tank / cons * 100 : null;
  const o = $('#ct-out'); if (!o) return;
  $('#ct-maps').href = mapsLink($('#ct-from').value, $('#ct-to').value);
  o.innerHTML = `<div class="lab">Total del viaje</div><div class="ct-big">${fEur(tot)}</div>
  <div class="kmpair"><div><span>Por persona</span><b>${fEur(tot / ppl)}</b><small>entre ${plural(ppl, 'persona', 'personas')}</small></div><div><span>Combustible</span><b>${fN(L, 1)} L</b><small>${fEur(fuel)} · ${fKm(km)}</small></div></div>
  <p class="odo-meta" style="margin-top:10px">${range ? (km <= range ? `Te llega con un depósito (unos ${fKm(range)} de autonomía).` : `Necesitarás repostar unas ${Math.ceil(km / range) - 1 || 1} veces por el camino.`) : 'Pon el depósito en la ficha y te digo si te llega.'} Unos ${fN(co2, 0)} kg de CO₂.</p>`;
}

/* ----- Revisión antes de un viaje ----- */
const CHECK = ['Nivel de aceite', 'Líquido refrigerante', 'Líquido de frenos', 'Agua del limpiaparabrisas', 'Presión de las ruedas (y la de repuesto)', 'Dibujo de los neumáticos', 'Luces: cortas, largas, intermitentes y freno', 'Escobillas', 'Chaleco, triángulos o baliza V16', 'Documentación: permiso, ficha técnica y seguro', 'Depósito lleno', 'Cargador del móvil y soporte'];
V.check = () => {
  const c = car(); if (!c) return noCar();
  const items = [...CHECK, ...(S.settings.checkExtra || [])], st = c.check || {}, n = items.filter(x => st[x]).length;
  return `${head('Revisión antes de viajar', `${n} de ${items.length} revisado`, `<button class="btn ghost sm" data-act="checkReset">Empezar de nuevo</button>`)}
  <div class="sec"><div class="meter" style="height:10px"><i style="width:${n / items.length * 100}%;background:var(--or)"></i></div>
  <div class="list" style="margin-top:12px">${items.map(x => `<label class="row chkrow"><input type="checkbox" data-check="${esc(x)}" ${st[x] ? 'checked' : ''}><span class="row-mid"><b style="white-space:normal">${esc(x)}</b></span></label>`).join('')}</div>
  <div class="addal" style="margin-top:12px"><input id="ck-new" placeholder="Añadir algo a la lista" style="max-width:none"><button class="btn sm soft" data-act="checkAdd">${I('plus')}Añadir</button></div>
  ${n === items.length ? `<div class="banner" style="margin-top:14px"><b>Todo listo. ¡Buen viaje!</b></div>` : ''}</div>`;
};

/* ----- Ayuda ----- */
V.ayuda = () => `${head('Cómo funciona')}<div class="sec">
  <div class="panel"><p>Mi garaje guarda todo lo de tus coches. Empiezas eligiendo un coche y, dentro, tienes estas pestañas:</p></div>
  ${[['home', 'Inicio', 'El resumen del coche: los km reales y los aproximados, lo que has gastado y recorrido en el periodo que elijas (semana, mes, año…), el consumo, el estado y los próximos avisos.'], ['fuel', 'Repostar', 'Cada vez que eches gasolina o gasoil, apunta los km, los litros y el precio. Con eso calculo el consumo y lo que gastas. En «Consumo y precios» ves gráficas y qué gasolinera te sale mejor.'], ['wrench', 'Taller', 'Todo lo que le haces al coche, con el coste, el taller, comentarios y fotos de la factura. En «Gastos» ves en qué se te va el dinero.'], ['road', 'Km', 'Tus km reales, los aproximados y cómo los calculo. En «Habituales» programas los viajes que repites; en «Diario» apuntas los que haces; en «Calculadora» sabes lo que cuesta un viaje.'], ['bell', 'Avisos', 'Tus recordatorios: aceite, ITV, seguro… Tú decides cada cuánto y con cuántos días o km de antelación te aviso. En «Calendario» los ves por fechas.'], ['car', 'Coche', 'La ficha completa: motor, bastidor, compra, datos que quieras añadir, fotos (la portada sale de fondo en el inicio) y documentos.']].map(([i, t, d]) => `<div class="row" style="align-items:flex-start"><span class="icobox">${I(i)}</span><span class="row-mid"><b>${t}</b><span style="display:block;color:var(--mute);white-space:normal">${d}</span></span></div>`).join('')}
  ${secH('Dudas rápidas')}<div class="stack">${Object.keys(HELP).map(k => `<details class="panel"><summary>${esc(HELP[k][0])}</summary><p style="margin-top:8px">${esc(HELP[k][1])}</p></details>`).join('')}</div></div>`;

/* ----- Apariencia ----- */
const STYLES = [['celeste', 'Celeste y naranja', '#a3d9ed', '#e8590c'], ['carbono', 'Carbono y rojo', '#23262b', '#e1121b'], ['verde', 'Verde carreras', '#0f4a35', '#d4a017'], ['blanco', 'Blanco y azul', '#eef1f5', '#1f4fbf'], ['amarillo', 'Amarillo y negro', '#f5c400', '#111111']];
let HOST_THEME = null;
function applyLook() {
  const r = document.documentElement, st = S.settings;
  if (HOST_THEME === null) HOST_THEME = r.getAttribute('data-theme') || '';
  if (st.theme && st.theme !== 'auto') r.setAttribute('data-theme', st.theme); else if (HOST_THEME) r.setAttribute('data-theme', HOST_THEME); else r.removeAttribute('data-theme');
  r.dataset.style = st.style || 'celeste';
  const s = STYLES.find(x => x[0] === (st.style || 'celeste')); $$('meta[name="theme-color"]').forEach(m => m.content = s[2]);
}
const lookPanel = () => `<div class="panel">
  <div class="f"><span>Decoración</span><div class="liveries">${STYLES.map(([k, n, a, b]) => `<button class="livery ${(S.settings.style || 'celeste') === k ? 'on' : ''}" data-act="setLook" data-k="style" data-v="${k}"><i style="background:linear-gradient(135deg,${a} 0 58%,${b} 58% 72%,${a} 72%)"></i>${n}</button>`).join('')}</div></div>
  <div class="f"><span>Tema</span><div class="chips">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Oscuro']].map(([k, l]) => `<button class="chip ${(S.settings.theme || 'auto') === k ? 'on' : ''}" data-act="setLook" data-k="theme" data-v="${k}">${l}</button>`).join('')}</div></div>
  <div class="f"><span>Fondo del inicio</span><div class="chips">${[['foto', 'Foto de portada del coche'], ['dibujo', 'Dibujo']].map(([k, l]) => `<button class="chip ${(S.settings.heroBg || 'foto') === k ? 'on' : ''}" data-act="setLook" data-k="heroBg" data-v="${k}">${l}</button>`).join('')}</div><small>La foto de portada se elige en Coche › Fotos.</small></div></div>`;
