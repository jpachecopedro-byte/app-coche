'use strict';
/* ===================== Informes ===================== */
R.rp = { type: 'fuel', period: '30d', from: '', to: '', car: 'active', q: '', task: '', photos: false };
const RP_TYPES = [['fuel', 'Repostajes'], ['maint', 'Mantenimientos'], ['trips', 'Viajes'], ['km', 'Kilómetros'], ['all', 'Todo']];
const RP_PERIODS = [['7d', 'Última semana'], ['30d', 'Último mes'], ['month', 'Este mes'], ['prev', 'Mes pasado'], ['3m', 'Últimos 3 meses'], ['1y', 'Último año'], ['year', 'Este año'], ['all', 'Todo'], ['custom', 'Elegir fechas']];
const fDS = s => { const [y, m, d] = s.split('-'); return `${d}/${m}/${y.slice(2)}`; };
const WRAP = new Set(['Trabajo', 'Notas', 'Gasolinera', 'Origen', 'Destino', 'Motivo']);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function rpRange(cfg) {
  const T = today(), m0 = T.slice(0, 8) + '01';
  switch (cfg.period) {
    case '7d': return [addDays(T, -6), T];
    case '30d': return [addDays(T, -29), T];
    case 'month': return [m0, T];
    case 'prev': { const p = addMonths(m0, -1); return [p, addDays(m0, -1)]; }
    case '3m': return [addMonths(T, -3), T];
    case '1y': return [addMonths(T, -12), T];
    case 'year': return [T.slice(0, 4) + '-01-01', T];
    case 'custom': return [cfg.from || addDays(T, -29), cfg.to || T];
    default: { const all = [...S.fuel, ...S.maint, ...S.log, ...S.odo].map(x => x.date).sort(); return [all[0] || T, T]; }
  }
}
function buildReport(cfg) {
  const [from, to] = rpRange(cfg), q = norm(cfg.q);
  const cars = cfg.car === 'all' ? S.cars : cfg.car === 'active' ? [car()].filter(Boolean) : S.cars.filter(c => c.id === cfg.car);
  const ids = new Set(cars.map(c => c.id)), many = cars.length > 1, cn = id => carName(S.cars.find(c => c.id === id));
  const inR = x => ids.has(x.carId) && x.date >= from && x.date <= to;
  const match = (...f) => !q || norm(f.join(' ')).includes(q);
  const secs = [], want = t => cfg.type === t || cfg.type === 'all';
  const sortD = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  if (want('fuel')) {
    const consMap = {}; cars.forEach(c => Object.assign(consMap, fuelStats(c).cons));
    const L = S.fuel.filter(f => inR(f) && match(f.station, f.notes)).sort(sortD);
    const lit = L.reduce((s, f) => s + (f.liters || 0), 0), eur = L.reduce((s, f) => s + (f.total || 0), 0);
    let cl = 0, cd = 0; L.forEach(f => { const k = consMap[f.id]; if (k) { cl += k.l; cd += k.d; } });
    secs.push({ key: 'fuel', title: 'Repostajes', count: L.length,
      kpis: [['Repostajes', fN(L.length)], ['Gasto', fEur(eur)], ['Litros', fN(lit, 1)], ['Precio medio', lit ? fN(eur / lit, 3) + ' €/L' : '—'], ['Consumo medio', cd ? fN(cl / cd * 100, 1) + ' L/100' : '—']],
      chart: { title: 'Gasto por repostaje (€)', rows: L.map(f => ({ x: fDate(f.date), v: f.total || 0, sub: f.station })) },
      cols: [...(many ? ['Coche'] : []), 'Fecha', 'Km', 'Litros', '€/L', 'Total €', 'Gasolinera', 'Lleno', 'L/100'], num: [0, 0, 1, 1, 1, 1, 0, 0, 1].slice(many ? 0 : 1),
      rows: L.map(f => [...(many ? [cn(f.carId)] : []), fDS(f.date), fN(f.km), fN(f.liters, 2), fN(f.price, 3), fN(f.total, 2), f.station || '', f.full ? 'Sí' : 'No', consMap[f.id] ? fN(consMap[f.id].c, 1) : '']),
      raw: L.map(f => ({ Tipo: 'Repostaje', Coche: cn(f.carId), Fecha: f.date, Km: f.km, Litros: f.liters, 'Precio €/L': f.price, 'Total €': f.total, Lugar: f.station || '', Lleno: f.full ? 'Sí' : 'No', 'L/100 km': consMap[f.id] ? round(consMap[f.id].c, 2) : '', Notas: f.notes || '' })) });
  }
  if (want('maint')) {
    const L = S.maint.filter(m => inR(m) && match(m.title, m.shop, m.notes, (m.types || []).map(id => typeOf(id)?.name).join(' ')) && (!cfg.task || (m.types || []).includes(cfg.task))).sort(sortD);
    const eur = L.reduce((s, m) => s + mCost(m), 0), cat = {};
    L.forEach(m => { const t = typeOf((m.types || [])[0]); const k = t ? t.name : (m.title || 'Otros'); cat[k] = (cat[k] || 0) + mCost(m); });
    secs.push({ key: 'maint', title: 'Mantenimientos', count: L.length,
      kpis: [['Intervenciones', fN(L.length)], ['Gasto', fEur(eur)], ['Coste medio', L.length ? fEur(eur / L.length) : '—'], ['Facturas con foto', fN(L.filter(m => (m.photos || []).length).length)]],
      bars: Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v })),
      cols: [...(many ? ['Coche'] : []), 'Fecha', 'Km', 'Trabajo', 'Taller', 'Coste €', 'Notas'], num: [0, 0, 1, 0, 0, 1, 0].slice(many ? 0 : 1),
      rows: L.map(m => [...(many ? [cn(m.carId)] : []), fDS(m.date), fN(m.km), m.title || '', m.shop || '', m.free ? 'Gratis' : fN(m.cost, 2), m.notes || '']),
      photos: L.filter(m => (m.photos || []).length).map(m => ({ t: `${fDate(m.date, true)} · ${m.title || ''}`, p: m.photos })),
      raw: L.map(m => ({ Tipo: 'Mantenimiento', Coche: cn(m.carId), Fecha: m.date, Km: m.km ?? '', Trabajo: m.title || '', Lugar: m.shop || '', 'Coste €': m.free ? 0 : (m.cost ?? ''), Fotos: (m.photos || []).length, Notas: m.notes || '' })) });
  }
  if (want('trips')) {
    const L = S.log.filter(l => inR(l) && match(l.from, l.to, l.purpose, l.notes)).sort(sortD);
    const km = L.reduce((s, l) => s + logKm(l), 0), dst = {};
    L.forEach(l => { const k = l.to || '—'; dst[k] = (dst[k] || 0) + 1; });
    const top = Object.entries(dst).sort((a, b) => b[1] - a[1])[0];
    let cost = null; if (cars.length === 1) { const f = fuelStats(cars[0]); if (f.avg && f.avgPrice) cost = km * f.avg / 100 * f.avgPrice; }
    secs.push({ key: 'trips', title: 'Viajes', count: L.length,
      kpis: [['Viajes', fN(L.length)], ['Km', fKm(km)], ['Km por viaje', L.length ? fKm(km / L.length) : '—'], ['Destino más repetido', top ? `${top[0]} (${top[1]})` : '—'], ...(cost ? [['Combustible aprox.', fEur(cost, 0)]] : [])],
      bars: Object.entries(dst).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([l, v]) => ({ l, v })), barsFmt: 'n',
      cols: [...(many ? ['Coche'] : []), 'Fecha', 'Origen', 'Destino', 'Km', 'Motivo', 'Notas'], num: [0, 0, 0, 0, 1, 0, 0].slice(many ? 0 : 1),
      rows: L.map(l => [...(many ? [cn(l.carId)] : []), fDS(l.date), l.from || '', l.to || '', fN(logKm(l)), l.purpose || '', l.notes || '']),
      raw: L.map(l => ({ Tipo: 'Viaje', Coche: cn(l.carId), Fecha: l.date, Km: logKm(l), Lugar: `${l.from || ''} → ${l.to || ''}`, Motivo: l.purpose || '', 'Ida y vuelta': l.round ? 'Sí' : 'No', Notas: l.notes || '' })) });
  }
  if (want('km')) {
    const L = cars.flatMap(c => readings(c).map(r => ({ ...r, carId: c.id }))).filter(r => r.date >= from && r.date <= to && match(SRC[r.src][0], r.note)).sort(sortD);
    const per = cars.map(c => ({ c, k: kmRange(c, from, to) })), tot = per.reduce((s, x) => s + x.k, 0), days = Math.max(1, diffDays(from, to));
    secs.push({ key: 'km', title: 'Kilómetros', count: L.length,
      kpis: [['Km recorridos', fKm(tot)], ['Media diaria', fN(tot / days) + ' km'], ['Media mensual', fKm(tot / days * 30.44)], ['Lecturas', fN(L.length)]],
      bars: many ? per.map(x => ({ l: carName(x.c), v: x.k })) : null, barsFmt: 'km',
      cols: [...(many ? ['Coche'] : []), 'Fecha', 'Km', 'De dónde sale'], num: [0, 0, 1, 0].slice(many ? 0 : 1),
      rows: L.map(r => [...(many ? [cn(r.carId)] : []), fDS(r.date), fN(r.km), SRC[r.src][0]]),
      raw: L.map(r => ({ Tipo: 'Lectura de km', Coche: cn(r.carId), Fecha: r.date, Km: r.km, Lugar: SRC[r.src][0], Notas: r.note || '' })) });
  }
  const tl = { fuel: 'Informe de repostajes', maint: 'Informe de mantenimiento', trips: 'Informe de viajes', km: 'Informe de kilómetros', all: 'Informe completo' }[cfg.type];
  const who = cfg.car === 'all' ? 'Todos los coches' : cars.map(carName).join(', ');
  return { title: tl, who, from, to, q: cfg.q, task: cfg.task, secs, cars, period: (RP_PERIODS.find(p => p[0] === cfg.period) || [, ''])[1] };
}
const rpSub = r => `${r.who} · ${fDate(r.from, true)} – ${fDate(r.to, true)}${r.q ? ` · contiene «${r.q}»` : ''}${r.task ? ` · ${typeOf(r.task)?.name || ''}` : ''}`;
const barsF = (s, v) => s.barsFmt === 'n' ? plural(v, 'viaje', 'viajes') : s.barsFmt === 'km' ? fKm(v) : fEur(v, 0);

V.informes = () => {
  if (!S.cars.length) return noCar();
  const cfg = R.rp, r = buildReport(cfg), taskNames = S.types.slice().sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const body = r.secs.map(s => `<h3>${s.title}</h3>${figs(s.kpis.map(([l, v]) => [l, esc(v)]))}
   ${s.chart && s.chart.rows.length >= 2 ? `<div class="panel" style="margin-top:10px"><h3>${s.chart.title}</h3>${chart('bars', s.chart.rows.map(x => ({ x: x.x, label: `${x.x} · ${x.sub || ''}`, a: x.v })), { keys: [['a', 'Total', 'b1']], label: s.chart.title })}</div>` : ''}
   ${s.bars && s.bars.length ? `<div class="panel" style="margin-top:10px">${hbars(s.bars, v => barsF(s, v))}</div>` : ''}
   ${s.rows.length ? `<div class="tblw"><table><thead><tr>${s.cols.map((h, i) => `<th class="${s.num[i] ? 'n' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${s.rows.slice(0, 200).map(row => `<tr>${row.map((v, i) => `<td class="${s.num[i] ? 'n' : WRAP.has(s.cols[i]) ? 'w' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${s.rows.length > 200 ? `<p class="hint">Se ven 200 de ${s.rows.length}; el archivo exportado lleva todos.</p>` : ''}` : `<p class="hint">No hay ${s.title.toLowerCase()} con estos filtros.</p>`}`).join('');
  const total = r.secs.reduce((n, s) => n + s.count, 0);
  return `${head('Informes', 'Elige qué quieres ver y expórtalo')}
  <div class="sec">
  ${S.reports.length ? `<div class="saved">${S.reports.map(p => `<button class="chip" data-act="rpLoad" data-id="${p.id}">${I('star')}${esc(p.name)}</button>`).join('')}</div>` : ''}
  <div class="panel rp-cfg" style="margin-top:10px">
   <div class="f"><span>Qué</span><div class="chips">${RP_TYPES.map(([k, l]) => `<button class="chip ${cfg.type === k ? 'on' : ''}" data-act="rpSet" data-k="type" data-v="${k}">${l}</button>`).join('')}</div></div>
   <div class="g2">${fld('rp-per', 'Periodo', sel('rp-per', cfg.period, RP_PERIODS, 'data-rp="period"'))}${fld('rp-car', 'Coche', sel('rp-car', cfg.car, [['active', 'El coche activo'], ['all', 'Todos'], ...S.cars.map(c => [c.id, carName(c)])], 'data-rp="car"'))}</div>
   ${cfg.period === 'custom' ? `<div class="g2">${fld('rp-from', 'Desde', inp('rp-from', cfg.from || addDays(today(), -29), 'date', 'data-rp="from"'))}${fld('rp-to', 'Hasta', inp('rp-to', cfg.to || today(), 'date', 'data-rp="to"'))}</div>` : ''}
   ${fld('rp-q', 'Que contenga (gasolinera, taller, lugar, nota…)', inp('rp-q', cfg.q, 'search', 'data-rp="q" placeholder="Ej.: nombre de la gasolinera de Valdecarábanos"'))}
   ${cfg.type === 'maint' || cfg.type === 'all' ? fld('rp-task', 'Tipo de trabajo', sel('rp-task', cfg.task, [['', 'Todos'], ...taskNames.map(t => [t.id, t.name])], 'data-rp="task"')) : ''}
   ${cfg.type === 'maint' || cfg.type === 'all' ? tog('rp-ph', cfg.photos, 'Incluir fotos de facturas en el informe descargado') : ''}
  </div>
  <div class="rp-doc"><div class="rp-band"><h2>${r.title}</h2><p>${esc(rpSub(r))}</p></div><div class="rp-body">${total ? body : `<p class="empty" style="margin-top:16px">No hay datos con estos filtros. Prueba con un periodo más largo.</p>`}</div></div>
  <div class="rp-act"><button class="btn" data-act="rpHtml">${I('download')}Descargar informe</button><button class="btn soft" data-act="rpCsv">${I('download')}Descargar CSV</button><button class="btn ghost" data-act="rpCopy">${I('copy')}Copiar texto</button><button class="btn ghost" data-act="rpSave">${I('star')}Guardar como plantilla</button></div>
  <p class="hint" style="margin-bottom:20px">El informe descargado se abre en cualquier navegador y se puede imprimir o guardar en PDF. El CSV se abre en Excel o Google Sheets y me lo puedes pasar para analizarlo.</p></div>`;
};

/* ----- Exportar ----- */
function staticBars(rows, color, fmt) {
  const W = 680, H = 220, m = { l: 56, r: 10, t: 14, b: 30 }, mx = Math.max(...rows.map(r => r.v), 1), t = niceTicks(0, mx, 4), hi = Math.max(mx, t[t.length - 1]);
  const iw = W - m.l - m.r, ih = H - m.t - m.b, slot = iw / rows.length, bw = clamp(slot * .62, 3, 40), every = Math.ceil(rows.length / 12);
  let g = t.map(v => `<line x1="${m.l}" x2="${W - m.r}" y1="${m.t + ih - v / hi * ih}" y2="${m.t + ih - v / hi * ih}" stroke="#d2dbe1"/><text x="${m.l - 8}" y="${m.t + ih - v / hi * ih + 4}" text-anchor="end">${fmt(v)}</text>`).join('');
  rows.forEach((r, i) => { const h = r.v / hi * ih, cx = m.l + slot * i + slot / 2; g += `<rect x="${cx - bw / 2}" y="${m.t + ih - h}" width="${bw}" height="${Math.max(1, h)}" rx="3" fill="${color}"/>`; if (i % every === 0) g += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${esc(r.x)}</text>`; });
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img">${g}</svg>`;
}
async function reportHTML(r, withPhotos) {
  const sec = await Promise.all(r.secs.map(async s => {
    let ph = '';
    if (withPhotos && s.photos && s.photos.length) { const blocks = []; for (const x of s.photos) { const imgs = []; for (const p of x.p) { const d = await Store.get('photos', p); if (d) imgs.push(`<img src="${d}" alt="">`); } blocks.push(`<figure><figcaption>${esc(x.t)}</figcaption>${imgs.join('')}</figure>`); } ph = `<h3>Facturas</h3><div class="ph">${blocks.join('')}</div>`; }
    return `<section><h2>${s.title}</h2><div class="k">${s.kpis.map(([l, v]) => `<div><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join('')}</div>
    ${s.chart && s.chart.rows.length >= 2 ? `<h3>${s.chart.title}</h3>${staticBars(s.chart.rows, '#d9480f', v => fN(v))}` : ''}
    ${s.bars && s.bars.length ? `<div class="hb">${s.bars.map(b => { const mx = Math.max(...s.bars.map(x => x.v), 1); return `<div><span>${esc(b.l)}</span><i><u style="width:${(b.v / mx * 100).toFixed(1)}%"></u></i><b>${esc(barsF(s, b.v))}</b></div>`; }).join('')}</div>` : ''}
    ${s.rows.length ? `<table><thead><tr>${s.cols.map((h, i) => `<th class="${s.num[i] ? 'n' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${s.rows.map(row => `<tr>${row.map((v, i) => `<td class="${s.num[i] ? 'n' : ''}">${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p>Sin datos en este periodo.</p>'}${ph}</section>`;
  }));
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(r.title)}</title>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;600;700&family=Saira+Condensed:wght@700;800&display=swap" rel="stylesheet">
<style>body{margin:0;background:#fff;color:#0b1820;font:15px/1.5 Barlow,system-ui,sans-serif}header{background:#a3d9ed;color:#06222e;padding:28px max(5vw,18px) 22px;border-bottom:10px solid #d9480f}h1{font:800 44px/1 'Saira Condensed',sans-serif;margin:0}header p{margin:8px 0 0;font-weight:600}main{max-width:980px;margin:0 auto;padding:10px max(4vw,16px) 40px}h2{font:700 30px 'Saira Condensed',sans-serif;margin:30px 0 10px;border-bottom:3px solid #0b1820;padding-bottom:4px}h3{font:700 19px 'Saira Condensed',sans-serif;margin:18px 0 6px;color:#4c5e6a}.k{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}.k div{background:#f0f4f6;border-radius:12px;padding:10px 12px}.k span{display:block;font-size:13px;color:#4c5e6a}.k b{font:700 24px 'Saira Condensed',sans-serif}svg text{font:12px Barlow,sans-serif;fill:#4c5e6a}table{width:100%;border-collapse:collapse;margin-top:14px;font-size:14px}th{text-align:left;font-size:12px;color:#4c5e6a;border-bottom:2px solid #0b1820;padding:6px}td{border-bottom:1px solid #d2dbe1;padding:6px;vertical-align:top}.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}tbody tr:nth-child(even){background:#f7f9fa}.hb{display:grid;gap:6px;margin-top:10px}.hb div{display:grid;grid-template-columns:minmax(0,14em) 1fr auto;gap:10px;align-items:center}.hb i{height:12px;background:#e3eaef;border-radius:6px;overflow:hidden}.hb u{display:block;height:100%;background:#d9480f}.ph{display:grid;gap:14px}.ph figure{margin:0}.ph img{max-width:100%;max-height:520px;display:block;margin:6px 0;border:1px solid #d2dbe1;border-radius:8px}footer{color:#4c5e6a;font-size:13px;margin-top:30px}@media print{header{-webkit-print-color-adjust:exact;print-color-adjust:exact}section{break-inside:avoid-page}}</style></head>
<body><header><h1>${esc(r.title)}</h1><p>${esc(rpSub(r))}</p></header><main>${sec.join('')}<footer>Generado con Mi garaje el ${fDate(today(), true)}.</footer></main></body></html>`;
}
function reportCSV(r) {
  const rows = r.secs.flatMap(s => s.raw); if (!rows.length) return '';
  const cols = [...new Set(rows.flatMap(o => Object.keys(o)))];
  const cell = v => { if (typeof v === 'number') return String(v).replace('.', ','); const s = String(v ?? ''); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [cols.join(';'), ...rows.map(o => cols.map(c => cell(o[c])).join(';'))].join('\r\n');
}
function reportText(r) {
  let t = `${r.title}\n${rpSub(r)}\n`;
  r.secs.forEach(s => { t += `\n== ${s.title} ==\n${s.kpis.map(([l, v]) => `${l}: ${v}`).join('\n')}\n`; if (s.rows.length) t += s.cols.join(' | ') + '\n' + s.rows.map(x => x.join(' | ')).join('\n') + '\n'; });
  return t;
}
const fileName = (r, ext) => `${r.title} ${r.from} a ${r.to}.${ext}`.replace(/[^\p{L}\p{N} ._-]/gu, '');
