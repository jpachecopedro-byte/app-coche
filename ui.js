'use strict';
/* ===================== Vistas ===================== */
let R = { tab: 'inicio', sub: { km: 'historial', avisos: 'proximos' }, cal: null, calSel: null, range: 'year', q: '' };
const V = {};
let CH = {}, chN = 0; const ROS = [];

const pill = l => { const m = { over: ['Vencido', 'alert'], soon: ['Pronto', 'clock'], ok: ['Al día', 'check'], nodata: ['Sin datos', 'dot'] }[l]; return `<span class="pill ${l}">${I(m[1])}${m[0]}</span>`; };
const plateHTML = c => c.plate ? `<span class="plate"><b>E</b><span>${esc(c.plate)}</span></span>` : '';
const STATUS = { uso: 'En uso', venta: 'En venta', vendido: 'Vendido', parado: 'Parado' };
const statusTag = c => c.status && c.status !== 'uso' ? `<span class="tag">${STATUS[c.status] || ''}</span>` : '';
const specLine = c => [c.version, c.cv ? c.cv + ' CV' : '', c.fuel, c.year].filter(Boolean).map(esc).join(' · ');
const carPic = (c, cls = '') => c.cover ? `<img class="photo ${cls}" data-photo="${esc(c.cover)}" alt="Foto del ${esc(carName(c))}">` : carSVG(c, cls);
const head = (t, sub, act = '') => `<div class="sec phead"><div><h1 class="title">${t}</h1>${sub ? `<p class="sub">${sub}</p>` : ''}</div>${act}</div>`;
const figs = a => `<div class="figs">${a.map(([l, v, s, h]) => `<div class="fg"><span>${l}${h ? ' ' + qi(h) : ''}</span><b>${v}</b>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</div>`;
const secH = (t, act = '') => `<div class="sec-h"><h2>${t}</h2>${act}</div>`;
const emptyBox = (txt, btn = '') => `<div class="empty"><p>${txt}</p>${btn}</div>`;
const dateBox = s => { const d = parseD(s); return `<span class="datebox"><b>${d.getDate()}</b>${MES[d.getMonth()]}</span>`; };
const SRC = { init: ['Punto de partida', 'flag'], odo: ['Lectura a mano', 'gauge'], fuel: ['Repostaje', 'fuel'], maint: ['Taller', 'wrench'], log: ['Diario de viajes', 'route'] };
const mapsLink = (from, to) => { const p = new URLSearchParams({ api: '1', travelmode: 'driving' }); if (from && !/^(mi )?casa$/i.test(from.trim())) p.set('origin', from); if (to) p.set('destination', to); return 'https://www.google.com/maps/dir/?' + p.toString(); };
const noCar = () => `<section class="hero welcome"><div class="sec"><h1>Mi garaje</h1><p class="spec">Repostajes, taller, avisos, ITV, viajes e informes de tus coches. Todo se guarda en tu móvil.</p><div class="hero-pic">${carSVG({ paint: '#e8590c', brand: 'Mi', model: 'coche' })}</div></div></section>
  <div class="sec"><div class="welcome-opts">
   <button class="wopt main" data-act="newCar"><span class="icobox">${I('plus')}</span><span><b>Empezar de cero</b><small>Añade tu primer coche y ve metiendo tus datos</small></span></button>

   <button class="wopt" data-act="loadDemo"><span class="icobox n">${I('star')}</span><span><b>Probar con datos de ejemplo</b><small>Para ver cómo funciona todo; luego los quitas</small></span></button>
   <label class="wopt"><span class="icobox n">${I('copy')}</span><span><b>Restaurar una copia</b><small>Desde un archivo de copia de seguridad</small></span><input type="file" accept=".json,application/json" data-act-file="restore" hidden></label>
   ${typeof Drive !== 'undefined' && Drive.usable() ? `<button class="wopt" data-go="ajustes"><span class="icobox b">${I('cloud')}</span><span><b>Traer mis datos de Google Drive</b><small>Si ya la usas en otro dispositivo</small></span></button>` : ''}
  </div></div>`;
const demoBanner = () => S.demo ? `<div class="sec"><div class="banner"><span>Estás viendo <b>datos de ejemplo</b> para probar la app.</span><button class="btn sm" data-act="clearDemo">Empezar con mis datos</button></div></div>` : '';

function chart(type, data, opt = {}) { const id = 'ch' + (++chN); CH[id] = { type, data, opt }; return `<div class="fig ${opt.cls || ''}" data-chart="${id}"><svg role="img" aria-label="${esc(opt.label || 'Gráfico')}"></svg><div class="tip"></div></div>`; }
function mountCharts() {
  ROS.splice(0).forEach(r => r.disconnect());
  $$('[data-chart]').forEach(fig => { const c = CH[fig.dataset.chart]; if (!c) return; const draw = () => { try { (c.type === 'line' ? drawLine : drawBars)(fig, c.data, c.opt); } catch (e) { console.error(e); } }; const ro = new ResizeObserver(draw); ro.observe(fig); ROS.push(ro); });
}
function niceTicks(lo, hi, n = 4) { const raw = (hi - lo || 1) / n, p = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw); const t = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) t.push(round(v, 6)); return t; }
function drawLine(fig, data, o) {
  const svg = fig.querySelector('svg'), tip = fig.querySelector('.tip'), W = fig.clientWidth, H = fig.clientHeight;
  if (!W || !H || !data.length) return;
  const m = { l: o.ml || 46, r: 16, t: 20, b: 30 };
  let lo = Math.min(...data.map(d => d.y)), hi = Math.max(...data.map(d => d.y));
  if (o.ref != null) { lo = Math.min(lo, o.ref); hi = Math.max(hi, o.ref); }
  const pd = (hi - lo) * .2 || Math.abs(hi) * .1 || 1; lo -= pd; hi += pd; if (o.zero) lo = 0;
  const t = niceTicks(lo, hi, 4); lo = Math.min(lo, t[0]); hi = Math.max(hi, t[t.length - 1]);
  const iw = W - m.l - m.r, ih = H - m.t - m.b, X = i => m.l + (data.length === 1 ? iw / 2 : i * iw / (data.length - 1)), Y = v => m.t + (hi - v) / (hi - lo) * ih;
  let g = '';
  t.forEach(v => { g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${m.l - 8}" y="${Y(v) + 4.5}" text-anchor="end">${fN(v, o.td ?? 0)}</text>`; });
  const pts = data.map((d, i) => [X(i), Y(d.y)]), line = 'M' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('L');
  g += `<path d="${line}L${pts[pts.length - 1][0].toFixed(1)},${m.t + ih}L${pts[0][0].toFixed(1)},${m.t + ih}Z" class="area"/>`;
  if (o.ref != null) { const y = Y(o.ref); g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y}" y2="${y}" class="ref"/><text x="${W - m.r}" y="${y - 7}" text-anchor="end" class="rl">${esc(o.refLabel || '')}</text>`; }
  g += `<path d="${line}" class="ln"/>`;
  if (data.length <= 40) pts.forEach(p => g += `<circle cx="${p[0]}" cy="${p[1]}" r="4" class="pt"/>`);
  const xl = [...new Set([0, ...(W >= 520 && data.length > 4 ? [Math.floor((data.length - 1) / 2)] : []), data.length - 1])];
  xl.forEach(i => { const an = data.length === 1 ? 'middle' : i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'; g += `<text x="${X(i)}" y="${H - 8}" text-anchor="${an}">${esc(data[i].x)}</text>`; });
  g += `<line class="cross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ih}" style="display:none"/><circle class="hot" r="6" style="display:none"/><rect x="${m.l - 12}" y="0" width="${iw + 24}" height="${H}" fill="transparent" class="hit"/>`;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g;
  const hit = svg.querySelector('.hit'), cr = svg.querySelector('.cross'), hot = svg.querySelector('.hot');
  const show = e => {
    const r = svg.getBoundingClientRect(); let i = data.length === 1 ? 0 : Math.round((e.clientX - r.left - m.l) / iw * (data.length - 1)); i = clamp(i, 0, data.length - 1);
    const [px, py] = pts[i]; cr.setAttribute('x1', px); cr.setAttribute('x2', px); cr.style.display = ''; hot.setAttribute('cx', px); hot.setAttribute('cy', py); hot.style.display = '';
    tip.innerHTML = `<b>${esc(data[i].tip || fN(data[i].y, o.td ?? 1))}</b>${esc(data[i].sub || data[i].x)}`; tip.style.display = 'block';
    const tw = tip.offsetWidth; tip.style.left = clamp(px - tw / 2, 0, W - tw) + 'px'; tip.style.top = Math.max(0, py - tip.offsetHeight - 14) + 'px';
  };
  hit.onpointermove = show; hit.onpointerdown = show; hit.onpointerleave = () => { cr.style.display = 'none'; hot.style.display = 'none'; tip.style.display = 'none'; };
}
function drawBars(fig, data, o) {
  const svg = fig.querySelector('svg'), tip = fig.querySelector('.tip'), W = fig.clientWidth, H = fig.clientHeight;
  if (!W || !H || !data.length) return;
  const m = { l: 50, r: 6, t: 16, b: 30 }, keys = o.keys;
  const tot = data.map(d => keys.reduce((s, [k]) => s + (d[k] || 0), 0)), t = niceTicks(0, Math.max(...tot, 1), 4), hi = Math.max(Math.max(...tot, 1), t[t.length - 1]);
  const iw = W - m.l - m.r, ih = H - m.t - m.b, slot = iw / data.length, bw = clamp(slot * .62, 4, 40), Y = v => m.t + ih - v / hi * ih;
  let g = '';
  t.forEach(v => { g += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${m.l - 8}" y="${Y(v) + 4.5}" text-anchor="end">${fN(v)}${o.unit || ''}</text>`; });
  const every = Math.ceil(data.length / Math.max(1, Math.floor(iw / 44)));
  data.forEach((d, i) => {
    const cx = m.l + slot * i + slot / 2; let base = m.t + ih;
    g += `<rect class="bh" data-i="${i}" x="${(cx - slot / 2).toFixed(1)}" y="${m.t}" width="${slot.toFixed(1)}" height="${ih}" opacity="0"/>`;
    keys.forEach(([k, , cls], j) => { const v = d[k] || 0; if (v <= 0) return; const h = v / hi * ih, gap = j > 0 && base < m.t + ih ? 2 : 0; g += `<rect class="${cls}" x="${(cx - bw / 2).toFixed(1)}" y="${(base - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, h - gap).toFixed(1)}" rx="3" pointer-events="none"/>`; base -= h; });
    if (i % every === 0 || i === data.length - 1 && data.length < 8) g += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(d.x)}</text>`;
  });
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = g;
  const hl = svg.querySelectorAll('.bh');
  const show = e => {
    const r = svg.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left - m.l) / slot), 0, data.length - 1), d = data[i];
    hl.forEach((x, j) => x.setAttribute('opacity', j === i ? 1 : 0));
    tip.innerHTML = `<b>${esc(d.label || d.x)}: ${fEur(tot[i], 0)}</b>${keys.map(([k, n]) => `${n} ${fEur(d[k] || 0, 0)}`).join(' · ')}`; tip.style.display = 'block';
    const cx = m.l + slot * i + slot / 2, tw = tip.offsetWidth; tip.style.left = clamp(cx - tw / 2, 0, W - tw) + 'px'; tip.style.top = Math.max(0, Y(tot[i]) - tip.offsetHeight - 10) + 'px';
  };
  svg.onpointermove = show; svg.onpointerdown = show; svg.onpointerleave = () => { tip.style.display = 'none'; hl.forEach(x => x.setAttribute('opacity', 0)); };
}
const hbars = (rows, fmt) => { const mx = Math.max(...rows.map(r => r.v), 1); return `<div class="hb">${rows.map(r => `<div class="hb-r"><span class="hb-l">${esc(r.l)}</span><span class="hb-v">${fmt(r.v)}${r.s ? ` <small>· ${esc(r.s)}</small>` : ''}</span><span class="hb-t"><i style="width:${(r.v / mx * 100).toFixed(1)}%"></i></span></div>`).join('')}</div>`; };
function monthSeries(c, from, to) {
  const start = parseD(from), end = parseD(to), out = [];
  const d = new Date(start.getFullYear(), start.getMonth(), 1);
  while (d <= end && out.length < 36) { const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; out.push({ k, x: MES[d.getMonth()], label: `${MESL[d.getMonth()]} ${d.getFullYear()}`, fuel: 0, maint: 0 }); d.setMonth(d.getMonth() + 1); }
  const idx = Object.fromEntries(out.map((o, i) => [o.k, i]));
  const cars = c ? [c] : S.cars;
  cars.forEach(cc => { byCar(S.fuel, cc.id).forEach(f => { const i = idx[f.date.slice(0, 7)]; if (i != null && f.date >= from && f.date <= to) out[i].fuel += f.total || 0; }); byCar(S.maint, cc.id).forEach(x => { const i = idx[x.date.slice(0, 7)]; if (i != null && x.date >= from && x.date <= to) out[i].maint += mCost(x); }); });
  return out;
}

/* ---------- filas reutilizables ---------- */
function taskRow(o) {
  const t = o.t, L = [];
  if (o.kmLeft != null) L.push(o.kmLeft > 0 ? `Faltan <b>${fKm(o.kmLeft)}</b>${o.estDate ? ` · ≈ ${fDate(o.estDate)}` : ''}` : `Te has pasado <b>${fKm(-o.kmLeft)}</b>`);
  if (o.daysLeft != null) L.push(o.daysLeft < 0 ? `Venció hace <b>${plural(-o.daysLeft, 'día', 'días')}</b> (${fDate(o.dueDate)})` : o.daysLeft === 0 ? '<b>Vence hoy</b>' : `${t.fixed ? 'Fecha' : 'Toca'}: <b>${fDate(o.dueDate)}</b> · ${relDays(o.daysLeft)}`);
  if (o.level === 'nodata') L.push(t.key === 'itv' ? 'Pon el año o la fecha de matriculación del coche' : 'Dime cuándo se hizo la última vez');
  if (o.hitTxt) L.push(`<span class="hit">${I('bell')}${esc(o.hitTxt[0].toUpperCase() + o.hitTxt.slice(1))}</span>`);
  const intv = (t.key === 'itv' && t.auto !== false ? itvRule(S.cars.find(c => c.id === t.carId) || {}) : intervalText(t)) + ' · ' + alertTxt(t);
  return `<div class="task lv-${o.level}"><span class="icobox ${o.level === 'nodata' ? 'n' : ''}">${I(t.ic)}</span><div><div class="tk-top"><b>${esc(t.name)}</b>${pill(o.level)}</div>${o.level !== 'nodata' ? `<div class="meter"><i style="width:${Math.round(o.pct * 100)}%"></i></div>` : ''}<p>${L.join('<br>')}</p><p class="tk-int">${esc(intv)}</p></div><div class="tk-act"><button class="btn sm" data-act="taskDone" data-id="${t.id}">${I('check')}Hecho</button><button class="btn sm ghost" data-act="editTask" data-id="${t.id}">${I('edit')}Ajustar</button></div></div>`;
}
function fuelRow(f, fs) {
  const k = fs.cons[f.id], cmp = k && fs.avg ? (k.c < fs.avg * .97 ? 'good' : k.c > fs.avg * 1.03 ? 'bad' : '') : '';
  return `<button class="row" data-act="fuel" data-id="${f.id}">${dateBox(f.date)}<span class="row-mid"><b>${esc(f.station || 'Gasolinera')}</b><small>${[f.liters ? fN(f.liters, 2) + ' L' : '', f.price ? fN(f.price, 3) + ' €/L' : '', f.km != null ? fKm(f.km) : '', f.full ? '' : 'parcial'].filter(Boolean).join(' · ') || 'Solo importe'}</small></span><span class="row-end"><b>${fEur(f.total)}</b>${k ? `<span class="cons ${cmp}">${fN(k.c, 1)} L/100</span>` : ''}</span></button>`;
}
function maintRow(m) {
  const t = typeOf((m.types || [])[0]);
  return `<button class="row" data-act="maint" data-id="${m.id}"><span class="icobox">${I(t ? t.ic : 'wrench')}</span><span class="row-mid"><b>${esc(m.title || 'Mantenimiento')}</b><small>${fDate(m.date)} · ${fKm(m.km)}${m.shop ? ' · ' + esc(m.shop) : ''}</small>${(m.photos || []).length ? `<span class="minis">${m.photos.slice(0, 4).map(p => `<img data-photo="${esc(p)}" alt="">`).join('')}</span>` : ''}</span><span class="row-end"><b>${m.free ? "Gratis" : fEur(m.cost)}</b>${(m.photos || []).length ? `<span class="clip">${I('cam')}${m.photos.length}</span>` : ''}</span></button>`;
}
function activityRows(c, n) {
  const a = [...byCar(S.fuel, c.id).map(o => ({ d: o.date, k: 'fuel', o })), ...byCar(S.maint, c.id).map(o => ({ d: o.date, k: 'maint', o })), ...byCar(S.odo, c.id).map(o => ({ d: o.date, k: 'odo', o })), ...byCar(S.log, c.id).map(o => ({ d: o.date, k: 'log', o }))].sort((x, y) => x.d < y.d ? 1 : x.d > y.d ? -1 : 0).slice(0, n);
  if (!a.length) return emptyBox('Todavía no hay movimientos. Usa el botón + para apuntar el primero.');
  return `<div class="list">${a.map(({ k, o }) => {
    if (k === 'fuel') return `<button class="row" data-act="fuel" data-id="${o.id}"><span class="icobox b">${I('fuel')}</span><span class="row-mid"><b>Repostaje · ${esc(o.station || '')}</b><small>${fDate(o.date)} · ${fN(o.liters, 1)} L</small></span><span class="row-end"><b>${fEur(o.total)}</b></span></button>`;
    if (k === 'maint') return `<button class="row" data-act="maint" data-id="${o.id}"><span class="icobox">${I('wrench')}</span><span class="row-mid"><b>${esc(o.title)}</b><small>${fDate(o.date)}${o.shop ? ' · ' + esc(o.shop) : ''}</small></span><span class="row-end"><b>${o.free ? "Gratis" : fEur(o.cost)}</b></span></button>`;
    if (k === 'log') return `<button class="row" data-act="log" data-id="${o.id}"><span class="icobox n">${I('route')}</span><span class="row-mid"><b>Viaje a ${esc(o.to || '—')}</b><small>${fDate(o.date)}${o.purpose ? ' · ' + esc(o.purpose) : ''}</small></span><span class="row-end"><b>${fKm(logKm(o))}</b></span></button>`;
    return `<button class="row" data-act="odo" data-id="${o.id}"><span class="icobox n">${I('gauge')}</span><span class="row-mid"><b>Lectura de km</b><small>${fDate(o.date)}${o.note ? ' · ' + esc(o.note) : ''}</small></span><span class="row-end"><b>${fKm(o.km)}</b></span></button>`;
  }).join('')}</div>`;
}

/* ---------- Inicio ---------- */
V.inicio = () => {
  const c = car(); if (!c) return noCar();
  const ki = kmInfo(c), fs = fuelStats(c), ti = tasksInfo(c), h = health(ti), mo = costs(c, addDays(today(), -29)), cpk = costPerKm(c);
  const pend = ti.filter(x => x.level === 'over' || x.level === 'soon');
  const top = (pend.length ? pend : ti.filter(x => x.level !== 'nodata')).slice(0, 2);
  const last = ki.last, ach = achievements(), done = ach.filter(a => a.done).length;
  const srcTxt = { viajes: 'por tus viajes', ritmo: 'según tu ritmo habitual', exacto: '' }[ki.src];
  return `<section class="hero"><div class="sec">
  <div class="hero-head"><div><h1>${esc(carName(c))}</h1><p class="spec">${specLine(c) || 'Completa la ficha del coche'}</p><div class="tags">${plateHTML(c)}${statusTag(c)}</div></div>
  </div>
  <div class="hero-pic">${carPic(c)}</div></div></section>
  ${demoBanner()}
  <div class="sec" style="margin-top:14px"><div class="cluster">
   <div class="lab">${ki.src === 'exacto' ? 'Kilómetros' : 'Kilómetros aproximados hoy'}</div>
   ${last ? odoHTML(ki.est) : `<p class="nokm">¿Cuántos km tiene ahora?</p>`}
   ${last ? `<div class="kmpair"><div><span>Reales (los tuyos)</span><b>${fKm(last.km)}</b><small>${fDate(last.date)} · ${SRC[last.src][0].toLowerCase()}</small></div><div><span>Aproximados hoy</span><b>${fKm(ki.est)}</b><small>${ki.add >= 1 ? `<span class="up">+${fKm(ki.add)}</span> ${srcTxt}` : 'sin viajes desde entonces'}</small></div></div>` : '<p class="odo-meta">Indica los km actuales del coche</p>'}
   <div class="row2"><span></span><button class="btn" data-act="newOdo">${I('gauge')}${last ? 'Actualizar km' : 'Poner los km'}</button></div>
  </div></div>
  <div class="sec"><div class="grid2" style="margin-top:10px">
   <div class="panel"><h3>Consumo medio</h3>${gaugeSVG(fs.avg, 3, 11)}<div class="gval"><b>${fs.avg ? fN(fs.avg, 1) : '—'}</b><span>L/100 km</span></div><p class="pmeta">${fs.last ? `Último depósito ${fN(fs.last, 1)}` : 'Llena el depósito dos veces para calcularlo'}</p></div>
   <div class="panel"><h3>Estado del coche</h3><div class="ring">${ringSVG(h)}<div><b>${h ?? '—'}</b><span>de 100</span></div></div><p class="pmeta">${pend.length ? `${plural(pend.length, 'aviso pendiente', 'avisos pendientes')}` : 'Todo al día'}</p></div>
  </div>
  ${figs([['Últimos 30 días', fEur(mo.total, 0), `Combustible ${fEur(mo.fuel, 0)} · taller ${fEur(mo.maint, 0)}`], ['Coste por km', cpk ? fN(cpk, 3) + ' €' : '—', 'Combustible y taller'], ['Precio medio', fs.avgPrice ? fN(fs.avgPrice, 3) + ' €/L' : '—', fs.lastPrice ? `Último ${fN(fs.lastPrice, 3)} €/L` : ''], ['Ritmo', ki.rate ? fKm(ki.rate * 30.44) : '—', 'al mes']])}
  ${secH('Próximos avisos', `<button class="lnk" data-go="avisos">Ver todos</button>`)}
  <div class="stack">${top.length ? top.map(taskRow).join('') : emptyBox(byCar(S.tasks, c.id).length ? 'Nada pendiente. Todo en orden.' : 'Aún no tienes avisos para este coche. Crea los que quieras: aceite, ITV, seguro…', byCar(S.tasks, c.id).length ? '' : `<button class="btn" data-act="newTask">${I('plus')}Crear un aviso</button>`)}</div>
  ${secH('Últimos movimientos')}
  ${activityRows(c, 3)}
  ${secH('Más')}
  <div class="shortcuts"><button data-go="calendario">${I('cal')}Calendario</button><button data-go="stats">${I('chart')}Estadísticas</button><button data-go="informes">${I('report')}Informes</button><button data-act="sub" data-tab="km" data-sub="diario">${I('route')}Viajes</button></div>
  </div>`;
};

const segBar = (tab, items) => `<div class="seg sticky">${items.map(([k, l]) => `<button class="${R.sub[tab] === k ? 'on' : ''}" data-act="sub" data-tab="${tab}" data-sub="${k}">${l}</button>`).join('')}</div>`;
R.sub.repostajes = 'lista'; R.sub.taller = 'lista'; R.sub.ficha = 'datos';

/* ---------- Repostajes ---------- */
V.repostajes = () => {
  const c = car(); if (!c) return noCar();
  const [from, to] = perRange(c), fs = fuelStats(c, from, to);
  let body = '';
  if (R.sub.repostajes === 'lista') {
    const list = fs.list.slice().sort((a, b) => b.date < a.date ? -1 : b.date > a.date ? 1 : b.km - a.km);
    let html = '', lastM = '';
    list.forEach(f => { const mk = f.date.slice(0, 7); if (mk !== lastM) { const d = parseD(f.date); html += `<p class="mhead">${MESL[d.getMonth()]} ${d.getFullYear()}</p>`; lastM = mk; } html += fuelRow(f, fs); });
    body = `${perBar()}${figs([['Gastado', fEur(fs.cost, 0), PER_TXT[R.per], 'gasto'], ['Repostajes', fN(fs.list.length), `${fN(fs.liters, 0)} litros`], ['Consumo medio', fs.avg ? fN(fs.avg, 1) : '—', 'L/100 km', 'consumo'], ['Precio medio', fs.avgPrice ? fN(fs.avgPrice, 3) : '—', '€/L', 'precio']])}
    <div style="margin-top:8px">${list.length ? `<div class="list">${html}</div>` : fs.all.length ? emptyBox('No hay repostajes en este periodo.', `<button class="btn ghost" data-act="per" data-p="all">Ver todos</button>`) : emptyBox('Apunta tu primer repostaje: km, litros, precio y gasolinera. Con dos llenados te calculo el consumo.', `<button class="btn" data-act="newFuel">${I('plus')}Nuevo repostaje</button>`)}</div>`;
  } else {
    const cd = fs.list.filter(f => fs.cons[f.id]).slice(-24).map(f => ({ x: fDate(f.date), y: fs.cons[f.id].c, tip: `${fN(fs.cons[f.id].c, 1)} L/100 km`, sub: `${fDate(f.date)} · ${fKm(fs.cons[f.id].d)} recorridos` }));
    const pr = fs.list.filter(f => f.price).slice(-30).map(f => ({ x: fDate(f.date), y: f.price, tip: `${fN(f.price, 3)} €/L`, sub: `${fDate(f.date)} · ${f.station || ''}` }));
    const st = {}; fs.list.forEach(f => { const k = (f.station || 'Sin nombre').trim(); st[k] = st[k] || { n: 0, l: 0, e: 0 }; st[k].n++; st[k].l += f.liters || 0; st[k].e += f.total || 0; });
    const stRows = Object.entries(st).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([l, v]) => ({ l, v: v.n, s: `${fN(v.e / v.l, 3)} €/L` }));
    body = `${perBar()}${figs([['Consumo medio', fs.avg ? fN(fs.avg, 1) : '—', 'L/100 km', 'consumo'], ['Último depósito', fs.last ? fN(fs.last, 1) : '—', 'L/100 km'], ['Mejor / peor', fs.best ? `${fN(fs.best, 1)} / ${fN(fs.worst, 1)}` : '—', 'L/100 km'], ['Precio medio', fs.avgPrice ? fN(fs.avgPrice, 3) : '—', '€/L']])}
    ${cd.length >= 2 ? `<div class="panel" style="margin-top:12px"><h3>Consumo por depósito (L/100 km)</h3>${chart('line', cd, { ref: fs.avg, refLabel: `media ${fN(fs.avg, 1)}`, td: 1, label: 'Consumo por depósito' })}</div>` : emptyBox('Con dos depósitos llenos en este periodo te enseño la gráfica del consumo.')}
    ${pr.length >= 2 ? `<div class="panel" style="margin-top:12px"><h3>Precio del litro (€/L)</h3>${chart('line', pr, { td: 3, ml: 54, ref: fs.avgPrice, refLabel: `media ${fN(fs.avgPrice, 3)}`, label: 'Precio por litro' })}</div>` : ''}
    ${stRows.length ? `${secH('Gasolineras')}<div class="panel"><h3>Veces que has repostado y precio medio</h3>${hbars(stRows, v => plural(v, 'vez', 'veces'))}</div>` : ''}
    <p class="hint">El consumo se calcula de depósito lleno a depósito lleno. En el historial, verde es mejor que tu media y rojo, peor.</p>`;
  }
  return `${head('Repostajes', '', `<button class="btn" data-act="newFuel">${I('plus')}Nuevo</button>`)}<div class="sec">${segBar('repostajes', [['lista', 'Historial'], ['consumo', 'Consumo y precios']])}${body}</div>`;
};

/* ---------- Taller ---------- */
V.taller = () => {
  const c = car(); if (!c) return noCar();
  const [from, to] = perRange(c), every = byCar(S.maint, c.id).sort((a, b) => a.date < b.date ? 1 : -1), all = every.filter(m => inPer(m, from, to)), y = today().slice(0, 4);
  let body = '';
  if (R.sub.taller === 'lista') {
    const q = R.q.trim().toLowerCase(), list = q ? all.filter(m => [m.title, m.shop, m.notes, (m.types || []).map(x => typeOf(x)?.name).join(' ')].join(' ').toLowerCase().includes(q)) : all;
    body = `${perBar()}<label class="f" for="tq"><span>Buscar</span><input id="tq" data-live="q" type="search" placeholder="Aceite, frenos, nombre del taller…" value="${esc(R.q)}"></label>
    <div class="list" style="margin-top:12px">${list.length ? list.map(maintRow).join('') : emptyBox(q ? 'No hay nada con ese texto.' : every.length ? 'Nada en este periodo.' : 'Apunta tu primer paso por el taller y guarda la foto de la factura.', q ? '' : every.length ? `<button class="btn ghost" data-act="per" data-p="all">Ver todo</button>` : `<button class="btn" data-act="newMaint">${I('plus')}Nuevo mantenimiento</button>`)}</div>`;
  } else {
    const cat = {}; all.forEach(m => { const t = typeOf((m.types || [])[0]); const k = t ? t.name : (m.title || 'Otros'); cat[k] = (cat[k] || 0) + mCost(m); });
    const shop = {}; all.forEach(m => { if (m.shop) { shop[m.shop] = shop[m.shop] || { n: 0, e: 0 }; shop[m.shop].n++; shop[m.shop].e += mCost(m); } });
    const tot = all.reduce((s, m) => s + mCost(m), 0), yc = all.filter(m => m.date.startsWith(y)).reduce((s, m) => s + mCost(m), 0);
    const ms = monthSeries(c, addMonths(today().slice(0, 8) + '01', -11), today()).map(x => ({ ...x, fuel: 0 }));
    body = `${perBar()}${figs([['Gastado', fEur(tot, 0), PER_TXT[R.per]], ['Visitas', fN(all.length), PER_TXT[R.per]], ['Coste medio', all.length ? fEur(tot / all.length, 0) : '—', 'por visita'], ['Última visita', all[0] ? fDate(all[0].date) : '—', all[0] ? esc(all[0].shop || '') : '']])}
    <div class="panel" style="margin-top:12px"><h3>Taller en los últimos 12 meses (€)</h3>${chart('bars', ms, { keys: [['maint', 'Taller', 'b2']], label: 'Gasto de taller por mes' })}</div>
    ${Object.keys(cat).length ? `${secH('En qué se va')}<div class="panel">${hbars(Object.entries(cat).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, v]) => ({ l, v })), v => fEur(v, 0))}</div>` : ''}
    ${Object.keys(shop).length ? `${secH('Talleres')}<div class="panel">${hbars(Object.entries(shop).sort((a, b) => b[1].e - a[1].e).map(([l, v]) => ({ l, v: v.e, s: plural(v.n, 'visita', 'visitas') })), v => fEur(v, 0))}</div>` : ''}`;
  }
  return `${head('Taller', '', `<button class="btn" data-act="newMaint">${I('plus')}Nuevo</button>`)}<div class="sec">${segBar('taller', [['lista', 'Historial'], ['gastos', 'Gastos']])}${body}</div>`;
};

/* ---------- Kilómetros y viajes ---------- */
V.km = () => {
  const c = car(); if (!c) return noCar();
  const ki = kmInfo(c), sub = R.sub.km, last = ki.last;
  const seg = segBar('km', [['historial', 'Historial'], ['habituales', 'Habituales'], ['diario', 'Diario'], ['lecturas', 'Lecturas'], ['calc', 'Calcular']]);
  let body = '';
  if (sub === 'calc') body = calcView(c);
  else if (sub === 'historial') body = tripHistory(c);
  else if (sub === 'habituales') {
    const ts = byCar(S.trips, c.id), fs = fuelStats(c), cons = fs.avg, price = fs.lastPrice;
    const per = ki.tripRate ? ki.tripRate * 30.44 : 0;
    body = `<p class="hint">${qi('habituales')} Los viajes que repites. Los días que ya han pasado se suman solos; el de hoy, cuando pulses «Hecho hoy».</p>
    ${ts.length ? `<div class="banner" style="background:var(--surf);border-color:var(--line)"><span>Con tus viajes habituales haces unos <b>${fKm(per)} al mes</b>${cons && price ? `, unos <b>${fEur(per * cons / 100 * price, 0)}</b> de combustible` : ''}.</span></div>` : ''}
    <div class="stack" style="margin-top:12px">${ts.map(t => { const mk = tripMonthKm(t); return `<div class="panel"><div class="tk-top"><div><b style="font:700 22px/1.1 var(--fd)">${esc(t.name || `${t.from} → ${t.to}`)}</b><p class="mute">${esc(t.from)} → ${esc(t.to)}</p></div>${t.active === false ? '<span class="pill nodata">Pausado</span>' : ''}</div>
     <p style="margin-top:6px">${fKm(t.km)}${t.round ? ' × 2 (ida y vuelta)' : ' (solo ida)'} · ${esc(freqText(t))}</p>
     <p class="mute">≈ ${fKm(mk)} al mes${cons && price ? ` · ≈ ${fEur(mk * cons / 100 * price, 0)}` : ''}</p>
     <div class="tk-act" style="margin-top:10px">${S.log.some(l => l.tplId === t.id && l.date === today()) ? `<button class="btn sm soft" data-act="undoTripToday" data-id="${t.id}">${I('check')}Hecho hoy · deshacer</button>` : `<button class="btn sm" data-act="logFromTrip" data-id="${t.id}">${I('check')}Hecho hoy</button>`}<a class="btn sm ghost" href="${esc(mapsLink(t.from, t.to))}" target="_blank" rel="noopener">${I('map')}Ruta</a><button class="btn sm ghost" data-act="trip" data-id="${t.id}">${I('edit')}Editar</button></div></div>`; }).join('') || emptyBox('Añade los viajes que haces normalmente: al trabajo, a clase, a ver a la familia…')}</div>
    <button class="btn block" style="margin-top:12px" data-act="newTrip">${I('plus')}Añadir viaje habitual</button>`;
  } else if (sub === 'diario') {
    const L = byCar(S.log, c.id).sort((a, b) => a.date < b.date ? 1 : -1), m0 = today().slice(0, 8) + '01', mm = L.filter(l => l.date >= m0);
    let html = '', lm = '';
    L.forEach(l => { const k = l.date.slice(0, 7); if (k !== lm) { const d = parseD(l.date); html += `<p class="mhead">${MESL[d.getMonth()]} ${d.getFullYear()}</p>`; lm = k; } html += `<button class="row" data-act="log" data-id="${l.id}">${dateBox(l.date)}<span class="row-mid"><b>${esc(l.from || '—')} → ${esc(l.to || '—')}</b><small>${[l.purpose, l.round ? 'ida y vuelta' : 'solo ida', l.tplId ? 'habitual' : ''].filter(Boolean).map(esc).join(' · ')}</small></span><span class="row-end"><b>${fKm(logKm(l))}</b></span></button>`; });
    body = `<p class="hint">${qi('diario')} Apunta los viajes que haces. Los sueltos (los que no son habituales) también suman a los km estimados.</p>
    ${figs([['Viajes este mes', fN(mm.length)], ['Km este mes', fKm(mm.reduce((s, l) => s + logKm(l), 0))], ['Total apuntados', fN(L.length)]])}
    <button class="btn block" style="margin-top:12px" data-act="newLog">${I('plus')}Apuntar viaje</button>
    <div class="list" style="margin-top:8px">${html || emptyBox('Aún no has apuntado viajes.')}</div>`;
  } else {
    const r = readings(c).slice().reverse();
    const ch = readings(c).filter(x => x.date >= addDays(today(), -400)).map(x => ({ x: fDate(x.date), y: x.km, tip: fKm(x.km), sub: `${fDate(x.date)} · ${SRC[x.src][0]}` }));
    body = `<p class="hint">${qi('lecturas')} Todos los km reales que has apuntado: a mano, al repostar, en el taller y en el diario.</p>
    ${ch.length >= 2 ? `<div class="panel" style="margin-top:12px"><h3>Cuentakilómetros (km)</h3>${chart('line', ch, { ml: 66, label: 'Evolución de los kilómetros' })}</div>` : ''}
    <button class="btn block" style="margin-top:12px" data-act="newOdo">${I('plus')}Añadir lectura</button>
    <div class="list" style="margin-top:8px">${r.map((x, i) => { const p = r[i + 1], dk = p ? x.km - p.km : null, dd = p ? diffDays(p.date, x.date) : null; const bad = r.slice(i + 1).some(y => y.km > x.km + 1000); return `<button class="row" data-act="${x.src === 'init' ? 'editCar' : x.src}" data-id="${x.src === 'init' ? c.id : x.id}">${dateBox(x.date)}<span class="row-mid"><b>${fKm(x.km)}</b><small>${SRC[x.src][0]}${x.fix ? ' · corrección' : ''}${dk != null && dk >= 0 ? ` · +${fKm(dk)}${dd > 0 ? ` en ${plural(dd, 'día', 'días')} (${fN(dk / dd)} km/día)` : ''}` : ''}</small>${bad ? `<small style="color:var(--bad);font-weight:700">⚠ Más bajo que un dato anterior: ¿lo escribiste mal? Tócalo para corregirlo o borrarlo</small>` : ''}</span><span class="icobox n">${I(SRC[x.src][1])}</span></button>`; }).join('')}</div>`;
  }
  return `${head('Kilómetros')}
  <div class="sec"><div class="grid2">
   <div class="panel"><h3>Reales ${qi('reales')}</h3><div class="big-find" style="font-size:clamp(30px,8vw,42px)">${last ? fN(last.km) : '—'}</div><p class="mute">${last ? `${fDate(last.date)} · ${SRC[last.src][0].toLowerCase()}` : 'Sin datos'}</p></div>
   <div class="panel" style="background:var(--gulf);color:var(--gulf-ink);border-color:transparent"><h3 style="color:inherit">Aproximados hoy ${qi('aprox')}</h3><div class="big-find" style="font-size:clamp(30px,8vw,42px)">${ki.est != null ? fN(ki.est) : '—'}</div><p style="opacity:.85">${ki.add >= 1 ? `+${fKm(ki.add)} ${ki.src === 'viajes' ? 'por viajes' : 'por tu ritmo'}` : 'Igual que el último dato'}</p></div>
  </div>
  ${secH('Recorridos', `<button class="lnk" data-act="resetCount">${I('clock')} Reiniciar contador</button>`)}${c.countFrom ? `<p class="hint">Contando desde el ${fDate(c.countFrom)}. <button class="lnk" data-act="undoReset">Quitar reinicio</button></p>` : ''}${perBar()}${(() => { const [f, t] = perRange(c), pk = periodKm(c, f, t), d = pk.days, lg = byCar(S.log, c.id).filter(l => inPer(l, f, t)); return figs([['Km recorridos', fKm(pk.aprox), PER_TXT[R.per], 'aprox'], ['Media al día', fKm(pk.aprox / d), `≈ ${fKm(pk.aprox / d * 30.44)} al mes`, 'ritmo'], ['Por tus viajes', fKm(pk.trips), `reales: ${fKm(pk.real)}`, 'habituales'], ['Viajes del diario', fN(lg.length), fKm(lg.reduce((s, l) => s + logKm(l), 0)), 'diario']]); })()}
  ${kmBreakdown(c, ki)}
  <button class="btn block" style="margin-top:12px" data-act="newOdo">${I('gauge')}Poner los km reales</button>
  ${seg}${body}</div>`;
};
// Cómo salen los km aproximados: cada viaje desde el último dato real
function kmBreakdown(c, ki) {
  const last = ki.last; if (!last || ki.src === 'exacto') return '';
  const T = today(), rows = [];
  if (ki.src === 'viajes') {
    byCar(S.trips, c.id).filter(t => t.active !== false).forEach(t => { let k = 0; for (let d = addDays(last.date, 1); d <= T; d = addDays(d, 1)) k += tripOnDay(t, d); if (k >= 1) rows.push([t.name || `${t.from} → ${t.to}`, k]); });
    byCar(S.log, c.id).filter(l => !l.tplId && l.endKm == null && l.date > last.date && l.date <= T).forEach(l => rows.push([`Viaje a ${l.to || '—'} (${fDate(l.date)})`, logKm(l)]));
  } else rows.push([`Tu ritmo habitual (${fN(ki.realRate)} km/día × ${plural(ki.days, 'día', 'días')})`, ki.add]);
  return `<details class="panel" style="margin-top:10px"><summary>Cómo calculo los aproximados</summary><p class="hint">Desde tu último dato real (${fKm(last.km)} el ${fDate(last.date)}) sumo:</p><div class="hb">${rows.map(([l, v]) => `<div class="hb-r"><span class="hb-l">${esc(l)}</span><span class="hb-v">+${fKm(v)}</span></div>`).join('') || '<p class="hint">Nada todavía.</p>'}</div><p class="hint">Cuando pongas los km reales, el cálculo vuelve a empezar desde ahí.</p></details>`;
}
const freqText = t => t.freq === 'days' ? (t.days || []).slice().sort().map(d => DIA[d]).join(' ') || 'Ningún día' : t.freq === 'weekly' ? `${plural(t.times || 1, 'vez', 'veces')} por semana (cuento: ${weeklyDays(t.times).slice().sort().map(d => DIA[d]).join(' ')})` : t.freq === 'monthly' ? `${plural(t.times || 1, 'vez', 'veces')} al mes (cuento los días ${monthlyDays(t.times).join(', ')})` : FREQ[t.freq] || '';

/* ---------- Avisos y calendario ---------- */
V.avisos = () => {
  const c = car(); if (!c) return noCar();
  const sub = R.sub.avisos, ti = tasksInfo(c);
  const n = l => ti.filter(x => x.level === l).length;
  const seg = segBar('avisos', [['proximos', 'Próximos'], ['cal', 'Calendario'], ['plan', 'Mis avisos']]);
  let body = '';
  if (sub === 'proximos') {
    body = `<div class="tally">${n('over') ? pill('over').replace('Vencido', `${n('over')} vencido${n('over') > 1 ? 's' : ''}`) : ''}${n('soon') ? pill('soon').replace('Pronto', `${n('soon')} pronto`) : ''}${pill('ok').replace('Al día', `${n('ok')} al día`)}${n('nodata') ? pill('nodata').replace('Sin datos', `${n('nodata')} sin datos`) : ''}</div>
    <div class="stack" style="margin-top:12px">${ti.map(taskRow).join('') || emptyBox('Todavía no hay avisos. Créalos a tu medida o parte de las plantillas.', `<button class="btn" data-act="newTask">${I('plus')}Nuevo aviso</button> <button class="btn ghost" data-act="tplBulk">Elegir de la lista</button>`)}</div>`;
  } else if (sub === 'cal') body = calView(c);
  else {
    const ts = byCar(S.tasks, c.id);
    body = `<p class="hint">Tus avisos para este coche. Cada uno puede saltar por km, por tiempo o en una fecha, con todas las alertas previas que quieras.</p>
    <div class="list" style="margin-top:10px">${ts.map(t => `<button class="row" data-act="editTask" data-id="${t.id}"><span class="icobox ${t.enabled ? '' : 'n'}">${I(t.ic)}</span><span class="row-mid"><b>${esc(t.name)}</b><small>${esc(t.key === 'itv' && t.auto !== false ? 'Automática según la antigüedad' : intervalText(t))}${t.enabled ? '' : ' · desactivado'}</small><small>${esc(alertTxt(t))}</small></span>${I('right')}</button>`).join('') || emptyBox('Sin avisos todavía.')}</div>
    <div class="stack" style="margin-top:12px"><button class="btn block" data-act="newTask">${I('plus')}Nuevo aviso</button><button class="btn ghost block" data-act="tplBulk">${I('check')}Añadir varios de la lista recomendada</button>${ts.length ? `<button class="btn soft block" data-act="ics">${I('cal')}Pasar los avisos a mi calendario</button>` : ''}</div>`;
  }
  return `${head(`Avisos ${qi('avisos')}`, '', `<button class="btn" data-act="newTask">${I('plus')}Nuevo</button>`)}<div class="sec">${seg}${body}</div>`;
};
function calEvents(c, from, to) {
  const ev = {}, add = (d, e) => { if (d >= from && d <= to) (ev[d] = ev[d] || []).push(e); };
  byCar(S.fuel, c.id).forEach(f => add(f.date, { t: 'fuel', l: `Repostaje · ${f.liters ? fN(f.liters, 1) + " L · " : ""}${fEur(f.total)}`, act: 'fuel', id: f.id }));
  byCar(S.maint, c.id).forEach(m => add(m.date, { t: 'maint', l: m.title || 'Mantenimiento', act: 'maint', id: m.id }));
  byCar(S.log, c.id).forEach(l => add(l.date, { t: 'trip', l: `Viaje a ${l.to || '—'} · ${fKm(logKm(l))}`, act: 'log', id: l.id }));
  tasksInfo(c).forEach(o => {
    if (o.dueDate) add(o.dueDate, { t: o.level, l: `${o.t.name}: ${o.t.fixed ? 'fecha límite' : 'toca por tiempo'}`, act: 'editTask', id: o.t.id });
    if (o.estDate && o.estDate !== o.dueDate) add(o.estDate, { t: 'est', l: `${o.t.name}: toca por km (estimado)`, act: 'editTask', id: o.t.id });
  });
  return ev;
}
function calView(c) {
  const base = R.cal || today().slice(0, 7), [y, m] = base.split('-').map(Number), first = new Date(y, m - 1, 1), sw = (first.getDay() + 6) % 7, nd = new Date(y, m, 0).getDate();
  const from = `${base}-01`, to = `${base}-${pad(nd)}`, ev = calEvents(c, from, to), T = today();
  let sel = R.calSel && R.calSel.startsWith(base) ? R.calSel : (T.startsWith(base) ? T : (Object.keys(ev).sort()[0] || from));
  let g = DIA.map(d => `<div class="wd">${d}</div>`).join('') + '<div class="day void"></div>'.repeat(sw);
  for (let d = 1; d <= nd; d++) { const ds = `${base}-${pad(d)}`, e = ev[ds] || []; g += `<button class="day${ds === T ? ' today' : ''}${ds === sel ? ' sel' : ''}" data-act="calDay" data-d="${ds}" aria-label="${d} de ${MESL[m - 1]}${e.length ? ', ' + plural(e.length, 'evento', 'eventos') : ''}">${d}<span class="dots">${e.slice(0, 4).map(x => `<i class="dot ${x.t}"></i>`).join('')}</span></button>`; }
  const se = ev[sel] || [], sd = parseD(sel);
  // próximos 60 días
  const up = calEvents(c, T, addDays(T, 60)), upl = Object.keys(up).sort().flatMap(d => up[d].filter(e => !['fuel', 'maint', 'trip'].includes(e.t)).map(e => ({ d, ...e }))).slice(0, 6);
  return `<div class="cal-h"><button class="iconbtn" data-act="calMove" data-n="-1" aria-label="Mes anterior">${I('left')}</button><b>${MESL[m - 1]} ${y}</b><button class="iconbtn" data-act="calMove" data-n="1" aria-label="Mes siguiente">${I('right')}</button></div>
  <div class="cal">${g}</div>
  <div class="legend"><span><i class="dot over"></i>Vencido</span><span><i class="dot soon"></i>Pronto</span><span><i class="dot ok"></i>Toca</span><span><i class="dot est"></i>Toca por km</span><span><i class="dot maint"></i>Taller</span><span><i class="dot fuel"></i>Repostaje</span><span><i class="dot trip"></i>Viaje</span></div>
  ${secH(`${DIAL[(sd.getDay() + 6) % 7]} ${sd.getDate()} de ${MESL[sd.getMonth()]}`)}
  <div class="list">${se.length ? se.map(e => `<button class="row" data-act="${e.act}" data-id="${e.id}"><i class="dot ${e.t}" style="flex:none;width:12px;height:12px"></i><span class="row-mid"><b>${esc(e.l)}</b></span>${I('right')}</button>`).join('') : emptyBox('Nada este día.')}</div>
  ${secH('En los próximos 60 días')}
  <div class="list">${upl.length ? upl.map(e => `<button class="row" data-act="${e.act}" data-id="${e.id}">${dateBox(e.d)}<span class="row-mid"><b>${esc(e.l)}</b><small>${relDays(diffDays(T, e.d))}</small></span><i class="dot ${e.t}" style="flex:none;width:12px;height:12px"></i></button>`).join('') : emptyBox('Nada a la vista. ¡Bien!')}</div>`;
}

/* ---------- Ficha del coche ---------- */
V.ficha = () => {
  const c = car(); if (!c) return noCar();
  const ph = c.photos || [], sub = R.sub.ficha;
  let body = '';
  if (sub === 'datos') {
    const fs = fuelStats(c), cc = costs(c), cpk = costPerKm(c), ki = kmInfo(c);
    const itvT = byCar(S.tasks, c.id).find(t => t.key === 'itv'), itvI = itvT ? taskInfo(itvT, ki) : null;
    const sp = (l, v, w) => v || v === 0 ? `<div${w ? ' class="w"' : ''}><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>` : '';
    const grp = (t, items) => { const h = items.join(''); return h ? `${secH(t)}<dl class="specs">${h}</dl>` : ''; };
    body = `<div class="hero-pic" style="background:var(--gulf);border-radius:20px;padding:${c.cover ? '0' : '10px 16px 0'};margin-top:14px;overflow:hidden">${c.cover ? `<img class="photo" data-photo="${esc(c.cover)}" alt="" style="margin:0;border:0;border-radius:0">` : carSVG(c)}</div>
    ${figs([['Kilómetros', ki.est != null ? fN(ki.est) : '—', ki.src === 'exacto' ? 'reales' : `aprox. · reales ${ki.last ? fN(ki.last.km) : '—'}`], ['Gastado en total', fEur(cc.total, 0), `${fEur(cc.fuel, 0)} combustible`], ['Coste por km', cpk ? fN(cpk, 3) + ' €' : '—'], ['Consumo medio', fs.avg ? fN(fs.avg, 1) : '—', 'L/100 km']])}
    ${secH('ITV')}${itvT ? `<div class="panel"><div class="tk-top"><div><b style="font:700 26px/1.1 var(--fd)">${itvI.dueDate ? fDate(itvI.dueDate, true) : 'Sin fecha'}</b><p class="mute">${itvI.dueDate ? 'Próxima ITV · ' + relDays(itvI.daysLeft) : ''}</p></div>${pill(itvI.level)}</div><p style="margin-top:8px">${esc(itvRule(c))}</p><p class="hint">${itvT.lastDate ? `Última pasada: ${fDate(itvT.lastDate, true)}.` : 'Si sabes cuándo la pasaste la última vez, apúntalo para afinar la fecha.'}</p><div class="tk-act" style="margin-top:10px"><button class="btn sm" data-act="taskDone" data-id="${itvT.id}">${I('check')}La he pasado</button><button class="btn sm ghost" data-act="editTask" data-id="${itvT.id}">${I('edit')}Ajustar</button></div></div>` : `<div class="panel"><p>${esc(itvRule(c))}</p><button class="btn sm" style="margin-top:10px" data-act="tplPickNew" data-k="itv">${I('bell')}Crear el aviso de la ITV</button></div>`}
    ${grp('Identificación', [sp('Marca', c.brand), sp('Modelo', c.model), sp('Versión', c.version), sp('Año', c.year), sp('Matriculación', c.regDate ? fDate(c.regDate, true) : ''), sp('Matrícula', c.plate), sp('Etiqueta DGT', c.dgt), sp('Normativa', c.euro), sp('Bastidor', c.vin, 1)])}
    ${grp('Motor', [sp('Motor', c.engine), sp('Código de motor', c.engineCode), sp('Combustible', c.fuel), sp('Cilindrada', c.cc ? fN(c.cc) + ' cc' : ''), sp('Potencia', c.cv ? c.cv + ' CV' : ''), sp('Par', c.torque ? c.torque + ' Nm' : ''), sp('Cambio', c.gearbox), sp('Tracción', c.drive), sp('Depósito', c.tank ? c.tank + ' L' : '')])}
    ${grp('Detalles', [sp('Color', c.color), sp('Carrocería', c.body === 'hatch' ? 'Compacto o familiar' : 'Berlina'), sp('Puertas', c.doors), sp('Plazas', c.seats), sp('Peso', c.weight ? fN(c.weight) + ' kg' : ''), sp('Neumáticos', c.tires), sp('Presiones', c.pressure), sp('Aceite', c.oil, 1)])}
    ${grp('Compra y seguro', [sp('Fecha de compra', c.buyDate ? fDate(c.buyDate, true) : ''), sp('Km al comprarlo', c.buyKm != null ? fKm(c.buyKm) : ''), sp('Precio', c.buyPrice != null ? fEur(c.buyPrice, 0) : ''), sp('Aseguradora', c.insurer)])}
    ${grp('Otros datos', (c.extra || []).map(x => sp(x.k, x.v)))}
    ${c.notes ? `${secH('Notas')}<div class="panel"><p style="white-space:pre-wrap">${esc(c.notes)}</p></div>` : ''}
    <div class="frm-act" style="justify-content:space-between"><button class="btn ghost danger" data-act="delCar" data-id="${c.id}">${I('trash')}Eliminar coche</button><button class="btn" data-act="editCar" data-id="${c.id}">${I('edit')}Editar ficha</button></div>`;
  } else if (sub === 'fotos') {
    body = `${ph.length ? `<div class="gal" id="gal">${ph.map((p, i) => `<figure><img data-photo="${esc(p)}" alt="Foto ${i + 1}" data-act="lb" data-id="${esc(p)}"><figcaption>${c.cover === p ? '<span class="btn sm">Portada</span>' : `<button class="btn sm" data-act="cover" data-id="${esc(p)}">Usar de portada</button>`}<button class="btn sm" data-act="delCarPhoto" data-id="${esc(p)}" aria-label="Borrar foto">${I('trash')}</button></figcaption></figure>`).join('')}</div>
    <div class="gal-nav"><button class="iconbtn sm" data-act="galMove" data-n="-1" aria-label="Anterior">${I('left')}</button><span>${plural(ph.length, 'foto', 'fotos')}</span><button class="iconbtn sm" data-act="galMove" data-n="1" aria-label="Siguiente">${I('right')}</button></div>
    <div class="photos">${ph.map(p => `<img data-photo="${esc(p)}" alt="" data-act="lb" data-id="${esc(p)}">`).join('')}</div>` : `<div class="hero-pic" style="background:var(--gulf);border-radius:20px;padding:10px 16px 0;margin-top:14px">${carSVG(c)}</div><p class="hint">Sube fotos de tu coche. La que elijas de portada sale en el garaje y en el inicio.</p>`}
    <label class="btn block" style="margin-top:12px">${I('cam')}Añadir fotos<input type="file" accept="image/*" multiple data-ph="car" hidden></label>`;
  } else {
    body = `<p class="hint">Guarda fotos del permiso de circulación, la ficha técnica, el seguro, los informes de ITV, la garantía…</p>
    ${(c.docs || []).length ? `<div class="docs" style="margin-top:12px">${c.docs.map(d => `<button class="doc" data-act="doc" data-id="${d.id}"><img data-photo="${esc(d.photo)}" alt=""><span>${esc(d.name)}</span></button>`).join('')}</div>` : emptyBox('Aún no hay documentos.')}
    <label class="btn block" style="margin-top:12px">${I('doc')}Añadir documento<input type="file" accept="image/*" multiple data-ph="doc" hidden></label>`;
  }
  return `${head(esc(carName(c)), specLine(c), `<button class="btn ghost sm" data-act="editCar" data-id="${c.id}">${I('edit')}Editar</button>`)}<div class="sec"><div class="tags">${plateHTML(c)}${statusTag(c)}</div>${segBar('ficha', [['datos', 'Datos'], ['fotos', `Fotos${ph.length ? ' · ' + ph.length : ''}`], ['docs', `Documentos${(c.docs || []).length ? ' · ' + c.docs.length : ''}`]])}${body}</div>`;
};

/* ---------- Garaje (pantalla de inicio de la app) ---------- */
V.garaje = () => {
  if (!S.cars.length) return noCar();
  const ach = achievements(), done = ach.filter(a => a.done).length;
  return `${head('Mi garaje', 'Elige un coche')}${demoBanner()}
  <div class="sec"><div class="cars-g">${S.cars.map(c => { const ki = kmInfo(c), ti = tasksInfo(c), h = health(ti), ov = ti.filter(x => x.level === 'over').length, so = ti.filter(x => x.level === 'soon').length; return `<button class="carcard" data-act="openCar" data-id="${c.id}"><div class="pic">${c.cover ? `<img data-photo="${esc(c.cover)}" alt="">` : carSVG(c)}</div><div class="info"><h3>${esc(carName(c))}</h3><p class="mute">${specLine(c)}</p><div class="meta"><span>${plateHTML(c)} ${statusTag(c)}</span><span style="text-align:right">${ki.last ? `<b>${fKm(ki.est)}</b><small class="mute" style="display:block;font-size:13px">${ki.add >= 1 ? `aprox. · reales ${fKm(ki.last.km)}` : 'reales'}</small>` : '<b>Sin km</b>'}</span></div>${ov || so ? `<div class="pend">${ov ? pill('over').replace('Vencido', plural(ov, 'vencido', 'vencidos')) : ''}${so ? pill('soon').replace('Pronto', `${so} pronto`) : ''}</div>` : h != null ? `<div class="pend">${pill('ok')}</div>` : ''}</div></button>`; }).join('')}
  <button class="addcard" data-act="newCar">${I('plus')}Añadir coche</button></div>
  ${secH('General')}<div class="gtiles"><button data-go="informes">${I('report')}Informes</button><button data-go="logros">${I('trophy')}Logros ${done}/${ach.length}</button><button data-go="ajustes">${I('gear')}Ajustes</button></div></div>`;
};

/* ---------- Estadísticas ---------- */
V.stats = () => {
  const c = car(); if (!c) return noCar();
  const T = today(), rg = R.per, [from] = perRange(c), rl = PER_TXT[rg];
  const cc = costs(c, from, T), fs = fuelStats(c, from, T), km = kmRange(c, from, T), ms = monthSeries(c, from > addMonths(T.slice(0, 8) + '01', -35) ? (rg === '7d' || rg === '30d' ? addMonths(T.slice(0, 8) + '01', -5) : from) : addMonths(T.slice(0, 8) + '01', -35), T);
  const nMonths = Math.max(1, ms.length);
  const st = {}; fs.list.forEach(f => { const k = (f.station || 'Sin nombre').trim(); st[k] = st[k] || { n: 0, l: 0, e: 0 }; st[k].n++; st[k].l += f.liters || 0; st[k].e += f.total || 0; });
  const stRows = Object.entries(st).sort((a, b) => b[1].n - a[1].n).slice(0, 6).map(([l, v]) => ({ l, v: v.n, s: `${fN(v.e / v.l, 3)} €/L` }));
  const cat = {}; byCar(S.maint, c.id).filter(m => m.date >= from).forEach(m => { const t = typeOf((m.types || [])[0]); const k = t ? t.name : (m.title || 'Otros'); cat[k] = (cat[k] || 0) + mCost(m); });
  const catRows = Object.entries(cat).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l, v]) => ({ l, v }));
  const pr = fs.list.filter(f => f.price).map(f => ({ x: fDate(f.date), y: f.price, tip: `${fN(f.price, 3)} €/L`, sub: `${fDate(f.date)} · ${f.station || ''}` }));
  return `${head('Estadísticas')}
  <div class="sec">${perBar()}
  <div class="big-find">${fEur(cc.total, 0)}</div><p class="sub">gastados ${rl}: combustible ${fEur(cc.fuel, 0)} y taller ${fEur(cc.maint, 0)}</p>
  <div class="panel" style="margin-top:14px"><h3>Gasto por mes (€)</h3><div class="key"><span><i style="background:var(--or)"></i>Combustible</span><span><i style="background:var(--blue)"></i>Taller</span></div>${chart('bars', ms, { keys: [['fuel', 'Combustible', 'b1'], ['maint', 'Taller', 'b2']], label: 'Gasto por mes' })}</div>
  ${figs([['Gasto medio', fEur(cc.total / nMonths, 0), 'al mes'], ['Km recorridos', fN(km), rl], ['Coste por km', km > 300 ? fN(cc.total / km, 3) + ' €' : '—'], ['Litros', fN(fs.liters, 0), `${fs.list.length} repostajes`], ['Consumo medio', fs.avg ? fN(fs.avg, 1) : '—', 'L/100 km'], ['Mejor / peor', fs.best ? `${fN(fs.best, 1)} / ${fN(fs.worst, 1)}` : '—', 'L/100 km']])}
  ${pr.length >= 2 ? `<div class="panel" style="margin-top:12px"><h3>Precio del litro (€/L)</h3>${chart('line', pr, { td: 3, ml: 54, ref: fs.avgPrice, refLabel: `media ${fN(fs.avgPrice, 3)}`, label: 'Precio por litro' })}</div>` : ''}
  ${stRows.length ? `${secH('Gasolineras')}<div class="panel"><h3>Veces que has repostado y precio medio</h3>${hbars(stRows, v => plural(v, 'vez', 'veces'))}</div>` : ''}
  ${catRows.length ? `${secH('En qué se va el taller')}<div class="panel">${hbars(catRows, v => fEur(v, 0))}</div>` : ''}
  ${S.cars.length > 1 ? `${secH('Comparativa de coches')}<div class="panel tblw"><table><thead><tr><th>Coche</th><th class="n">Km/mes</th><th class="n">L/100</th><th class="n">€/km</th><th class="n">Gasto año</th></tr></thead><tbody>${S.cars.map(x => { const k = kmInfo(x), f = fuelStats(x), p = costPerKm(x), y = costs(x, T.slice(0, 4) + '-01-01'); return `<tr><td>${esc(carName(x))}</td><td class="n">${k.realRate ? fN(k.realRate * 30.44) : '—'}</td><td class="n">${f.avg ? fN(f.avg, 1) : '—'}</td><td class="n">${p ? fN(p, 3) : '—'}</td><td class="n">${fEur(y.total, 0)}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
  </div>`;
};

/* ---------- Logros ---------- */
V.logros = () => { const a = achievements(), d = a.filter(x => x.done).length; return `${head('Logros', `${d} de ${a.length} conseguidos`)}<div class="sec"><div class="meter" style="height:12px"><i style="width:${d / a.length * 100}%;background:var(--or)"></i></div><div class="medals">${a.map((x, i) => `<div class="medal ${x.done ? '' : 'lock'}">${medalSVG(x, i)}<b>${esc(x.n)}</b><p>${esc(x.d)}</p>${x.done ? '' : `<div class="meter"><i style="width:${Math.round(x.p * 100)}%"></i></div><p>${fN(Math.min(x.v, x.g))} de ${fN(x.g)}</p>`}</div>`).join('')}</div></div>`; };

/* ---------- Ajustes ---------- */
V.ajustes = () => {
  const sy = S.sync || {}, dr = typeof Drive !== 'undefined' ? Drive : null;
  let cloud;
  if (!dr || !dr.usable()) cloud = `<p>La sincronización con <b>Google Drive</b> funciona en la app instalada en tu móvil y en el ordenador. En esta vista previa dentro de Claude no está disponible.</p>`;
  else if (!(sy.clientId || GCFG.clientId)) cloud = `<p>Para conectar Drive hace falta un <b>ID de cliente de Google</b> (se crea una sola vez, gratis).</p>${fld('sy-cid', 'ID de cliente de Google', inp('sy-cid', '', 'text', 'placeholder="1234-abc.apps.googleusercontent.com"'))}<button class="btn block" style="margin-top:10px" data-act="setCid">Guardar</button><details style="margin-top:12px"><summary>Cómo conseguirlo</summary>${SETUP_HTML}</details>`;
  else cloud = sy.on ? `<p>${I('check')} Conectado${sy.email ? ` como <b>${esc(sy.email)}</b>` : ''}. Última sincronización: <b>${sy.last ? fDate(new Date(sy.last).toISOString().slice(0, 10)) + ' ' + new Date(sy.last).toTimeString().slice(0, 5) : 'nunca'}</b>.</p><p class="hint">Tus datos están en la carpeta «Mi garaje» de tu Drive, con las fotos en «Mi garaje/Fotos». Abre la app en el ordenador, conecta la misma cuenta y lo verás todo igual.</p><div class="stack" style="margin-top:10px"><button class="btn block" data-act="sync">${I('cloud')}Sincronizar ahora</button><button class="btn ghost block" data-act="unsync">Desconectar</button></div>`
    : `${S.demo ? '<p class="banner">Quita los datos de ejemplo antes de conectar, para no subirlos a tu Drive.</p>' : ''}<p>Guarda una copia de todo en tu Google Drive y mantenla al día entre el móvil y el ordenador.</p><button class="btn block" style="margin-top:10px" data-act="sync" ${S.demo ? 'disabled' : ''}>${I('cloud')}Conectar con Google Drive</button><button class="lnk" data-act="clearCid">Cambiar el ID de cliente</button>`;
  const notif = !('Notification' in window) || IN_CLAUDE ? `<p>Las notificaciones funcionan en la app instalada. Mientras tanto puedes pasar tus avisos al calendario del móvil desde Avisos.</p>` : Notification.permission === 'granted' ? `<p>${I('check')} Activadas. Te avisaré cuando un aviso entre en sus alertas.</p><button class="btn ghost block" style="margin-top:10px" data-act="testNotif">Probar una notificación</button>` : `<p>Recibe en el móvil las alertas de tus avisos (por ejemplo, 30 y 15 días antes de la ITV).</p><button class="btn block" style="margin-top:10px" data-act="notifOn">${I('bell')}Activar notificaciones</button>`;
  const types = S.types.slice().sort((a, b) => a.name.localeCompare(b.name, 'es'));
  return `${head('Ajustes')}<div class="sec">
  ${secH('Apariencia')}${lookPanel()}
  ${secH('Nube')}<div class="panel">${cloud}</div>
  ${secH('Notificaciones')}<div class="panel">${notif}</div>
  ${secH('Alertas por defecto')}<div class="panel"><p class="hint" style="margin-top:0">Lo que se pone al crear un aviso nuevo. Luego cada aviso tiene las suyas.</p>${fld('sa-d', 'Días antes (separados por comas)', inp('sa-d', S.settings.alertDays.join(', '), 'text', 'data-setlist="alertDays" inputmode="numeric"'))}${fld('sa-k', 'Km antes (separados por comas)', inp('sa-k', S.settings.alertKm.join(', '), 'text', 'data-setlist="alertKm" inputmode="numeric"'))}</div>
  ${secH(`Tipos de mantenimiento ${qi('tipos')}`, `<button class="lnk" data-act="newType">${I('plus')} Nuevo</button>`)}<div class="panel"><div class="picks">${types.map(t => `<button class="pick" data-act="editType" data-id="${t.id}"><span>${I(t.ic)}${esc(t.name)}</span></button>`).join('')}</div><p class="hint">Toca uno para cambiarle el nombre o el icono, o borrarlo.</p></div>
  ${secH('Importar y copias')}<div class="panel"><p>${Store.db ? 'Todo se guarda en este dispositivo y funciona sin conexión.' : '<b>Este navegador no deja guardar datos.</b> Lo que apuntes se perderá al cerrar.'}</p>
  <div class="stack" style="margin-top:12px"><button class="btn block" data-act="backup">${I('download')}Descargar copia de seguridad</button><label class="btn ghost block">${I('copy')}Restaurar una copia<input type="file" accept=".json,application/json" data-act-file="restore" hidden></label>
  ${S.demo ? `<button class="btn ghost block" data-act="clearDemo">Quitar los datos de ejemplo</button>` : `<button class="btn ghost block" data-act="loadDemo">Ver con datos de ejemplo</button>`}
  <button class="btn ghost danger block" data-act="wipe">${I('trash')}Borrar todo de este dispositivo</button></div></div>
  ${secH('Versión')}<div class="panel"><p>Mi garaje <b>${APP_VERSION}</b>. Se actualiza sola cada vez que la abres con internet; tus datos no se tocan.</p>${IN_CLAUDE ? '' : `<button class="btn ghost block" style="margin-top:10px" data-act="checkUpdate">Buscar actualización ahora</button>`}</div>
  <div style="height:18px"></div></div>`;
};

/* ---------- Historial de viajes tipo calendario ---------- */
// Qué viajes hubo un día: habituales (solos los días pasados), los de hoy marcados y los del diario
function dayTrips(c, d) {
  const T = today(), out = [], logs = byCar(S.log, c.id).filter(l => l.date === d);
  byCar(S.trips, c.id).filter(t => t.active !== false && (!t.start || d >= t.start) && (!t.end || d <= t.end)).forEach(t => {
    const sched = tripOnDay({ ...t, skip: [] }, d) > 0; if (!sched) return;
    if (logs.some(l => l.tplId === t.id)) return; // ya está en el diario
    const km = (t.km || 0) * (t.round ? 2 : 1);
    if ((t.skip || []).includes(d)) out.push({ k: 'skip', t, km: 0, plan: km });
    else if (d < T) out.push({ k: 'auto', t, km });
    else out.push({ k: d === T ? 'pending' : 'future', t, km: 0, plan: km });
  });
  logs.forEach(l => out.push({ k: 'log', l, km: logKm(l) }));
  return out;
}
function tripHistory(c) {
  const T = today(), base = R.kcal || T.slice(0, 7), [y, m] = base.split('-').map(Number), first = new Date(y, m - 1, 1), sw = (first.getDay() + 6) % 7, nd = new Date(y, m, 0).getDate();
  let tot = 0, n = 0, g = DIA.map(d => `<div class="wd">${d}</div>`).join('') + '<div class="day void"></div>'.repeat(sw);
  const sel = R.kday && R.kday.startsWith(base) ? R.kday : (T.startsWith(base) ? T : `${base}-01`);
  for (let i = 1; i <= nd; i++) {
    const ds = `${base}-${pad(i)}`, it = dayTrips(c, ds), km = it.reduce((s, x) => s + x.km, 0), cnt = it.filter(x => x.km > 0).length, pend = it.some(x => x.k === 'pending');
    tot += km; n += cnt;
    g += `<button class="day kday${ds === T ? ' today' : ''}${ds === sel ? ' sel' : ''}${km ? ' has' : ''}" data-act="kcalDay" data-d="${ds}" aria-label="${i} de ${MESL[m - 1]}: ${fKm(km)}">${i}<span class="dk">${km ? fN(km) : pend ? '·' : ''}</span></button>`;
  }
  const it = dayTrips(c, sel), sd = parseD(sel), dayKm = it.reduce((s, x) => s + x.km, 0);
  const row = x => {
    if (x.k === 'log') return `<button class="row" data-act="log" data-id="${x.l.id}"><span class="icobox">${I('route')}</span><span class="row-mid"><b>${esc(x.l.to ? `${x.l.from || ''} → ${x.l.to}` : 'Viaje')}</b><small>${x.l.tplId ? 'Marcado como hecho' : 'Apuntado en el diario'}${x.l.purpose ? ' · ' + esc(x.l.purpose) : ''}</small></span><span class="row-end"><b>${fKm(x.km)}</b></span></button>`;
    const nm = esc(x.t.name || `${x.t.from} → ${x.t.to}`);
    if (x.k === 'auto') return `<div class="row"><span class="icobox b">${I('check')}</span><span class="row-mid"><b>${nm}</b><small>Habitual · contado solo</small></span><span class="row-end"><b>${fKm(x.km)}</b><button class="lnk" data-act="skipTrip" data-id="${x.t.id}" data-d="${sel}">No lo hice</button></span></div>`;
    if (x.k === 'skip') return `<div class="row" style="opacity:.6"><span class="icobox n">${I('x')}</span><span class="row-mid"><b style="text-decoration:line-through">${nm}</b><small>Marcado como no hecho</small></span><span class="row-end"><b>0 km</b><button class="lnk" data-act="unskipTrip" data-id="${x.t.id}" data-d="${sel}">Deshacer</button></span></div>`;
    if (x.k === 'pending') return `<div class="row"><span class="icobox n">${I('clock')}</span><span class="row-mid"><b>${nm}</b><small>Toca hoy · cuenta cuando lo marques</small></span><span class="row-end"><button class="btn sm" data-act="logFromTrip" data-id="${x.t.id}">${I('check')}Hecho</button></span></div>`;
    return `<div class="row" style="opacity:.55"><span class="icobox n">${I('cal')}</span><span class="row-mid"><b>${nm}</b><small>Programado</small></span><span class="row-end"><b>${fKm(x.plan)}</b></span></div>`;
  };
  return `<div class="cal-h"><button class="iconbtn" data-act="kcalMove" data-n="-1" aria-label="Mes anterior">${I('left')}</button><b>${MESL[m - 1]} ${y}</b><button class="iconbtn" data-act="kcalMove" data-n="1" aria-label="Mes siguiente">${I('right')}</button></div>
  ${figs([['Km del mes', fKm(tot), sel.slice(0, 7) === T.slice(0, 7) ? 'hasta hoy' : MESL[m - 1]], ['Viajes', fN(n), 'hechos']])}
  <div class="cal" style="margin-top:12px">${g}</div>
  <p class="legend">El número de cada día son los km que hiciste. Los habituales de días pasados cuentan solos; si un día no fuiste, márcalo como «No lo hice».</p>
  ${secH(`${DIAL[(sd.getDay() + 6) % 7]} ${sd.getDate()} de ${MESL[sd.getMonth()]}`, `<b>${fKm(dayKm)}</b>`)}
  <div class="list">${it.length ? it.map(row).join('') : emptyBox('Ningún viaje este día.')}</div>
  ${(() => { const have = new Set(it.filter(x => x.k !== 'skip').map(x => x.t ? x.t.id : x.l.tplId)), extra = byCar(S.trips, c.id).filter(t => t.active !== false && !have.has(t.id)); return extra.length ? `<p class="hint" style="margin-top:14px">¿Fuiste a otro sitio de los habituales este día?</p><div class="picks">${extra.map(t => `<button class="pick" data-act="logTplOnDay" data-id="${t.id}" data-d="${sel}"><span>${I('plus')}${esc(t.name || t.to)} · ${fKm((t.km || 0) * (t.round ? 2 : 1))}</span></button>`).join('')}</div>` : ''; })()}
  <button class="btn ghost block" style="margin-top:10px" data-act="logOnDay" data-d="${sel}">${I('plus')}Añadir otro viaje este día</button>`;
}
