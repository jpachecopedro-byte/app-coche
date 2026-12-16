'use strict';
/* ===================== Utilidades ===================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const dStr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dStr(new Date());
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dStr(d); };
const addMonths = (s, n) => { const d = parseD(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(day, last)); return dStr(d); };
const diffDays = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESL = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIA = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const DIAL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const fDate = (s, yr) => { if (!s) return '—'; const d = parseD(s), y = d.getFullYear(); return `${d.getDate()} ${MES[d.getMonth()]}` + ((yr || y !== new Date().getFullYear()) ? ` ${y}` : ''); };
const NF = {};
const nf = d => NF[d] || (NF[d] = new Intl.NumberFormat('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }));
const fN = (n, d = 0) => n == null || !isFinite(n) ? '—' : nf(d).format(n);
const fKm = n => n == null || !isFinite(n) ? '—' : fN(Math.round(n)) + ' km';
const fEur = (n, d = 2) => n == null || !isFinite(n) ? '—' : fN(n, d) + ' €';
const num = v => { if (v == null || String(v).trim() === '') return null; const n = Number(String(v).replace(',', '.')); return isFinite(n) ? n : null; };
const round = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const plural = (n, a, b) => `${fN(n)} ${n === 1 ? a : b}`;
const safePaint = p => /^#[0-9a-f]{6}$/i.test(p || '') ? p : '#9aa3ab';
const relDays = n => n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n > 0 ? `en ${plural(n, 'día', 'días')}` : `hace ${plural(-n, 'día', 'días')}`;

/* ===================== Almacenamiento (IndexedDB en el propio dispositivo) ===================== */
const Store = {
  db: null, mem: new Map(),
  async open() {
    try {
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('mi-garaje', 1);
        r.onupgradeneeded = () => { const db = r.result; ['kv', 'photos'].forEach(n => { if (!db.objectStoreNames.contains(n)) db.createObjectStore(n); }); };
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('blocked'));
        setTimeout(() => rej(new Error('timeout')), 4000);
      });
    } catch (e) { this.db = null; }
    return !!this.db;
  },
  tx(store, mode, fn) {
    return new Promise((res, rej) => {
      try { const t = this.db.transaction(store, mode); const q = fn(t.objectStore(store)); t.oncomplete = () => res(q ? q.result : undefined); t.onerror = t.onabort = () => rej(t.error); } catch (e) { rej(e); }
    });
  },
  async get(store, k) {
    if (this.mem.has(store + k)) return this.mem.get(store + k);
    if (!this.db) return undefined;
    try { const v = await this.tx(store, 'readonly', s => s.get(k)); if (store === 'photos' && v) this.mem.set(store + k, v); return v; } catch (e) { return undefined; }
  },
  async put(store, k, v) {
    if (store === 'photos' || !this.db) this.mem.set(store + k, v);
    if (!this.db) return false;
    try { await this.tx(store, 'readwrite', s => s.put(v, k)); return true; } catch (e) { return false; }
  },
  async del(store, k) { this.mem.delete(store + k); if (!this.db) return; try { await this.tx(store, 'readwrite', s => s.delete(k)); } catch (e) { } },
  async all(store) {
    if (!this.db) return [...this.mem.entries()].filter(([k]) => k.startsWith(store)).map(([k, v]) => [k.slice(store.length), v]);
    try { const keys = await this.tx(store, 'readonly', s => s.getAllKeys()); const vals = await this.tx(store, 'readonly', s => s.getAll()); return keys.map((k, i) => [k, vals[i]]); } catch (e) { return []; }
  },
  async clear(store) { [...this.mem.keys()].forEach(k => k.startsWith(store) && this.mem.delete(k)); if (!this.db) return; try { await this.tx(store, 'readwrite', s => s.clear()); } catch (e) { } }
};

/* ===================== Estado ===================== */
let S = null;
const blank = () => ({ v: 3, activeCar: null, cars: [], odo: [], fuel: [], maint: [], tasks: [], trips: [], log: [], reports: [], types: defaultTypes(), del: {}, sync: {}, settings: { alertDays: [30, 7], alertKm: [1000] }, settingsU: 0, demo: false });
/* Cada registro lleva "u" (última modificación) y los borrados dejan rastro en "del": así se pueden fusionar dos dispositivos */
const SYNC_COLS = ['cars', 'odo', 'fuel', 'maint', 'tasks', 'trips', 'log', 'reports', 'types'];
let SNAP = null, saveT = null, onSaved = null;
function snapInit() { SNAP = new Map(); SYNC_COLS.forEach(k => (S[k] || []).forEach(r => { const { u, ...x } = r; SNAP.set(r.id, JSON.stringify(x)); })); SNAP.set('#settings', JSON.stringify(S.settings)); }
function stamp() {
  const now = Date.now(); if (!SNAP) snapInit();
  const seen = new Set();
  SYNC_COLS.forEach(k => S[k].forEach(r => { const { u, ...x } = r, j = JSON.stringify(x); seen.add(r.id); if (SNAP.get(r.id) !== j || !r.u) { r.u = now; SNAP.set(r.id, j); } }));
  [...SNAP.keys()].forEach(id => { if (id !== '#settings' && !seen.has(id)) { S.del[id] = now; SNAP.delete(id); } });
  const sj = JSON.stringify(S.settings); if (SNAP.get('#settings') !== sj) { S.settingsU = now; SNAP.set('#settings', sj); }
  const lim = now - 200 * 864e5; Object.keys(S.del).forEach(k => { if (S.del[k] < lim) delete S.del[k]; });
}
function save() {
  try { stamp(); } catch (e) { console.error(e); }
  clearTimeout(saveT);
  saveT = setTimeout(async () => {
    const plain = JSON.parse(JSON.stringify(S));
    const ok = await Store.put('kv', 'state', plain);
    if (!ok) try { localStorage.setItem('mi-garaje', JSON.stringify(plain)); } catch (e) { }
    if (onSaved) onSaved();
  }, 200);
}
async function loadState() {
  let s = await Store.get('kv', 'state');
  if (!s) try { const j = localStorage.getItem('mi-garaje'); if (j) s = JSON.parse(j); } catch (e) { }
  if (s && (s.v || 1) < 3) s = migrate(s);
  if (s) { const b = blank(); Object.keys(b).forEach(k => { if (s[k] == null) s[k] = b[k]; }); s.settings = { ...b.settings, ...s.settings }; DEF_TYPES.forEach(t => { if (!s.types.some(x => x.id === t.id) && !s.del[t.id]) s.types.push({ ...t }); }); }
  return s;
}
// De la versión de prueba anterior: los datos de ejemplo se descartan; los reales se convierten
function migrate(s) {
  if (s.demo) return null;
  const map = {};
  s.types = defaultTypes();
  (s.tasks || []).forEach(t => {
    let tid = DEF_TYPES.find(x => x.key === t.key)?.id;
    if (!tid) { const nt = { id: uid(), key: 'custom', name: t.name, ic: t.ic || 'wrench', custom: true }; s.types.push(nt); tid = nt.id; }
    t.typeId = tid; map[t.id] = tid;
    t.alerts = { days: [s.settings?.warnDays ?? 30], km: t.everyKm ? [s.settings?.warnKm ?? 1000] : [] };
  });
  (s.maint || []).forEach(m => { m.types = [...new Set((m.tasks || []).map(id => map[id]).filter(Boolean))]; delete m.tasks; });
  s.settings = { alertDays: [30, 7], alertKm: [1000] }; s.del = {}; s.sync = {}; s.v = 3;
  return s;
}
const car = () => S.cars.find(c => c.id === S.activeCar) || S.cars[0] || null;
const byCar = (arr, id) => arr.filter(x => x.carId === id);
const carName = c => c ? (c.nick || `${c.brand || ''} ${c.model || ''}`.trim() || 'Mi coche') : '';
const newCar = o => ({ id: uid(), engineCode: '', torque: null, drive: '', euro: '', dgt: '', doors: null, seats: null, weight: null, extra: [], docs: [], nick: '', brand: '', model: '', version: '', year: null, plate: '', vin: '', fuel: 'Diésel', engine: '', cc: null, cv: null, gearbox: '', color: '', paint: '#9aa3ab', body: 'sedan', tank: null, tires: '', oil: '', pressure: '', buyDate: '', buyKm: null, buyPrice: null, insurer: '', status: 'uso', notes: '', initKm: null, initDate: today(), photos: [], cover: null, regDate: '', ...o });

/* ===================== Kilómetros: exactos y estimados ===================== */
function readings(c) {
  const r = [];
  if (c.initKm != null && c.initDate) r.push({ date: c.initDate, km: c.initKm, src: 'init', id: 'init', at: c.initAt || 0 });
  byCar(S.odo, c.id).forEach(o => r.push({ date: o.date, km: o.km, src: 'odo', id: o.id, at: o.at, note: o.note, fix: !!o.fix }));
  byCar(S.fuel, c.id).forEach(f => f.km != null && r.push({ date: f.date, km: f.km, src: 'fuel', id: f.id, at: f.at }));
  byCar(S.maint, c.id).forEach(m => m.km != null && r.push({ date: m.date, km: m.km, src: 'maint', id: m.id, at: m.at }));
  byCar(S.log, c.id).forEach(l => l.endKm != null && r.push({ date: l.date, km: l.endKm, src: 'log', id: l.id, at: l.at }));
  // mismo día: manda el orden en que se apuntaron (at); si no hay hora, el de más km
  return r.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : ((a.at || 0) - (b.at || 0)) || (a.km - b.km));
}
const lastExact = c => { const r = readings(c).filter(x => x.date <= today()); let top = -Infinity; const ok = r.filter(x => { const bad = x.km < top - 1000; if (!bad) top = Math.max(top, x.km); return !bad; }); return ok.length ? ok[ok.length - 1] : null; };
const FREQ = { daily: 'Todos los días', weekdays: 'De lunes a viernes', days: 'Días concretos', weekly: 'Veces por semana', monthly: 'Veces al mes' };
// «X veces por semana/mes»: se cuentan viajes enteros en días fijos repartidos, no una media diaria
const weeklyDays = n => { n = clamp(Math.round(n || 1), 1, 7); const order = [5, 2, 0, 4, 6, 3, 1]; return order.slice(0, n); };
const monthlyDays = n => { n = clamp(Math.round(n || 1), 1, 28); return Array.from({ length: n }, (_, i) => Math.min(28, Math.round((i + 0.5) * 28 / n))); };
function tripOnDay(t, ds) {
  if (t.active === false) return 0;
  if (t.start && ds < t.start) return 0;
  if (t.end && ds > t.end) return 0;
  if ((t.skip || []).includes(ds)) return 0; // ese día no se hizo
  const k = (t.km || 0) * (t.round ? 2 : 1), wd = (parseD(ds).getDay() + 6) % 7;
  switch (t.freq) {
    case 'daily': return k;
    case 'weekdays': return wd < 5 ? k : 0;
    case 'days': return (t.days || []).includes(wd) ? k : 0;
    case 'weekly': return weeklyDays(t.times).includes(wd) ? k : 0;
    case 'monthly': return monthlyDays(t.times).includes(parseD(ds).getDate()) ? k : 0;
  }
  return 0;
}
// km de viajes habituales en los días (from, to] + viajes sueltos del diario que no salen de un habitual
// fromAt: momento en que se apuntó el dato real del día «from» (los viajes apuntados ese día después también cuentan)
function tripKm(c, from, to, fromAt) {
  if (!from || to < from) return 0;
  let sum = 0;
  const ts = byCar(S.trips, c.id).filter(t => t.active !== false);
  const T = today(); // hoy: los habituales solo cuentan si los marcas como hechos
  if (ts.length) { const d = parseD(from), n = Math.min(diffDays(from, to), 3650); for (let i = 0; i < n; i++) { d.setDate(d.getDate() + 1); const s = dStr(d); if (s === T) continue; for (const t of ts) sum += tripOnDay(t, s); } }
  byCar(S.log, c.id).forEach(l => {
    if (l.endKm != null) return;
    const tpl = l.tplId && S.trips.find(x => x.id === l.tplId), sched = l.date !== T && tpl && tpl.active !== false && tripOnDay(tpl, l.date) > 0;
    if (l.date > from && l.date <= to && !sched) sum += logKm(l);
    else if (fromAt != null && l.date === from && (l.at || 1) > fromAt) sum += logKm(l);
  });
  return sum;
}
const logKm = l => (l.km || 0) * (l.round ? 2 : 1);
const tripMonthKm = t => { let s = 0; const b = today(), tt = { ...t, start: null, end: null }; for (let i = 1; i <= 28; i++) s += tripOnDay(tt, addDays(b, i)); return s / 28 * 30.44; };
function realRate(c) {
  const r = readings(c).filter(x => x.date >= addDays(today(), -365) && x.date <= today());
  if (r.length < 2) return null;
  const a = r[0], b = r[r.length - 1], d = diffDays(a.date, b.date);
  return d >= 14 && b.km > a.km ? (b.km - a.km) / d : null;
}
function tripRate(c) { const t = today(); const ts = byCar(S.trips, c.id).filter(x => x.active !== false); if (!ts.length) return null; let s = 0; for (let i = 1; i <= 28; i++) { const d = addDays(t, i); ts.forEach(x => s += tripOnDay(x, d)); } return s > 0 ? s / 28 : null; }
function kmInfo(c) {
  const last = lastExact(c), t = today(), tr = tripRate(c), rr = realRate(c);
  const o = { last, tripRate: tr, realRate: rr, rate: tr ?? rr ?? null, add: 0, est: null, src: 'exacto', days: last ? diffDays(last.date, t) : null };
  if (!last) return o;
  const hasTrips = byCar(S.trips, c.id).some(x => x.active !== false) || byCar(S.log, c.id).some(l => l.endKm == null && l.date >= last.date);
  if (hasTrips) { o.add = tripKm(c, last.date, t, last.at || 0); o.src = 'viajes'; }
  else if (rr) { o.add = rr * o.days; o.src = 'ritmo'; }
  o.est = last.km + o.add;
  return o;
}

/* ===================== Consumo y gastos ===================== */
function fuelStats(c, from, to) {
  const all = byCar(S.fuel, c.id).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) || ((a.km ?? 0) - (b.km ?? 0)));
  let lf = -1, acc = 0; const cons = {};
  all.forEach((x, i) => {
    if (x.km == null || !x.liters) { lf = -1; acc = 0; return; } // sin km o sin litros no se puede calcular este tramo
    if (lf >= 0) acc += x.liters;
    if (x.full) { if (lf >= 0) { const d = x.km - all[lf].km; if (d > 0 && acc > 0) cons[x.id] = { c: acc / d * 100, d, l: acc }; } lf = i; acc = 0; }
  });
  const f = all.filter(x => (!from || x.date >= from) && (!to || x.date <= to));
  let tl = 0, td = 0; f.forEach(x => { if (cons[x.id]) { tl += cons[x.id].l; td += cons[x.id].d; } });
  const vals = f.filter(x => cons[x.id]).map(x => cons[x.id].c);
  const liters = f.reduce((s, x) => s + (x.liters || 0), 0), cost = f.reduce((s, x) => s + (x.total || 0), 0), costL = f.filter(x => x.liters).reduce((s, x) => s + (x.total || 0), 0);
  const lastC = [...f].reverse().find(x => cons[x.id]);
  return { list: f, all, cons, avg: td ? tl / td * 100 : null, best: vals.length ? Math.min(...vals) : null, worst: vals.length ? Math.max(...vals) : null, last: lastC ? cons[lastC.id].c : null, liters, cost, avgPrice: liters ? costL / liters : null, lastPrice: [...f].reverse().find(x => x.price)?.price ?? null };
}
// Lo que cuenta como gasto en el taller (lo que salió gratis no cuenta)
const mCost = m => m.free ? 0 : (m.cost || 0);
function costs(c, from, to) {
  const inR = x => (!from || x.date >= from) && (!to || x.date <= to);
  const fuel = byCar(S.fuel, c.id).filter(inR).reduce((s, x) => s + (x.total || 0), 0);
  const maint = byCar(S.maint, c.id).filter(inR).reduce((s, x) => s + mCost(x), 0);
  return { fuel, maint, total: fuel + maint };
}
function kmRange(c, from, to) { const r = readings(c).filter(x => (!from || x.date >= from) && (!to || x.date <= to)); return r.length > 1 ? r[r.length - 1].km - r[0].km : 0; }
function costPerKm(c, from) { const r = readings(c).filter(x => !from || x.date >= from); if (r.length < 2) return null; const km = r[r.length - 1].km - r[0].km; if (km < 300) return null; return costs(c, r[0].date).total / km; }

/* ===================== Plan de mantenimiento ===================== */
const DEF_TYPES = [['oil', 'Aceite y filtro de aceite', 'oil'], ['airf', 'Filtro de aire', 'filter'], ['fuelf', 'Filtro de combustible', 'filter'], ['cabin', 'Filtro de habitáculo', 'filter'], ['timing', 'Correa de distribución y bomba de agua', 'belt'], ['aux', 'Correa de accesorios', 'belt'], ['spark', 'Bujías', 'spark'], ['glow', 'Calentadores', 'spark'], ['brakef', 'Líquido de frenos', 'drop'], ['pads', 'Pastillas de freno', 'brake'], ['discs', 'Discos de freno', 'brake'], ['coolant', 'Anticongelante', 'drop'], ['tires', 'Neumáticos', 'tire'], ['align', 'Alineación y equilibrado', 'tire'], ['battery', 'Batería', 'battery'], ['wipers', 'Escobillas', 'wiper'], ['ac', 'Aire acondicionado', 'snow'], ['gearoil', 'Aceite de la caja de cambios', 'oil'], ['clutch', 'Embrague', 'gear'], ['shocks', 'Amortiguadores', 'car'], ['bulbs', 'Lámparas', 'spark'], ['review', 'Revisión general', 'wrench'], ['repair', 'Reparación', 'wrench'], ['itv', 'ITV', 'doc'], ['insurance', 'Seguro', 'doc'], ['tax', 'Impuesto de circulación', 'doc'], ['wash', 'Lavado y limpieza', 'drop']].map(([key, name, ic]) => ({ id: 't_' + key, key, name, ic }));
const defaultTypes = () => DEF_TYPES.map(t => ({ ...t }));
const typeOf = id => (S ? S.types : DEF_TYPES).find(t => t.id === id);
const PLAN = [
  { key: 'oil', name: 'Aceite y filtro de aceite', ic: 'oil', km: 15000, m: 12 },
  { key: 'airf', name: 'Filtro de aire', ic: 'filter', km: 30000, m: 24 },
  { key: 'fuelf', name: 'Filtro de combustible', ic: 'filter', km: 30000, m: 24 },
  { key: 'cabin', name: 'Filtro de habitáculo', ic: 'filter', km: 15000, m: 12 },
  { key: 'timing', name: 'Correa de distribución y bomba de agua', ic: 'belt', km: 120000, m: 60 },
  { key: 'aux', name: 'Correa de accesorios', ic: 'belt', km: 60000, m: 48 },
  { key: 'spark', name: 'Bujías', ic: 'spark', km: 60000, m: 48, only: 'gas' },
  { key: 'brakef', name: 'Líquido de frenos', ic: 'drop', km: null, m: 24 },
  { key: 'pads', name: 'Pastillas de freno (revisar)', ic: 'brake', km: 30000, m: null },
  { key: 'discs', name: 'Discos de freno', ic: 'brake', km: 80000, m: null },
  { key: 'coolant', name: 'Anticongelante', ic: 'drop', km: 60000, m: 48 },
  { key: 'tires', name: 'Neumáticos: rotar y revisar', ic: 'tire', km: 10000, m: 12 },
  { key: 'battery', name: 'Batería (revisar)', ic: 'battery', km: null, m: 48 },
  { key: 'wipers', name: 'Escobillas', ic: 'wiper', km: null, m: 12 },
  { key: 'ac', name: 'Aire acondicionado', ic: 'snow', km: null, m: 24 },
  { key: 'gearoil', name: 'Aceite de la caja de cambios', ic: 'oil', km: 90000, m: null, off: true },
  { key: 'itv', name: 'ITV', ic: 'doc', km: null, m: 12, fixed: true },
  { key: 'insurance', name: 'Seguro', ic: 'doc', km: null, m: 12, fixed: true },
  { key: 'tax', name: 'Impuesto de circulación', ic: 'doc', km: null, m: 12, fixed: true }
];
const TASK_ICONS = [['oil', 'Aceite'], ['filter', 'Filtro'], ['belt', 'Correa'], ['brake', 'Frenos'], ['tire', 'Neumático'], ['drop', 'Líquido'], ['battery', 'Batería'], ['spark', 'Bujía'], ['wiper', 'Escobilla'], ['snow', 'Aire acond.'], ['doc', 'Papeles'], ['wrench', 'Otro']];
const PLAN_EXTRA = [{ key: 'review', name: 'Revisión general', ic: 'wrench', km: 20000, m: 12, off: true }];
const isDiesel = c => /di[eé]sel|gasoil|tdi|dci|hdi|crdi|cdti/i.test((c.fuel || '') + ' ' + (c.version || ''));
/* ITV turismos (España): exento hasta 4 años desde la matriculación, cada 2 años hasta los 10, después cada año */
const regOf = c => c.regDate || (c.year ? `${c.year}-07-01` : null);
const carAgeAt = (c, d) => { const r = regOf(c); return r ? diffDays(r, d) / 365.25 : null; };
const itvMonths = c => { const a = carAgeAt(c, today()); return a == null ? 12 : a < 4 ? 48 : a < 10 ? 24 : 12; };
function itvNext(c, last) {
  const reg = regOf(c);
  if (last) {
    const a = carAgeAt(c, last);
    if (reg && a != null && a < 4) return addMonths(reg, 48);
    let n = addMonths(last, a != null && a < 10 ? 24 : 12);
    if (reg && a != null && a < 10) { const ten = addMonths(reg, 120); if (n > ten) n = diffDays(last, ten) > 180 ? ten : addMonths(last, 12); }
    return n;
  }
  if (!reg) return null;
  let d = addMonths(reg, 48); const lim = addDays(today(), -1);
  while (d < lim) d = addMonths(d, carAgeAt(c, d) < 9.99 ? 24 : 12);
  return d;
}
function itvRule(c) {
  const a = carAgeAt(c, today());
  if (a == null) return 'Pon el año o la fecha de matriculación para calcular la ITV.';
  const y = Math.floor(a);
  return a < 4 ? `Tiene ${plural(y, 'año', 'años')}: no pasa ITV hasta cumplir 4.` : a < 10 ? `Tiene ${y} años: ITV cada 2 años hasta los 10.` : `Tiene ${y} años: ITV cada año.`;
}
const defAlerts = () => ({ days: [...((S && S.settings.alertDays) || [30, 7])], km: [...((S && S.settings.alertKm) || [1000])] });
const templates = c => [...PLAN, ...PLAN_EXTRA].filter(p => !c || !p.only || (p.only === 'gas' && !isDiesel(c)));
function taskFromTpl(c, p) {
  const d = isDiesel(c), km = p.key === 'fuelf' && !d ? 60000 : p.km, a = defAlerts();
  return { id: uid(), carId: c.id, key: p.key, name: p.name, ic: p.ic, typeId: DEF_TYPES.find(t => t.key === p.key)?.id || null, everyKm: km, everyMonths: p.key === 'itv' ? itvMonths(c) : (p.key === 'fuelf' && !d ? 48 : p.m), fixed: !!p.fixed, auto: p.key === 'itv' ? true : undefined, enabled: true, lastKm: null, lastDate: null, fixedDate: null, alerts: { days: a.days, km: km ? a.km : [] }, notes: '' };
}
// Rellena "la última vez" con el historial del taller si ya hay alguno de ese tipo
function fillFromHistory(t, src) {
  if (!t.typeId) return t;
  const m = (src || S).maint.filter(x => x.carId === t.carId && (x.types || []).includes(t.typeId)).sort((a, b) => a.date < b.date ? 1 : -1)[0];
  if (m) markDone(t, m.date, m.km);
  return t;
}
function defaultTasks(c) { return templates(c).filter(p => !p.off).map(p => taskFromTpl(c, p)); }
const CARCTX = {};
function markDone(t, date, km) {
  if (!t || (t.lastDate && date < t.lastDate)) return;
  t.lastDate = date; if (km != null) t.lastKm = km;
  if (t.key === 'itv' && t.auto !== false) { const c = (S && S.cars.find(x => x.id === t.carId)) || CARCTX[t.carId]; if (c) { t.fixedDate = itvNext(c, date); t.everyMonths = itvMonths(c); return; } }
  if (t.fixed) t.fixedDate = t.everyMonths ? addMonths(date, t.everyMonths) : null;
}
function taskInfo(t, ki) {
  const T = today(), al = t.alerts || defAlerts(), o = { t, level: 'nodata', pct: 0, kmLeft: null, daysLeft: null, dueDate: null, estDate: null, dueKm: null };
  const cur = ki.est; let pk = 0, pt = 0, has = false;
  if (t.everyKm && t.lastKm != null && cur != null) {
    has = true; o.dueKm = t.lastKm + t.everyKm; o.kmLeft = o.dueKm - cur; pk = (cur - t.lastKm) / t.everyKm;
    if (o.kmLeft > 0 && ki.rate > 0) o.estDate = addDays(T, Math.round(o.kmLeft / ki.rate)); else if (o.kmLeft <= 0) o.estDate = T;
  }
  if (t.key === 'itv' && !t.fixedDate && t.auto !== false) { const c = S.cars.find(x => x.id === t.carId); if (c) o.dueDate = itvNext(c, t.lastDate); }
  if (t.fixed && t.fixedDate) o.dueDate = t.fixedDate; else if (!t.fixed && t.everyMonths && t.lastDate) o.dueDate = addMonths(t.lastDate, t.everyMonths);
  if (o.dueDate) {
    has = true; o.daysLeft = diffDays(T, o.dueDate);
    const span = t.lastDate && !t.fixed ? diffDays(t.lastDate, o.dueDate) : Math.round((t.everyMonths || 12) * 30.44);
    pt = span > 0 ? 1 - o.daysLeft / span : 1;
  }
  if (has) {
    o.pct = clamp(Math.max(pk, pt), 0, 1);
    const over = (o.kmLeft != null && o.kmLeft <= 0) || (o.daysLeft != null && o.daysLeft < 0);
    const dHit = o.daysLeft == null ? null : al.days.filter(d => o.daysLeft <= d).sort((a, b) => a - b)[0];
    const kHit = o.kmLeft == null || !t.everyKm ? null : al.km.filter(k => o.kmLeft <= k).sort((a, b) => a - b)[0];
    o.level = over ? 'over' : (dHit != null || kHit != null) ? 'soon' : 'ok';
    o.hit = over ? 'over' : [dHit != null ? 'd' + dHit : '', kHit != null ? 'k' + kHit : ''].filter(Boolean).join('-');
    o.hitTxt = over ? '' : [dHit != null ? `alerta de ${plural(dHit, 'día', 'días')}` : '', kHit != null ? `alerta de ${fKm(kHit)}` : ''].filter(Boolean).join(' y ');
  }
  const ds = [o.dueDate, o.estDate].filter(Boolean).sort();
  o.when = ds[0] || null;
  return o;
}
const alertTxt = t => { const a = t.alerts || defAlerts(), p = []; if (a.days.length) p.push(a.days.slice().sort((x, y) => y - x).map(x => fN(x)).join(', ') + (a.days.length === 1 && a.days[0] === 1 ? ' día' : ' días')); if (a.km.length && t.everyKm) p.push(a.km.slice().sort((x, y) => y - x).map(x => fN(x)).join(', ') + ' km'); return p.length ? 'Alertas: ' + p.join(' y ') + ' antes' : 'Sin alertas previas'; };
const LV = { over: 0, soon: 1, ok: 2, nodata: 3 };
function tasksInfo(c) { const ki = kmInfo(c); return byCar(S.tasks, c.id).filter(t => t.enabled).map(t => taskInfo(t, ki)).sort((a, b) => LV[a.level] - LV[b.level] || ((a.when || '9999') < (b.when || '9999') ? -1 : 1)); }
function health(ti) { const w = ti.filter(x => x.level !== 'nodata'); if (!w.length) return null; return Math.round(100 * w.reduce((s, x) => s + (x.level === 'ok' ? 1 : x.level === 'soon' ? .6 : 0), 0) / w.length); }
const intervalText = t => {
  const p = [];
  if (t.everyKm) p.push(fKm(t.everyKm));
  if (t.everyMonths) p.push(plural(t.everyMonths, 'mes', 'meses'));
  if (t.fixed) return t.everyMonths ? `Fecha fija · se renueva cada ${plural(t.everyMonths, 'mes', 'meses')}` : 'Fecha fija';
  return p.length ? 'Cada ' + p.join(' o ') : 'Sin intervalo';
};

/* ===================== Logros ===================== */
function achievements() {
  let kmReg = 0; S.cars.forEach(c => { const r = readings(c); if (r.length > 1) kmReg += r[r.length - 1].km - r[0].km; });
  let best = Infinity; S.cars.forEach(c => { const f = fuelStats(c); if (f.best != null) best = Math.min(best, f.best); });
  const photos = S.cars.reduce((s, c) => s + (c.photos || []).length, 0);
  const green = S.cars.some(c => { const ti = tasksInfo(c); const w = ti.filter(x => x.level !== 'nodata'); return w.length >= 5 && w.every(x => x.level === 'ok'); });
  const st = new Set(S.fuel.map(f => (f.station || '').trim().toLowerCase()).filter(Boolean)).size;
  return [
    { n: 'Arranque', d: 'Añade tu primer coche', ic: 'car', v: S.cars.length, g: 1 },
    { n: 'Primer repostaje', d: 'Apunta un repostaje', ic: 'fuel', v: S.fuel.length, g: 1 },
    { n: 'Cliente fijo', d: '10 repostajes apuntados', ic: 'fuel', v: S.fuel.length, g: 10 },
    { n: 'Explorador', d: 'Reposta en 5 gasolineras distintas', ic: 'pin', v: st, g: 5 },
    { n: 'Manitas', d: '5 mantenimientos en el historial', ic: 'wrench', v: S.maint.length, g: 5 },
    { n: 'Papeles en regla', d: 'Guarda la foto de una factura', ic: 'doc', v: S.maint.filter(m => (m.photos || []).length).length, g: 1 },
    { n: 'Ruta fija', d: 'Añade un viaje habitual', ic: 'route', v: S.trips.length, g: 1 },
    { n: 'Diario de a bordo', d: 'Apunta 10 viajes en el diario', ic: 'map', v: S.log.length, g: 10 },
    { n: 'Cuentakilómetros', d: '10 lecturas de km a mano', ic: 'gauge', v: S.odo.length, g: 10 },
    { n: 'Mil y sumando', d: '1.000 km registrados', ic: 'road', v: kmReg, g: 1000 },
    { n: 'Kilómetro lanzado', d: '10.000 km registrados', ic: 'road', v: kmReg, g: 10000 },
    { n: 'Vuelta al mundo', d: '40.075 km registrados', ic: 'flag', v: kmReg, g: 40075 },
    { n: 'Pie ligero', d: 'Un depósito por debajo de 5 L/100 km', ic: 'drop', v: best < 5 ? 1 : 0, g: 1 },
    { n: 'Paparazzi', d: '5 fotos de tus coches', ic: 'cam', v: photos, g: 5 },
    { n: 'Todo en verde', d: 'Un coche con todos los avisos al día', ic: 'check', v: green ? 1 : 0, g: 1 },
    { n: 'Garaje completo', d: 'Tres coches en el garaje', ic: 'garage', v: S.cars.length, g: 3 }
  ].map(a => ({ ...a, done: a.v >= a.g, p: clamp(a.v / a.g, 0, 1) }));
}

/* ===================== Iconos y dibujos ===================== */
const ICONS = {
  home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  fuel: '<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16"/><path d="M3 21h13M7 7h5v4H7z"/><path d="M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2l-5.8 5.8a1.8 1.8 0 0 0 2.5 2.5l5.8-5.8a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.3-.3-2.4z"/>',
  road: '<path d="M5 21L9 3M19 21L15 3"/><path d="M12 5v2M12 11v2M12 17v2"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chart: '<path d="M3 21h18"/><path d="M6 17v-5M11 17V7M16 17v-8M20 17v-3"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4M10 17h4v4h-4zM8 21h8"/>',
  car: '<path d="M3 16v-3l2.2-5a2 2 0 0 1 1.8-1.2h10a2 2 0 0 1 1.8 1.2L21 13v3"/><path d="M3 13h18M9 16h6"/><circle cx="7" cy="16.5" r="2"/><circle cx="17" cy="16.5" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  cam: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  pin: '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  right: '<path d="M9 6l6 6-6 6"/>', left: '<path d="M15 6l-6 6 6 6"/>',
  oil: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>',
  drop: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/>',
  filter: '<path d="M4 4h16l-6 8v6l-4 2v-8z"/>',
  belt: '<circle cx="7" cy="12" r="2.5"/><circle cx="17" cy="12" r="2.5"/><path d="M7 8h10a4 4 0 0 1 0 8H7a4 4 0 0 1 0-8z"/>',
  brake: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/><path d="M16.5 3.5a10 10 0 0 1 4 4.5"/>',
  tire: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>',
  battery: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M7 7V5h3v2M14 7V5h3v2M7 13.5h4M15 11.5v4M13 13.5h4"/>',
  spark: '<path d="M13 2L5 13h6l-1 9 8-11h-6z"/>',
  wiper: '<path d="M3 18a13 13 0 0 1 18 0"/><path d="M12 18L7 8"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  garage: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8M7 17h10"/>',
  dot: '<circle cx="12" cy="12" r="3.5"/>',
  alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.5v.5"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h13l-2 4 2 4H5"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8"/>',
  report: '<path d="M6 3h12v18H6z"/><path d="M9 16v-3M12 16V9M15 16v-5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .4-7.98A6 6 0 0 0 6.3 9.3 4.6 4.6 0 0 0 7 18.5z"/>',
  euro: '<path d="M17 6.5a6.5 6.5 0 1 0 0 11"/><path d="M4 10h9M4 14h9"/>'
};
const I = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.dot}</svg>`;

let svgN = 0;
// Coche de perfil dibujado con el color de su pintura
function carSVG(c, cls = '') {
  const id = 'cs' + (++svgN), paint = safePaint(c.paint), hatch = c.body === 'hatch';
  const body = hatch
    ? 'M22 104Q22 88 46 85L122 77Q150 52 184 46L268 45Q314 48 364 76Q384 81 386 96L386 114Q386 124 376 124L30 124Q22 124 22 114Z'
    : 'M22 104Q22 88 46 85L122 77Q150 52 182 46L262 45Q296 48 322 73L366 78Q384 80 386 96L386 114Q386 124 376 124L30 124Q22 124 22 114Z';
  const win = hatch
    ? '<path d="M134 76Q156 56 186 51L228 50V76Z"/><path d="M234 50H266Q302 53 342 75L234 76Z"/>'
    : '<path d="M134 76Q156 56 184 51L226 50V76Z"/><path d="M232 50H258Q288 52 308 74L232 76Z"/>';
  const wheel = x => `<circle cx="${x}" cy="124" r="24" fill="#16191d"/><circle cx="${x}" cy="124" r="15.5" fill="#aeb8c0"/>` +
    [0, 72, 144, 216, 288].map(a => { const r = a * Math.PI / 180; return `<path d="M${(x + 4 * Math.cos(r)).toFixed(1)} ${(124 + 4 * Math.sin(r)).toFixed(1)}L${(x + 13.5 * Math.cos(r)).toFixed(1)} ${(124 + 13.5 * Math.sin(r)).toFixed(1)}" stroke="#6d7880" stroke-width="3.4" stroke-linecap="round"/>`; }).join('') +
    `<circle cx="${x}" cy="124" r="15.5" fill="url(#${id}s)"/><circle cx="${x}" cy="124" r="3.5" fill="#4b545b"/>`;
  return `<svg class="carsvg ${cls}" viewBox="0 0 408 156" role="img" aria-label="Dibujo del ${esc(carName(c))}">
<defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
<linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d6ebf3"/><stop offset="1" stop-color="#4f6876"/></linearGradient>
<clipPath id="${id}c"><path d="${body}"/></clipPath></defs>
<ellipse cx="204" cy="146" rx="192" ry="8" fill="#000" opacity=".25"/>
<path d="${body}" fill="${paint}"/>
<g clip-path="url(#${id}c)"><path d="M0 98H408V104H0z" fill="var(--or)" opacity=".95"/><rect width="408" height="156" fill="url(#${id}s)"/><circle cx="96" cy="122" r="29" fill="#0a0c0e"/><circle cx="312" cy="122" r="29" fill="#0a0c0e"/></g>
<g fill="url(#${id}g)">${win}</g>
<path d="M229 51V118M134 78H362" stroke="#000" stroke-opacity=".28" fill="none"/>
<rect x="196" y="84" width="17" height="3.5" rx="1.7" fill="#000" opacity=".35"/><rect x="292" y="84" width="17" height="3.5" rx="1.7" fill="#000" opacity=".35"/>
<path d="M25 91h16l-2.5 6.5H24z" fill="#fff8d8"/><path d="M377 83h9v11h-10z" fill="#e0362b"/>
${wheel(96)}${wheel(312)}</svg>`;
}
// Reloj de consumo (semicírculo con aguja)
function gaugeSVG(v, min, max) {
  const cx = 110, cy = 104, r = 88, a2 = a => Math.PI * (1 - a);
  const pt = (a, rr) => [(cx + rr * Math.cos(a2(a))).toFixed(1), (cy - rr * Math.sin(a2(a))).toFixed(1)];
  const va = v == null ? 0 : clamp((v - min) / (max - min), 0, 1);
  let ticks = '';
  const n = (max - min) * 2;
  for (let i = 0; i <= n; i++) { const a = i / n, maj = i % 2 === 0, [x1, y1] = pt(a, r - (maj ? 15 : 8)), [x2, y2] = pt(a, r - 2); ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${maj ? 2.4 : 1.3}" opacity="${maj ? .75 : .4}"/>`; }
  const [sx, sy] = pt(0, r + 6), [ex, ey] = pt(1, r + 6), [vx, vy] = pt(va, r + 6), [nx, ny] = pt(va, r - 22);
  return `<svg class="gauge" viewBox="0 0 220 116" aria-hidden="true">
<path d="M${sx} ${sy}A${r + 6} ${r + 6} 0 0 1 ${ex} ${ey}" stroke="var(--surf2)" stroke-width="7" fill="none" stroke-linecap="round"/>
${v == null ? '' : `<path d="M${sx} ${sy}A${r + 6} ${r + 6} 0 0 1 ${vx} ${vy}" stroke="var(--or)" stroke-width="7" fill="none" stroke-linecap="round"/>`}
<g color="var(--ink)">${ticks}</g>
${v == null ? '' : `<line x1="${cx}" y1="${cy}" x2="${nx}" y2="${ny}" stroke="var(--or)" stroke-width="4" stroke-linecap="round"/>`}
<circle cx="${cx}" cy="${cy}" r="8" fill="var(--ink)"/></svg>`;
}
function ringSVG(p) {
  const r = 52, c = 2 * Math.PI * r, col = p == null ? 'var(--line)' : p >= 80 ? 'var(--ok)' : p >= 50 ? 'var(--warn)' : 'var(--bad)';
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${r}" stroke="var(--surf2)" stroke-width="11" fill="none"/><circle cx="60" cy="60" r="${r}" stroke="${col}" stroke-width="11" fill="none" stroke-linecap="round" stroke-dasharray="${(c * (p || 0) / 100).toFixed(1)} ${c.toFixed(1)}"/></svg>`;
}
function odoHTML(n) {
  const s = String(Math.max(0, Math.round(n || 0))).padStart(6, '0');
  return `<div class="odo" role="img" aria-label="${esc(fKm(n))}">${[...s].map((d, i) => `<span class="dg${i === s.length - 1 ? ' last' : ''}"><span class="st" data-d="${d}">${'0123456789'.split('').map(x => `<i>${x}</i>`).join('')}</span></span>`).join('')}<span class="odo-u">km</span></div>`;
}
// Medalla de logro
function medalSVG(a, i) {
  const on = a.done, id = 'md' + i;
  return `<svg class="m" viewBox="0 0 80 80" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${on ? '#ffb070' : '#c9d2d8'}"/><stop offset="1" stop-color="${on ? '#d9480f' : '#8a969f'}"/></linearGradient></defs>
<path d="M26 4h10l6 18-10 4zM54 4H44l-6 18 10 4z" fill="${on ? '#1a7ca3' : '#8a969f'}"/>
<circle cx="40" cy="48" r="26" fill="url(#${id})"/><circle cx="40" cy="48" r="20" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-dasharray="3 3"/>
<g transform="translate(28 36)" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[a.ic]}</g></svg>`;
}

/* ===================== Fotos ===================== */
async function fileToPhoto(file, max = 1600, q = .8) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const sc = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * sc); cv.height = Math.round(img.naturalHeight * sc);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    const id = 'p' + uid(); await Store.put('photos', id, cv.toDataURL('image/jpeg', q)); return id;
  } finally { URL.revokeObjectURL(url); }
}
async function hydratePhotos(root = document) {
  for (const el of $$('img[data-photo]', root)) { if (el.src) continue; const v = await Store.get('photos', el.dataset.photo); if (v) el.src = v; else el.alt = 'Foto no disponible'; }
}

/* ===================== Datos de ejemplo ===================== */
function demoState() {
  const T = today(); let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const s = blank(); s.demo = true;
  const a3 = newCar({ brand: 'Seat', model: 'León', version: '1.6 TDI', year: 2016, regDate: '2016-03-15', engine: '1.6 TDI, 4 cilindros', cc: 1598, cv: 115, gearbox: 'Manual', color: 'Gris', paint: '#4a5058', tank: 50, tires: '205/55 R16', oil: '5W-30 (VW 507.00)', initKm: 161850, initDate: addDays(T, -170) });
  const tol = newCar({ brand: 'Volkswagen', model: 'Golf', version: '1.9 TDI', year: 2003, engine: '1.9 TDI, 4 cilindros', cc: 1896, cv: 100, gearbox: 'Manual', color: 'Rojo', paint: '#9b1c1f', tank: 55, initKm: 284900, initDate: addDays(T, -120) });
  const lag = newCar({ brand: 'Peugeot', model: '307', version: '1.6 HDi', year: 2005, engine: '1.6 HDi', cc: 1560, body: 'hatch', color: 'Azul', paint: '#2c4a7a', status: 'venta', initKm: 311400, initDate: addDays(T, -60), notes: 'En venta.' });
  s.cars = [a3, tol, lag]; s.activeCar = a3.id; s.cars.forEach(c => CARCTX[c.id] = c);
  s.cars.forEach(c => s.tasks.push(...defaultTasks(c)));
  const tk = (c, k) => s.tasks.find(t => t.carId === c.id && t.key === k);
  const ST = ['Repsol Av. de Madrid', 'Cepsa Ctra. Nacional', 'BP Polígono Sur', 'Ballenoil Centro', 'Plenoil Rotonda', 'Galp Avenida'];
  const sim = (c, days, rate, every, consB, consV, odoEvery) => {
    let km = c.initKm, need = 0; const dk = [km];
    for (let i = 1; i <= days; i++) {
      const d = addDays(c.initDate, i), inc = rate * (0.55 + rnd() * 0.9); km += inc; dk.push(Math.round(km)); need += inc * (consB + rnd() * consV) / 100;
      if (i % every === 0) {
        const full = i !== every * 6, liters = full ? need : Math.min(need * .5, 18); need -= liters;
        const price = round(1.419 + rnd() * .11, 3);
        s.fuel.push({ id: uid(), carId: c.id, date: d, km: Math.round(km), liters: round(liters, 2), price, total: round(liters * price, 2), station: ST[Math.floor(rnd() * ST.length)], full, range: full ? Math.round((c.tank || 50) / (consB + .3) * 100 * (.92 + rnd() * .1)) : null, notes: '' });
      } else if (odoEvery && (i % odoEvery === 9 || i === days - 3)) s.odo.push({ id: uid(), carId: c.id, date: d, km: Math.round(km), note: '' });
    }
    return dk;
  };
  const addM = (c, date, km, title, keys, cost, shop, notes) => { const m = { id: uid(), carId: c.id, date, km, title, types: keys.map(k => 't_' + k), cost, shop, notes, photos: [] }; s.maint.push(m); s.tasks.filter(t => t.carId === c.id && m.types.includes(t.typeId)).forEach(t => markDone(t, date, km)); };
  const k3 = sim(a3, 168, 34, 13, 4.8, .9, 20);
  addM(a3, '2023-05-10', 128400, 'Kit de distribución y bomba de agua', ['timing', 'aux', 'coolant'], 520, 'Talleres Hermanos Ruiz', 'Kit completo con bomba de agua y correa de accesorios. Anticongelante nuevo.');
  addM(a3, addDays(T, -272), 159700, 'ITV favorable', ['itv'], 41.5, 'Estación ITV', 'Sin defectos.');
  addM(a3, addDays(a3.initDate, 20), k3[20], 'Revisión: aceite y filtros', ['oil', 'airf', 'cabin', 'fuelf'], 214.6, 'Talleres Hermanos Ruiz', 'Aceite 5W-30 VW 507.00. Revisan frenos y luces, todo bien.');
  addM(a3, addDays(a3.initDate, 74), k3[74], 'Pastillas de freno delanteras', ['pads'], 89.9, 'Talleres Hermanos Ruiz', 'Pastillas nuevas. Discos al 70 %.');
  addM(a3, addDays(a3.initDate, 129), k3[129], 'Dos neumáticos delanteros', ['tires'], 196, 'Neumáticos Express', 'Michelin Primacy 4 205/55 R16, montaje y equilibrado incluidos.');
  Object.assign(tk(a3, 'brakef'), { lastDate: addDays(T, -712), alerts: { days: [30, 15], km: [] } });
  Object.assign(tk(a3, 'wipers'), { lastDate: addDays(T, -400) });
  Object.assign(tk(a3, 'insurance'), { fixedDate: addDays(T, 84) });
  Object.assign(tk(a3, 'tax'), { fixedDate: addDays(T, 141) });
  const kt = sim(tol, 118, 14, 31, 5.8, 1, 40);
  addM(tol, addDays(tol.initDate, 30), kt[30], 'Cambio de aceite y filtro', ['oil'], 95, 'Taller del barrio', 'Aceite 10W-40.');
  Object.assign(tk(tol, 'itv'), { fixedDate: addDays(T, 62) });
  const trip = (c, o) => s.trips.push({ id: uid(), carId: c.id, name: '', from: 'Mi casa', to: '', km: 0, round: true, freq: 'weekdays', days: [], times: 1, start: c.initDate, end: null, active: true, ...o });
  trip(a3, { name: 'Casa → Trabajo', to: 'Trabajo', km: 16, freq: 'days', days: [0, 1, 3, 4, 5] });
  trip(a3, { name: 'Compra y recados', to: 'Centro comercial', km: 6, freq: 'weekly', times: 2 });
  trip(a3, { name: 'Visita a la familia', to: 'Pueblo', km: 85, freq: 'monthly', times: 1 });
  trip(tol, { name: 'Ruta de fin de semana', to: 'Sierra', km: 40, freq: 'weekly', times: 1 });
  const lg = (c, dAgo, o) => s.log.push({ id: uid(), carId: c.id, date: addDays(T, -dAgo), from: 'Mi casa', to: '', km: 0, round: true, tplId: null, endKm: null, purpose: '', notes: '', ...o });
  const tpl = s.trips[0];
  [1, 2, 4, 5, 6, 8].forEach(d => lg(a3, d, { to: 'Trabajo', km: 16, tplId: tpl.id, purpose: 'Trabajo' }));
  lg(a3, 12, { to: 'Casa de los abuelos', km: 58, purpose: 'Familia', notes: 'Comida del domingo.' });
  lg(a3, 26, { to: 'Aranjuez', km: 34, purpose: 'Ocio' });
  lg(a3, 40, { to: 'Madrid', km: 72, purpose: 'Gestiones', notes: 'Cita en tráfico.' });
  s.reports = [{ id: uid(), name: 'Repostajes del último mes', type: 'fuel', period: '1m', car: 'active', q: '' }, { id: uid(), name: 'Repostajes en Galp', type: 'fuel', period: 'all', car: 'all', q: 'Galp' }, { id: uid(), name: 'Taller este año', type: 'maint', period: 'year', car: 'active', q: '' }];
  return s;
}

/* ===================== Alertas para notificaciones y calendario ===================== */
function dueAlerts() {
  const out = [];
  S.cars.filter(c => c.status !== 'vendido').forEach(c => tasksInfo(c).forEach(o => {
    if (o.level !== 'soon' && o.level !== 'over') return;
    const when = o.dueDate && o.daysLeft != null ? (o.daysLeft < 0 ? `venció el ${fDate(o.dueDate)}` : `toca ${relDays(o.daysLeft)} (${fDate(o.dueDate)})`) : '';
    const km = o.kmLeft != null ? (o.kmLeft > 0 ? `faltan ${fKm(o.kmLeft)}` : `te has pasado ${fKm(-o.kmLeft)}`) : '';
    out.push({ key: `${o.t.id}|${o.hit}|${o.dueDate || o.dueKm}`, tag: o.t.id, title: `${o.t.name} · ${carName(c)}`, body: [when, km].filter(Boolean).join(' · ') });
  }));
  return out;
}
function icsAvisos(cars) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi garaje//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const ds = s => s.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const tx = s => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
  cars.forEach(c => tasksInfo(c).forEach(o => {
    if (!o.when) return;
    const est = o.when === o.estDate && o.when !== o.dueDate;
    L.push('BEGIN:VEVENT', `UID:${o.t.id}@mi-garaje`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ds(o.when)}`, `DTEND;VALUE=DATE:${ds(addDays(o.when, 1))}`, `SUMMARY:${tx(`${o.t.name} · ${carName(c)}`)}`, `DESCRIPTION:${tx((est ? 'Fecha estimada por los km. ' : '') + intervalText(o.t))}`);
    (o.t.alerts || defAlerts()).days.forEach(d => L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${tx(o.t.name)}`, d > 0 ? `TRIGGER:-PT${d * 24 - 9}H` : 'TRIGGER:PT9H', 'END:VALARM'));
    L.push('END:VEVENT');
  }));
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}
