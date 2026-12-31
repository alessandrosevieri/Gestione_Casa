'use strict';
/* =====================================================================
   SPESE DI CASA - nessun dato personale e nessuna password in questo file.
   I dati stanno nel foglio Google di chi installa l'app e, in copia, sui
   telefoni collegati. Chi scarica questo codice ottiene un'app vuota.
   ===================================================================== */
const VERSIONE = '1.1';
const LS = { cfg: 'spese_v1_cfg', dati: 'spese_v1_dati', coda: 'spese_v1_coda', rif: 'spese_v1_rifiutate', q: 'spese_v1_filtri', loc: 'spese_v1_locale' };
const TAB = ['persone', 'voci', 'auto', 'mov'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const COL = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
const FV = { F: 'Fissa', V: 'Variabile' }, BN = { B: 'Buona', N: 'Non buona' };
const GRUPPI = ['Cibo', 'Salute', 'Formazione', 'Svago', 'Famiglia e affetti', 'Cura di sé', 'Casa e patrimonio', 'Bollette', 'Tasse', 'Assicurazioni e banca', 'Trasporti', 'Lavoro', 'Imprevisti'];
/* elenco generico di partenza: ognuno poi mette le proprie voci dall'app */
const VOCI_BASE = [
  ['Supermercato', '🛒', 1, 'V', 'B', 'Cibo'], ['Cene fuori', '🍕', 1, 'V', 'B', 'Svago'], ['Cose di casa', '🏠', 1, 'V', 'B', 'Casa e patrimonio'], ['Affitto o mutuo', '🔑', 1, 'F', 'B', 'Casa e patrimonio'],
  ['Vacanze', '🏖️', 1, 'V', 'B', 'Svago'], ['Divertimento', '🎭', 0, 'V', 'B', 'Svago'], ['Hobby', '🎨', 0, 'V', 'B', 'Svago'], ['Abbigliamento', '👕', 0, 'V', 'B', 'Cura di sé'], ['Bellezza', '💇', 0, 'V', 'B', 'Cura di sé'],
  ['Regali', '🎁', 0, 'V', 'B', 'Famiglia e affetti'], ['Beneficenza', '🤝', 0, 'V', 'B', 'Famiglia e affetti'], ['Figli e animali', '👨‍👧', 1, 'V', 'B', 'Famiglia e affetti'], ['Salute', '🩺', 0, 'V', 'B', 'Salute'], ['Libri e corsi', '📚', 0, 'V', 'B', 'Formazione'],
  ['Luce', '💡', 1, 'V', 'N', 'Bollette'], ['Gas', '🔥', 1, 'V', 'N', 'Bollette'], ['Acqua', '🚰', 1, 'F', 'N', 'Bollette'], ['Telefono e internet', '📶', 1, 'F', 'N', 'Bollette'], ['Rifiuti', '🗑️', 1, 'F', 'N', 'Tasse'], ['Tasse sulla casa', '🏛️', 1, 'F', 'N', 'Tasse'], ['Altre tasse', '🧾', 0, 'F', 'N', 'Tasse'],
  ['Assicurazioni', '🛡️', 0, 'F', 'N', 'Assicurazioni e banca'], ['Banca', '🏦', 0, 'F', 'N', 'Assicurazioni e banca'], ['Carburante', '⛽', 0, 'V', 'N', 'Trasporti', 1], ['Trasporti', '🚗', 0, 'V', 'N', 'Trasporti'], ['Spese di lavoro', '💼', 0, 'V', 'N', 'Lavoro'], ['Riparazioni in casa', '🔧', 1, 'V', 'N', 'Imprevisti']];

/* ---------------------------------------------------------------- stato */
let cfg = { url: '', k: '', io: '', rev: '', ultima: '', errore: '', locale: false, ricerche: [] };
let S = vuoto(), coda = [], rifiutate = [], adm = '', telefoni = {};
let Q = { per: 'anno', off: 0, da: '', a: '', persone: [], voci: [], nat: '', fis: '', div: '', gruppo: '', txt: '', min: '', max: '', base: 'paga', serie: 'nat', pr: 'voce', pc: 'mese', cosa: 'S' };
let tab = 'nuova', F = null, E = null, mostra = 60, cestino = false, conto = '', cache = null, W = null;
function vuoto() { return { persone: [], voci: [], auto: [], mov: [] }; }
function leggi(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('Memoria del browser piena: sincronizza e avvisa l\'amministratore'); return false; } }
const salvaCfg = () => scrivi(LS.cfg, cfg);
function salva() { scrivi(LS.coda, coda); scrivi(LS.rif, rifiutate); scrivi(LS.dati, S); cache = null; }
const sceltaAuto = () => cfg.locale || cfg.ver >= 2;   // serve la versione aggiornata di Codice.gs
const autoDi = m => m.w || m.p;                        // senza indicazione, e' l'auto di chi ha pagato
const isAdm = () => cfg.locale || !!adm;
const collegato = () => cfg.locale || (cfg.url && cfg.k);

/* ------------------------------------------------------------ utilita' */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cent = a => Math.round((Number(a) || 0) * 100);
const eur = c => (c / 100).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: 'always' }) + ' €';
const eur0 = c => Math.round(c / 100).toLocaleString('it-IT', { useGrouping: 'always' }) + ' €';
const nu = (n, d) => Number(n).toLocaleString('it-IT', { maximumFractionDigits: d ?? 1, useGrouping: 'always' });
const pct = (a, b) => b ? Math.round(1000 * a / b) / 10 : 0;
const z2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
const oggi = () => iso(new Date());
const gg = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
const mm = ym => `${MESI[+ym.slice(5, 7) - 1].slice(0, 3)} ${ym.slice(2, 4)}`;
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const nvoce = s => norm(s).replace(/\(.*?(\)|$)/g, '').replace(/^\d+[.)\s]+/, '').replace(/[^a-z0-9]+/g, ' ').trim();
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
function numero(s) {           // "1.234,56"  "12,5"  "12.50"  "€ 7"
  if (typeof s === 'number') return s;
  s = String(s ?? '').replace(/[^\d.,\-]/g, ''); if (!/\d/.test(s)) return NaN;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return Number(s);
}
const chiaro = n => String(n ?? '').replace('.', ',');
let tT = null;
function toast(m, az) {
  const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${az ? `<button data-a="${az[1]}" data-x="${esc(az[2])}">${esc(az[0])}</button>` : ''}`; t.hidden = false;
  clearTimeout(tT); tT = setTimeout(() => { t.hidden = true; }, az ? 8000 : 3500);
}

/* --------------------------------------------------- indici e calcoli */
function I() {
  if (cache) return cache;
  const P = {}, V = {}, ids = new Set();
  S.persone.forEach(p => P[p.id] = p); S.voci.forEach(v => V[v.id] = v);
  S.mov.forEach(m => ids.add(m.id));
  const tutti = S.mov.concat(coda.filter(m => !ids.has(m.id)).map(m => Object.assign({ _attesa: 1 }, m)));
  coda.forEach(m => ids.add(m.id));
  const vivi = tutti.filter(m => !m.x).sort((a, b) => b.d.localeCompare(a.d) || String(b.c || '9').localeCompare(String(a.c || '9')) || b.id.localeCompare(a.id));
  const usi = {}; vivi.forEach(m => { if (m.v) usi[m.v] = (usi[m.v] || 0) + 1; });
  cache = { P, V, ids, vivi, usi, canc: tutti.filter(m => m.x) };
  return cache;
}
const pn = id => (I().P[id] || {}).nome || '—';
const vo = id => I().V[id] || { nome: '—', icona: '❔', gruppo: '' };
const perOrd = (a, b) => (a.ordine || 0) - (b.ordine || 0) || a.nome.localeCompare(b.nome, 'it');
const persone = () => S.persone.filter(p => p.attiva).sort(perOrd);
const dividono = () => persone().filter(p => p.divide);
const colP = id => COL[S.persone.slice().sort(perOrd).findIndex(p => p.id === id) % 8] || COL[0];
const parti = m => String(m.s || '').split(',').filter(Boolean);
const divisa = m => { const s = parti(m); return !(s.length === 1 && s[0] === m.p); };
/** Quote in centesimi: parti uguali; il centesimo che avanza resta a chi ha pagato. */
function quote(m) {
  const c = cent(m.a), s = parti(m), o = {}; if (!s.length) return { [m.p]: c };
  const seg = c < 0 ? -1 : 1, t = Math.abs(c), base = Math.floor(t / s.length); let r = t - base * s.length;
  s.slice().sort((a, b) => (b === m.p) - (a === m.p) || a.localeCompare(b)).forEach(p => { o[p] = seg * (base + (r > 0 ? 1 : 0)); r--; });
  return o;
}
/** Quote esatte (anche mezzi centesimi) per le somme: cosi' gli arrotondamenti non si accumulano in anni di spese. */
function esatte(m) { const s = parti(m), o = {}; if (!s.length) o[m.p] = cent(m.a); s.forEach(p => { o[p] = cent(m.a) / s.length; }); return o; }
const intero = c => Math.sign(c) * Math.round(Math.abs(c) + 1e-6);
/** Effetto di un movimento sul saldo di ciascuno: positivo = deve ricevere. */
function effetto(m) {
  const o = {}, add = (p, c) => o[p] = (o[p] || 0) + c;
  if (m.t === 'S') { if (divisa(m)) { add(m.p, cent(m.a)); const q = esatte(m); for (const p in q) add(p, -q[p]); } }
  else { const c = m.t === 'R' ? cent(m.a) : -cent(m.a); add(m.p, c); add(m.q, -c); }   // R: chi rende recupera; I: chi deve parte sotto
  return o;
}
function saldi() { const o = {}; S.persone.forEach(p => o[p.id] = 0); I().vivi.forEach(m => { const e = effetto(m); for (const p in e) o[p] = (o[p] || 0) + e[p]; }); for (const p in o) o[p] = intero(o[p]); return o; }
function chiDeve(sal) {        // il minor numero di pagamenti che azzera tutto
  const d = [], c = []; for (const p in sal) { const v = intero(sal[p]); if (v < 0) d.push([p, -v]); else if (v > 0) c.push([p, v]); }
  d.sort((a, b) => b[1] - a[1]); c.sort((a, b) => b[1] - a[1]); const out = [];
  while (d.length && c.length) { const x = Math.min(d[0][1], c[0][1]); out.push({ da: d[0][0], a: c[0][0], c: x }); if (!(d[0][1] -= x)) d.shift(); if (!(c[0][1] -= x)) c.shift(); }
  return out;
}

/* ------------------------------------------------------ interrogazioni */
function periodo(q) {
  const n = new Date(), t = oggi(); let da, a, lab, prec = null;
  if (q.per === 'mese') {
    const d = new Date(n.getFullYear(), n.getMonth() + q.off, 1); da = iso(d); a = iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); lab = MESI[d.getMonth()] + ' ' + d.getFullYear();
    const pf = new Date(d.getFullYear(), d.getMonth(), 0); prec = { da: iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), a: iso(pf), lab: 'mese prima' };
    if (q.off === 0) { prec.a = iso(new Date(pf.getFullYear(), pf.getMonth(), Math.min(n.getDate(), pf.getDate()))); prec.lab = 'stesso giorno del mese prima'; }
  } else if (q.per === 'anno') {
    const y = n.getFullYear() + q.off; da = y + '-01-01'; a = y + '-12-31'; lab = String(y); prec = { da: (y - 1) + '-01-01', a: (y - 1) + (q.off === 0 ? t.slice(4) : '-12-31'), lab: q.off === 0 ? 'stesso giorno del ' + (y - 1) : String(y - 1) };
  } else if (q.per === '12') {
    da = iso(new Date(n.getFullYear(), n.getMonth() - 11, 1)); a = iso(new Date(n.getFullYear(), n.getMonth() + 1, 0)); lab = 'ultimi 12 mesi'; prec = { da: iso(new Date(n.getFullYear(), n.getMonth() - 23, 1)), a: iso(new Date(n.getFullYear() - 1, n.getMonth(), Math.min(n.getDate(), 28))), lab: '12 mesi prima' };
  } else if (q.per === 'date') { da = q.da || '1900-01-01'; a = q.a || '2100-12-31'; lab = (q.da ? 'dal ' + gg(q.da) : 'dall\'inizio') + (q.a ? ' al ' + gg(q.a) : ' a oggi');
  } else { da = '1900-01-01'; a = '2100-12-31'; lab = 'tutto il periodo'; }
  return { da, a, lab, prec };
}
function filtra(q, p) {
  p = p || periodo(q); const txt = norm(q.txt), min = numero(q.min), max = numero(q.max), ps = new Set(q.persone), vs = new Set(q.voci), out = [];
  I().vivi.forEach(m => {
    if (m.t !== 'S' || m.d < p.da || m.d > p.a) return;
    if (vs.size && !vs.has(m.v)) return;
    if (q.nat && m.b !== q.nat) return; if (q.fis && m.f !== q.fis) return;
    if (q.div && (q.div === 'D') !== divisa(m)) return;
    const v = vo(m.v); if (q.gruppo && v.gruppo !== q.gruppo) return;
    if (!isNaN(min) && m.a < min) return; if (!isNaN(max) && m.a > max) return;
    if (txt && !norm(v.nome + ' ' + (m.n || '') + ' ' + pn(m.p)).includes(txt)) return;
    let c = cent(m.a), per = { [m.p]: c };
    if (q.base === 'quota') per = esatte(m);
    if (ps.size) { c = 0; for (const k in per) if (ps.has(k)) c += per[k]; else delete per[k]; if (!Object.keys(per).length) return; }
    out.push({ m, c, per });
  });
  return out;
}
/** Mesi di calendario coperti: dal primo dato del periodo fino a oggi (o all'ultimo dato se successivo). */
function mesi(p) {
  const v = I().vivi.filter(m => m.t === 'S'); if (!v.length) return [];
  const primo = v[v.length - 1].d, ult = v[0].d; let da = p.da > primo ? p.da : primo, fin = oggi() > ult ? oggi() : ult, a = p.a < fin ? p.a : fin;
  const out = []; if (da > a) return out; let y = +da.slice(0, 4), m = +da.slice(5, 7);
  for (;;) { const k = `${y}-${z2(m)}`; if (k > a.slice(0, 7)) break; out.push(k); if (++m > 12) { m = 1; y++; } if (out.length > 1200) break; }
  return out;
}
const somma = r => r.reduce((t, x) => t + x.c, 0);
function gruppi(r, f) { const o = new Map(); r.forEach(x => { f(x).forEach(([k, c]) => { const g = o.get(k) || { k, c: 0, n: 0 }; g.c += c; g.n++; o.set(k, g); }); }); return [...o.values()].sort((a, b) => b.c - a.c); }
const DIM = {
  voce: ['Voce', x => [[x.m.v, x.c]], k => vo(k).nome], gruppo: ['Gruppo', x => [[vo(x.m.v).gruppo || 'Senza gruppo', x.c]], k => k],
  persona: ['Persona', x => Object.entries(x.per), k => pn(k)], nat: ['Buona / non buona', x => [[x.m.b, x.c]], k => BN[k]], fis: ['Fissa / variabile', x => [[x.m.f, x.c]], k => FV[k]],
  div: ['Divisa / personale', x => [[divisa(x.m) ? 'D' : 'P', x.c]], k => k === 'D' ? 'Divisa' : 'Personale'],
  mese: ['Mese', x => [[x.m.d.slice(0, 7), x.c]], k => mm(k)], anno: ['Anno', x => [[x.m.d.slice(0, 4), x.c]], k => k]
};

/* ----------------------------------------------------- sincronizzazione */
let inCorso = false, timer = null;
async function chiama(b, ms) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms || 60000); let r, j;
  try { r = await fetch(cfg.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ k: cfg.k, adm }, b)), signal: c.signal }); }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'tempo scaduto' : 'foglio non raggiungibile: controlla la connessione'); } finally { clearTimeout(t); }
  try { j = await r.json(); } catch (e) { throw new Error('risposta non valida: controlla l\'indirizzo e che l\'accesso sia "Chiunque"'); }
  if (!j.ok) { if (j.codice === 'ADMIN') { adm = ''; disegna(); } const e = new Error(j.errore || 'errore'); e.codice = j.codice; throw e; }
  return j;
}
function ricevi(j) {
  if (j.dati) { S = pulisciDati(j.dati); cache = null; }
  if (j.dati) cfg.ver = j.ver || 1; if (j.rev) cfg.rev = j.rev; if (j.io) cfg.io = j.io; if (j.telefoni) telefoni = j.telefoni;
}
function pulisciDati(d) {
  const s = vuoto(); TAB.forEach(t => (Array.isArray(d && d[t]) ? d[t] : []).forEach(r => {
    if (!r || !/^[A-Za-z0-9_-]{2,60}$/.test(String(r.id))) return; const o = Object.assign({}, r); o.id = String(o.id);
    ['nome', 'v', 'p', 'q', 'w', 's', 'd', 'n', 't', 'f', 'b', 'gruppo', 'dal', 'al'].forEach(k => { if (k in o) o[k] = String(o[k]); });
    if (t === 'mov' && !/^\d{4}-\d{2}-\d{2}$/.test(o.d || '')) return; if (t === 'mov' || t === 'auto') o.a = Number(o.a) || 0;
    if ((t === 'persone' || t === 'voci') && !o.nome) o.nome = '?'; s[t].push(o);
  })); return s;
}
async function sync(man) {
  if (cfg.locale) { generaAuto(); if (man) toast('Stai usando l\'app solo su questo dispositivo'); return; }
  if (!cfg.url || !cfg.k || inCorso) return;
  inCorso = true; clearTimeout(timer); stato(); const invio = coda.slice(0, 500); let ancora = false;
  try {
    const j = await chiama({ azione: 'sync', ops: invio, rev: man ? '' : cfg.rev });
    const via = new Set(invio.map(m => m.id)); coda = coda.filter(m => !via.has(m.id));
    (j.rifiutati || []).forEach(r => { const m = invio.find(x => x.id === r.id); if (m && m.o !== 'auto') rifiutate.push(Object.assign({}, m, { _perche: r.perche })); });
    ricevi(j); cfg.errore = ''; cfg.ultima = new Date().toISOString(); ancora = coda.length > 0; salva(); salvaCfg();
    if (generaAuto()) ancora = true;
    if (!j.uguale) disegna(); if (man) toast('Aggiornato');
  } catch (e) { cfg.errore = e.message; salvaCfg(); if (!S.persone.length) disegna(); if (man) toast('Non riuscito: ' + e.message); }
  finally { inCorso = false; stato(); if (ancora && !cfg.errore) programma(300); }
}
function programma(ms) { stato(); if (cfg.locale || !cfg.url) return; clearTimeout(timer); timer = setTimeout(() => sync(false), ms); }
/** Spese automatiche (mutuo, abbonamenti...): il codice contiene il mese, quindi due telefoni non le duplicano mai. */
function generaAuto() {
  const ids = I().ids, t = oggi(), nuove = [];
  S.auto.filter(r => r.attiva).forEach(r => {
    let y = +r.dal.slice(0, 4), m = +r.dal.slice(5, 7);
    for (let i = 0; i < 600; i++) {
      const ym = `${y}-${z2(m)}`, d = `${ym}-${z2(r.giorno || 1)}`; if (d > t || (r.al && ym > r.al)) break;
      const id = `r_${r.id}_${y}${z2(m)}`; if (!ids.has(id)) nuove.push({ id, t: 'S', d, p: r.p, v: r.v, a: r.a, s: r.s, f: r.f, b: r.b, n: r.n || '', o: 'auto' });
      if (++m > 12) { m = 1; y++; }
    }
  });
  if (!nuove.length) return false;
  aggiungi(nuove); disegna(); return true;
}
function aggiungi(ms) {
  if (cfg.locale) S.mov.push(...ms.map(m => Object.assign({ c: new Date().toISOString(), u: cfg.io }, m))); else coda.push(...ms);
  salva();
}
/** Modifiche da amministratore: sempre in diretta col foglio (o sul dispositivo, se non collegato). */
async function modifica(ops, dopo, avanzamento) {
  if (!isAdm()) { chiediPassword(); return false; }
  if (cfg.locale) { applicaLocale(ops); salva(); disegna(); if (dopo) toast(dopo); return true; }
  try {
    const rif = [];
    for (let i = 0; i < ops.length; i += 400) {
      const ult = i + 400 >= ops.length; if (avanzamento) avanzamento(Math.min(i + 400, ops.length), ops.length);
      const j = await chiama({ azione: 'modifica', ops: ops.slice(i, i + 400), breve: ult ? 0 : 1 }, 180000); rif.push(...(j.rifiutati || [])); if (ult) ricevi(j);
    }
    salva(); salvaCfg(); disegna();
    if (rif.length) { toast(`${rif.length} non accettate: ${rif[0].perche}`); return ops.length > rif.length; }
    if (dopo) toast(dopo); return true;
  } catch (e) { if (e.codice === 'ADMIN') { toast('Sessione scaduta: riscrivi la password'); chiediPassword(); } else toast('Non riuscito: ' + e.message); return false; }
}
function applicaLocale(ops) {
  ops.forEach(o => {
    const arr = S[o.t], i = arr.findIndex(x => x.id === o.r.id);
    if (o.a === 'togliImportazione') S.mov = S.mov.filter(m => m.o !== o.r.o);
    else if (o.a === 'togli') { if (o.t === 'auto' || !S.mov.concat(S.auto).some(m => m.v === o.r.id || m.p === o.r.id || m.q === o.r.id || parti(m).includes(o.r.id))) arr.splice(i, 1); }
    else if (i < 0) arr.push(Object.assign(o.t === 'mov' ? { c: new Date().toISOString(), u: cfg.io } : {}, o.r));
    else if (o.a === 'salva') arr[i] = Object.assign({}, arr[i], o.r);
  }); cache = null;
}

/* -------------------------------------------------------------- disegno */
const NAV = [['nuova', 'Aggiungi', 'M12 5v14M5 12h14'], ['elenco', 'Elenco', 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01'], ['analisi', 'Analisi', 'M5 20V11M12 20V4M19 20v-6'], ['debiti', 'Debiti', 'M4 8h14l-3-3M20 16H6l3 3'], ['altro', 'Altro', 'M5 12h.01M12 12h.01M19 12h.01']];
function vai(t) { tab = t; mostra = 60; disegna(); window.scrollTo(0, 0); }
function disegna() {
  const ok = collegato() && S.persone.length && cfg.io; stato();
  $('#nav').hidden = !ok; $('#admbar').hidden = !adm;
  $('#chi').textContent = ok ? `Ciao ${pn(cfg.io)}` + (cfg.locale ? ' · solo su questo dispositivo' : '') : 'Gestione condivisa';
  ['benvenuto', 'nuova', 'elenco', 'analisi', 'debiti', 'altro'].forEach(t => { $('#t-' + t).hidden = ok ? t !== tab : t !== 'benvenuto'; });
  if (!ok) return benvenuto();
  $('#nav').innerHTML = NAV.map(([k, l, d]) => `<button class="${tab === k ? 'on' : ''}" data-a="vai" data-x="${k}" ${tab === k ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" ${k === 'altro' ? 'style="stroke-width:3.5"' : ''}><path d="${d}"/></svg>${l}</button>`).join('');
  const att = document.activeElement, scrive = att && /INPUT|TEXTAREA|SELECT/.test(att.tagName) && att.closest('#t-' + tab);
  if (tab === 'nuova') { avvisi(); if (!scrive || !F) modulo('F'); }
  if (tab === 'elenco' || tab === 'analisi') { if (!scrive) barra(); risultati(); }
  if (tab === 'debiti') debiti();
  if (tab === 'altro' && !scrive) altro();
}
function stato() {
  let d = '', t = ''; $('#sinc').hidden = !collegato();
  if (cfg.locale) t = 'Solo locale'; else if (inCorso) { d = 'wait'; t = 'Aggiorno…'; }
  else if (cfg.errore) { d = 'err'; t = (navigator.onLine === false ? 'Senza rete' : 'Non aggiornato') + (coda.length ? ` · ${coda.length} da inviare` : ''); }
  else if (coda.length) { d = 'wait'; t = coda.length + ' da inviare'; } else { d = 'ok'; t = cfg.ultima ? 'Aggiornato ' + new Date(cfg.ultima).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) : 'Collegato'; }
  $('#sinc').innerHTML = `<span class="dot ${d}"></span>${t}`;
}
function avvisi() {
  let h = '';
  if (cfg.errore && !cfg.locale) h += `<div class="note warn">Non riesco ad aggiornare (${esc(cfg.errore)}). Puoi continuare: le spese partiranno appena possibile.</div>`;
  rifiutate.forEach((m, i) => { h += `<div class="note bad">Non accettata dal foglio: ${esc(m.v ? vo(m.v).nome : 'pagamento')} ${eur(cent(m.a))} del ${gg(m.d)} (${esc(m._perche)}). <button class="link" data-a="riprendi" data-x="${i}">Correggi e reinvia</button> · <button class="link" data-a="scarta" data-x="${i}">Elimina</button></div>`; });
  $('#avvisi').innerHTML = h;
}

/* ------------------------------------------------------ primo avvio */
function benvenuto() {
  const el = $('#t-benvenuto'); let h = '';
  if (collegato() || adm) {
    if (!S.persone.length && !isAdm()) {
      h = `<div class="card stack"><h2>Collegamento in corso</h2><p class="small muted">${cfg.errore ? 'Non riesco a leggere i dati: ' + esc(cfg.errore) + '.' : 'Sto leggendo i dati dal foglio…'}</p><button class="btn p b" data-a="sync">Riprova</button><button class="btn g b" data-a="scollega">Usa un altro invito</button></div>`;
    } else if (!S.persone.length) {
      const prima = leggi(LS.loc, null);
      h = `<div class="card stack"><h2>Prima configurazione</h2><p class="small muted">Hai un file con persone, voci e spese già pronte? Caricalo: resta nel tuo foglio, non finisce su GitHub.</p>
        <label class="btn p b">Carica il file dei dati iniziali<input type="file" accept=".json,application/json" hidden data-c="caricaFile"></label><div id="avanz" class="small muted"></div>
        ${prima ? `<button class="btn b" data-a="caricaPrima">Usa i dati che avevi su questo dispositivo (${prima.mov.length} movimenti)</button>` : ''}</div>
        <div class="card stack"><h2>Oppure parti da zero</h2><div><label class="f" for="w-nomi">Nomi delle persone, separati da virgola</label><input id="w-nomi" placeholder="Es. Anna, Marco"></div><p class="small muted">Trovi già un elenco di voci comuni, che poi puoi cambiare.</p><button class="btn b" data-a="iniziaVuoto">Comincia</button></div>`;
    } else h = `<div class="card stack"><h2>Chi usa questo dispositivo?</h2><div class="stack">${persone().map(p => `<button class="btn b" data-a="sonoIo" data-x="${p.id}">${esc(p.nome)}</button>`).join('')}</div></div>`;
  } else h = `<div class="card stack"><h2>Ho ricevuto un invito</h2><p class="small muted">Incolla il link che ti ha mandato l'amministratore.</p><input id="w-inv" placeholder="https://…#invito=…" autocomplete="off"><button class="btn p b" data-a="usaInvito">Collegati</button></div>
    <div class="card stack"><h2>Sono l'amministratore</h2><div><label class="f" for="w-url">Indirizzo dello script (finisce con /exec)</label><input id="w-url" type="url" autocomplete="off" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(cfg.url)}"></div><div><label class="f" for="w-pw">Password amministratore</label><input id="w-pw" type="password" autocomplete="current-password"></div><button class="btn p b" data-a="collega">Entra</button></div>
    <div class="card stack"><h2>Voglio solo provarla</h2><p class="small muted">Funziona tutto, ma i dati restano su questo dispositivo.</p><div class="g2"><button class="btn" data-a="prova" data-x="1">Con dati di esempio</button><button class="btn" data-a="prova" data-x="">Vuota</button></div></div>`;
  el.innerHTML = h;
}
const opInizio = d => ['persone', 'voci', 'auto', 'mov'].flatMap(t => (d[t] || []).map(r => ({ a: 'salva', t, r })));
function vociBase() { return VOCI_BASE.map((v, i) => ({ id: 'v' + z2(i + 1), nome: v[0], icona: v[1], divide: !!v[2], fissa: v[3], natura: v[4], gruppo: v[5], carb: !!v[6], ordine: i + 1, attiva: true, desc: '' })); }
async function caricaDati(d) {
  const p = pulisciDati(d), el = () => $('#avanz') || $('#w-av');
  const ok = await modifica(opInizio(p), `Caricati ${p.mov.length} movimenti, ${p.voci.length} voci e ${p.persone.length} persone`, (a, b) => { if (el()) el().textContent = `Carico ${a} di ${b}…`; });
  if (ok) { generaAuto(); disegna(); if (coda.length) programma(500); } return ok;
}
function leggiInvito(txt) {
  const m = /invito=([A-Za-z0-9_-]+)/.exec(txt || ''); if (!m) return null;
  try { const o = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); return /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(o.u) && /^[a-f0-9]{40,80}$/.test(o.k) ? o : null; } catch (e) { return null; }
}
async function usaInvito(txt) {
  const o = leggiInvito(txt); if (!o) { toast('Link di invito non valido o incompleto'); return; }
  if (cfg.k && cfg.k !== o.k && !confirm('Questo dispositivo è già collegato. Sostituire il collegamento?')) return;
  if (cfg.locale && (S.mov.length || S.persone.length)) scrivi(LS.loc, S);
  Object.assign(cfg, { url: o.u, k: o.k, io: '', rev: '', locale: false, errore: '' }); S = vuoto(); coda = []; rifiutate = []; F = null; salva(); salvaCfg(); await sync(true); disegna();
}
function demo() {
  const P = [['p1', 'Anna'], ['p2', 'Marco']].map(([id, nome], i) => ({ id, nome, divide: true, attiva: true, ordine: i + 1 })), V = vociBase(), mov = []; let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const piano = [[0, 5, 25, 95], [1, 2, 25, 70], [2, 1, 10, 120], [5, 3, 8, 45], [7, 1, 20, 90], [12, .5, 30, 140], [13, .5, 10, 60], [14, .5, 60, 120], [15, .5, 50, 190], [17, 1, 28, 29], [23, 2, 40, 75], [11, 1, 20, 160], [9, .4, 15, 60], [21, .1, 300, 520], [4, .15, 400, 1100]];
  const n = new Date(), fine = oggi();
  for (let k = 15; k >= 0; k--) { const b = new Date(n.getFullYear(), n.getMonth() - k, 1); piano.forEach(([i, f, lo, hi]) => { let q = Math.floor(f) + (rnd() < f % 1 ? 1 : 0); while (q--) { const d = iso(new Date(b.getFullYear(), b.getMonth(), 1 + Math.floor(rnd() * 28))), v = V[i], p = rnd() < .55 ? 'p1' : 'p2', a = Math.round((lo + rnd() * (hi - lo)) * 100) / 100; if (d <= fine) mov.push({ id: 'd' + mov.length + 'x', t: 'S', d, p, v: v.id, a, s: v.divide ? 'p1,p2' : p, f: v.fissa, b: v.natura, n: '' }); } }); if (k % 5 === 2) mov.push({ id: 'd' + mov.length + 'x', t: 'R', d: iso(b), p: 'p2', q: 'p1', a: 150, n: '' }); }
  return { persone: P, voci: V, auto: [{ id: 'a1', v: 'v04', p: 'p1', a: 620, s: 'p1,p2', f: 'F', b: 'B', giorno: 5, dal: iso(new Date(n.getFullYear(), n.getMonth() - 15, 1)).slice(0, 7), al: '', n: '', attiva: true }], mov };
}

/* ----------------------------------------------- modulo di inserimento */
function nuovoF(o) { return Object.assign({ t: 'S', id: '', a: '', v: '', p: cfg.io, q: '', split: false, s: dividono().map(p => p.id), d: oggi(), n: '', f: 'V', b: 'B', l: '', k: '', w: '', neg: false, cerca: '' }, o || {}); }
const forma = w => w === 'E' ? E : F;
function modulo(w) {
  if (w === 'F' && !F) F = nuovoF(); const x = forma(w), el = w === 'E' ? $('#formE') : $('#formF'); if (!el) return;
  const seg = x.t !== 'I' ? `<div class="seg"><button class="${x.t === 'S' ? 'on' : ''}" data-a="ft" data-x="S">Spesa</button><button class="${x.t === 'R' ? 'on' : ''}" data-a="ft" data-x="R">Soldi da rendere</button></div>` : '';
  const chi = (campo, sel, no) => `<div class="chips">${S.persone.filter(p => p.attiva || p.id === sel).sort(perOrd).filter(p => p.id !== no).map(p => `<button class="chip ${p.id === sel ? 'on' : ''}" aria-pressed="${p.id === sel}" data-a="fc" data-x="${campo}|${p.id}">${esc(p.nome)}</button>`).join('')}</div>`;
  const imp = `<div><label class="f" for="${w}a">Importo in euro</label><input class="imp" id="${w}a" data-i="a" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(x.a)}"></div>`;
  const data = `<div class="g2"><div><label class="f" for="${w}d">Data</label><input type="date" id="${w}d" data-i="d" value="${x.d}"></div><div><label class="f" for="${w}n">Nota (facoltativa)</label><input id="${w}n" data-i="n" maxlength="300" value="${esc(x.n)}"></div></div>`;
  let h = '';
  if (x.t === 'S') {
    const v = x.v && I().V[x.v];
    h = `<div class="card stack">${imp}
      <div><div class="f">Voce</div>${v ? `<div class="row voce" style="cursor:default"><span class="i">${esc(v.icona)}</span><span class="grow"><b>${esc(v.nome)}</b>${v.desc ? `<span class="tiny muted">${esc(v.desc)}</span><br>` : ''}${tagDiv(v.divide)}</span><button class="btn s" data-a="fc" data-x="v|">Cambia</button></div>` : `<input type="search" data-i="cerca" placeholder="Cerca una voce…" value="${esc(x.cerca)}" style="margin-bottom:8px"><div class="voci" data-voci>${vociHtml(x)}</div>`}</div></div>
    ${v ? `<div class="card stack"><div><div class="f">Chi ha pagato</div>${chi('p', x.p)}</div>
      <div><div class="f">Questa spesa</div><div class="seg"><button class="${x.split ? 'on' : ''}" data-a="fc" data-x="split|1">Si divide</button><button class="${x.split ? '' : 'on'}" data-a="fc" data-x="split|">Non si divide</button></div></div>
      ${x.split ? `<div><div class="f">In parti uguali tra</div><div class="chips">${S.persone.filter(p => p.attiva || x.s.includes(p.id)).sort(perOrd).map(p => `<button class="chip ${x.s.includes(p.id) ? 'on' : ''}" aria-pressed="${x.s.includes(p.id)}" data-a="fs" data-x="${p.id}">${esc(p.nome)}</button>`).join('')}</div></div>` : ''}
      <div class="g2 lar"><div><div class="f">Tipo di spesa</div><div class="seg"><button class="${x.b === 'B' ? 'on' : ''}" data-a="fc" data-x="b|B">Buona</button><button class="${x.b === 'N' ? 'on' : ''}" data-a="fc" data-x="b|N">Non buona</button></div></div>
      <div><div class="f">Natura</div><div class="seg"><button class="${x.f === 'F' ? 'on' : ''}" data-a="fc" data-x="f|F">Fissa</button><button class="${x.f === 'V' ? 'on' : ''}" data-a="fc" data-x="f|V">Variabile</button></div></div></div>
      ${v.carb ? `<div class="note stack"><b>Rifornimento (facoltativo)</b>${sceltaAuto() ? `<div><div class="f">Auto di</div>${chi('w', x.w || x.p)}</div>` : ''}<div class="g2"><div><label class="f" for="${w}l">Prezzo al litro</label><input id="${w}l" data-i="l" inputmode="decimal" placeholder="1,799" value="${esc(x.l)}"></div><div><label class="f" for="${w}k">Km totali dell'auto</label><input id="${w}k" data-i="k" inputmode="numeric" placeholder="${ultimiKm(x)}" value="${esc(x.k)}"></div></div><p class="tiny">Compila prezzo e km insieme, a ogni pieno: servono per il consumo.</p></div>` : ''}
      ${data}
      <label class="row small muted"><input type="checkbox" data-c="neg" ${x.neg ? 'checked' : ''}> È un reso: riduce la spesa invece di aumentarla</label></div>` : ''}`;
  } else {
    const [l1, l2] = x.t === 'R' ? ['Chi rende i soldi', 'A chi'] : ['Chi deve i soldi', 'A chi li deve'];
    if (x.p && !x.q) { const al = S.persone.filter(p => p.attiva && p.id !== x.p); if (al.length === 1) x.q = al[0].id; }
    h = `<div class="card stack">${x.t === 'R' ? '<p class="small muted">Per quando uno restituisce soldi all\'altro. Riduce il debito e non conta come spesa.</p>' : '<p class="small muted">Il debito che esisteva prima di usare l\'app. Conta solo nei debiti, non nelle spese.</p>'}
      <div><div class="f">${l1}</div>${chi('p', x.p)}</div><div><div class="f">${l2}</div>${chi('q', x.q, x.p)}</div>${imp}${data}</div>`;
  }
  const pronto = x.t !== 'S' || x.v;
  el.innerHTML = `<div class="stack">${w === 'E' ? '' : seg}${h}${pronto ? `<div class="note" data-ante>${anteprima(x)}</div><button class="btn p b" data-a="salvaF">${w === 'E' ? 'Salva le modifiche' : x.t === 'S' ? 'Registra la spesa' : 'Registra'}</button>${w === 'E' && x.id ? `<button class="btn g b" style="color:var(--bad)" data-a="eliminaMov" data-x="${x.id}">Elimina</button>` : ''}` : ''}</div>`;
}
const tagDiv = d => d ? '<span class="tag div">si divide</span>' : '<span class="tag">non si divide</span>';
function vociHtml(x) {
  const u = I().usi, c = norm(x.cerca), l = S.voci.filter(v => v.attiva && (!c || norm(v.nome + ' ' + (v.desc || '') + ' ' + v.gruppo).includes(c))).sort((a, b) => (u[b.id] || 0) - (u[a.id] || 0) || perOrd(a, b));
  return l.map(v => `<button class="voce" data-a="fv" data-x="${v.id}"><span class="i">${esc(v.icona || '•')}</span><span><b>${esc(v.nome).replace(/\//g, '/<wbr>')}</b>${tagDiv(v.divide)}</span></button>`).join('') || '<p class="small muted">Nessuna voce con questo nome.</p>';
}
function ultimiKm(x) { const k = Math.max(0, ...I().vivi.filter(m => m.k > 0 && m.id !== x.id && autoDi(m) === (x.w || x.p)).map(m => m.k)); return k ? 'ultimo: ' + nu(k) : 'Es. 45200'; }
function record(x) {
  const a = Math.abs(numero(x.a)), r = { id: x.id || uid('m'), t: x.t, d: x.d, p: x.p, a: x.neg && x.t === 'S' ? -a : a, n: x.n.trim() };
  if (x.t === 'S') { Object.assign(r, { v: x.v, s: (x.split ? x.s : [x.p]).join(','), f: x.f, b: x.b, q: '' }); const v = I().V[x.v], l = numero(x.l), k = numero(x.k); r.l = v && v.carb && l > 0 ? l : 0; r.k = v && v.carb && k > 0 ? Math.round(k) : 0; r.w = r.l || r.k ? (x.w || x.p) : ''; }
  else Object.assign(r, { q: x.q, v: '', s: '', f: '', b: '' });
  return r;
}
function errore(r) {
  if (!r.a || !isFinite(r.a)) return 'Scrivi l\'importo'; if (cent(r.a) === 0) return 'Importo troppo piccolo'; if (!/^\d{4}-\d{2}-\d{2}$/.test(r.d) || r.d < '1990' || r.d > '2100') return 'Controlla la data';
  if (!r.p) return r.t === 'S' ? 'Indica chi ha pagato' : 'Indica le due persone'; if (r.t === 'S' && !r.v) return 'Scegli la voce'; if (r.t === 'S' && !r.s) return 'Indica tra chi si divide'; if (r.t !== 'S' && (!r.q || r.q === r.p)) return 'Indica due persone diverse'; return '';
}
function anteprima(x) {
  const r = record(x), e = errore(r); if (e) return esc(e) + '.';
  if (r.t === 'S') { const q = quote(r); return divisa(r) ? `${eur(cent(r.a))}: ` + Object.keys(q).map(p => `<b>${esc(pn(p))}</b> ${eur(q[p])}`).join(', ') + `. Ha pagato ${esc(pn(r.p))}.` : `${eur(cent(r.a))}, tutti a carico di <b>${esc(pn(r.p))}</b>.`; }
  const s = saldi(); if (x.id) { const v = I().vivi.find(m => m.id === x.id); if (v) { const y = effetto(v); for (const p in y) s[p] -= y[p]; } } const f = effetto(r); for (const p in f) s[p] = (s[p] || 0) + f[p]; const d = chiDeve(s);
  return (r.t === 'R' ? `<b>${esc(pn(r.p))}</b> rende ${eur(cent(r.a))} a <b>${esc(pn(r.q))}</b>. ` : `<b>${esc(pn(r.p))}</b> doveva ${eur(cent(r.a))} a <b>${esc(pn(r.q))}</b>. `) + (d.length ? 'Il debito diventa: ' + d.map(y => `${esc(pn(y.da))} deve ${eur(y.c)} a ${esc(pn(y.a))}`).join('; ') + '.' : 'Dopo siete in pari.');
}
async function salvaF(w) {
  const x = forma(w), r = record(x), e = errore(r); if (e) { toast(e); return; }
  if (!x.id && I().vivi.some(m => m.t === r.t && m.d === r.d && m.p === r.p && (m.v || '') === (r.v || '') && cent(m.a) === cent(r.a)) && !confirm('Ne esiste già una uguale (stessa data, persona, voce e importo). Registrarla comunque?')) return;
  if (w === 'E') { if (await modifica([{ a: 'salva', t: 'mov', r }], 'Salvato')) chiudi(); return; }
  if (r.d > oggi() && !confirm('La data è nel futuro. Va bene così?')) return;
  aggiungi([r]); F = nuovoF({ t: r.t }); disegna(); window.scrollTo(0, 0);
  toast(`${r.t === 'S' ? vo(r.v).nome : 'Pagamento'}: ${eur(cent(r.a))} registrati`, ['Annulla', 'annulla', r.id]); programma(8000);
}
function inForma(m, copia) { return nuovoF({ t: m.t, id: copia ? '' : m.id, a: chiaro(Math.abs(m.a).toFixed(2)), v: m.v || '', p: m.p, q: m.q || '', split: m.t === 'S' && divisa(m), s: m.t === 'S' && divisa(m) ? parti(m) : dividono().map(p => p.id), d: copia ? oggi() : m.d, n: m.n || '', f: m.f || 'V', b: m.b || 'B', l: !copia && m.l ? chiaro(m.l) : '', k: !copia && m.k ? String(m.k) : '', w: copia ? '' : m.w || '', neg: m.a < 0 }); }

/* ------------------------------------------------- filtri e risultati */
function barra() {
  const p = periodo(Q), nAltri = [Q.voci.length, Q.nat, Q.fis, Q.div, Q.gruppo, Q.txt, Q.min, Q.max].filter(Boolean).length, el = tab === 'elenco' ? $('#fbar-e') : $('#fbar-a'), ap = el.querySelector('details') && el.querySelector('details').open;
  const sel = (k, l, o) => `<div><label class="f">${l}<select data-c="q" data-k="${k}" style="margin-top:5px;color:var(--ink)"><option value="">Tutte</option>${o.map(([v, t]) => `<option value="${esc(v)}" ${Q[k] === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label></div>`;
  el.innerHTML = `<div class="stack"><div class="chips">${[['mese', 'Mese'], ['anno', 'Anno'], ['12', '12 mesi'], ['tutto', 'Tutto'], ['date', 'Scegli date']].map(([k, l]) => `<button class="chip ${Q.per === k ? 'on' : ''}" data-a="per" data-x="${k}">${l}</button>`).join('')}</div>
    ${Q.per === 'mese' || Q.per === 'anno' ? `<div class="row between"><button class="btn s" data-a="off" data-x="-1" aria-label="Periodo precedente">‹</button><b>${esc(p.lab)}</b><button class="btn s" data-a="off" data-x="1" aria-label="Periodo successivo">›</button></div>` : ''}
    ${Q.per === 'date' ? `<div class="g2"><label class="f">Dal<input type="date" data-c="q" data-k="da" value="${Q.da}"></label><label class="f">Al<input type="date" data-c="q" data-k="a" value="${Q.a}"></label></div>` : ''}
    <div class="chips"><button class="chip ${Q.persone.length ? '' : 'on'}" data-a="fp" data-x="">Tutti</button>${S.persone.slice().sort(perOrd).map(x => `<button class="chip ${Q.persone.includes(x.id) ? 'on' : ''}" data-a="fp" data-x="${x.id}">${esc(x.nome)}</button>`).join('')}</div>
    <div class="seg"><button class="${Q.base === 'paga' ? 'on' : ''}" data-a="base" data-x="paga">Soldi pagati</button><button class="${Q.base === 'quota' ? 'on' : ''}" data-a="base" data-x="quota">Spese a carico</button></div>
    <p class="tiny muted">${Q.base === 'paga' ? 'Conta quanto è uscito dal conto di ciascuno.' : 'Conta la parte che spetta a ciascuno, dopo aver diviso le spese comuni.'}</p>
    <details ${ap ? 'open' : ''}><summary><span>Altri filtri${nAltri ? ` <span class="tag div">${nAltri} attivi</span>` : ''}</span></summary><div class="stack">
      <input type="search" data-i="qtxt" placeholder="Cerca nelle note e nelle voci" value="${esc(Q.txt)}">
      <div class="g2">${sel('nat', 'Buone / non buone', [['B', 'Solo buone'], ['N', 'Solo non buone']])}${sel('fis', 'Fisse / variabili', [['F', 'Solo fisse'], ['V', 'Solo variabili']])}${sel('div', 'Divise / personali', [['D', 'Solo divise'], ['P', 'Solo personali']])}${sel('gruppo', 'Gruppo', [...new Set(S.voci.map(v => v.gruppo).filter(Boolean))].map(g => [g, g]))}
      <label class="f">Da euro<input data-i="qmin" inputmode="decimal" value="${esc(Q.min)}"></label><label class="f">A euro<input data-i="qmax" inputmode="decimal" value="${esc(Q.max)}"></label></div>
      <div><div class="f">Voci (nessuna scelta = tutte)</div><div class="chips">${S.voci.slice().sort(perOrd).map(v => `<button class="chip ${Q.voci.includes(v.id) ? 'on' : ''}" data-a="fqv" data-x="${v.id}">${esc(v.icona)} ${esc(v.nome)}</button>`).join('')}</div></div>
    </div></details>
    <div class="row wrapf"><button class="link" data-a="azzera">Azzera filtri</button><span class="muted">·</span><button class="link" data-a="salvaRic">Salva questa ricerca</button></div>
    ${cfg.ricerche.length ? `<div class="chips">${cfg.ricerche.map((r, i) => `<span class="chip" style="padding:0;display:inline-flex"><button class="link" style="padding:8px 4px 8px 12px" data-a="usaRic" data-x="${i}">★ ${esc(r.nome)}</button><button class="link" style="padding:8px 12px 8px 4px;color:var(--muted)" data-a="viaRic" data-x="${i}" aria-label="Elimina ricerca ${esc(r.nome)}">✕</button></span>`).join('')}</div>` : ''}</div>`;
}
function risultati() { scrivi(LS.q, Q); if (tab === 'elenco') elenco(); else if (tab === 'analisi') analisi(); }
function rigaMov(m, dx) {
  const v = m.t === 'S' ? vo(m.v) : { icona: m.t === 'R' ? '↔️' : '🏁', nome: m.t === 'R' ? 'Soldi resi' : 'Saldo iniziale' };
  const sotto = m.t === 'S' ? `${gg(m.d)} · ${esc(pn(m.p))}` : `${gg(m.d)} · ${esc(pn(m.p))} ${m.t === 'R' ? '→' : 'deve a'} ${esc(pn(m.q))}`;
  return `<button class="li" data-a="apri" data-x="${m.id}"><span class="ico">${esc(v.icona)}</span><span class="grow"><b class="ell" style="display:block">${esc(v.nome)}</b><span class="tiny muted ell" style="display:block">${sotto}${m.n ? ' · ' + esc(m.n) : ''}</span>${m.t === 'S' ? `<span class="row wrapf" style="gap:4px;margin-top:3px">${divisa(m) ? '<span class="tag div">divisa</span>' : ''}<span class="tag ${m.b === 'B' ? 'ok' : 'warn'}">${(BN[m.b] || '').toLowerCase()}</span>${m.f === 'F' ? '<span class="tag">fissa</span>' : ''}${m.o === 'auto' ? '<span class="tag">automatica</span>' : ''}${m._attesa ? '<span class="tag warn">da inviare</span>' : ''}</span>` : ''}</span>${dx || `<b class="num">${eur(cent(m.a))}</b>`}</button>`;
}
function elenco() {
  const p = periodo(Q), el = $('#res-e'); let l, h = `<div class="seg"><button class="${Q.cosa === 'S' ? 'on' : ''}" data-a="cosa" data-x="S">Spese</button><button class="${Q.cosa === 'R' ? 'on' : ''}" data-a="cosa" data-x="R">Soldi resi</button>${isAdm() ? `<button class="${Q.cosa === 'X' ? 'on' : ''}" data-a="cosa" data-x="X">Cestino</button>` : ''}</div>`;
  if (Q.cosa === 'X' && !isAdm()) Q.cosa = 'S';
  if (Q.cosa === 'S') { const r = filtra(Q, p); l = r.map(x => [x.m, x.c]); h += `<div class="row between"><div><b class="num" style="font-size:20px">${eur(somma(r))}</b> <span class="small muted">in ${nu(r.length)} spese</span></div><button class="btn s" data-a="csv">Scarica</button></div>`; }
  else l = (Q.cosa === 'X' ? I().canc : I().vivi.filter(m => m.t !== 'S')).filter(m => m.d >= p.da && m.d <= p.a && (!Q.persone.length || Q.persone.includes(m.p) || Q.persone.includes(m.q))).map(m => [m, cent(m.a)]);
  h += l.length ? `<div class="card" style="padding:4px 14px">${l.slice(0, mostra).map(([m, c]) => rigaMov(m, `<b class="num">${eur(c)}</b>`)).join('')}</div>` : '<div class="card empty">Niente in questo periodo con questi filtri.</div>';
  if (l.length > mostra) h += `<button class="btn b" data-a="altre">Mostra altre (${nu(l.length - mostra)})</button>`;
  el.innerHTML = h;
}
function analisi() {
  const p = periodo(Q), r = filtra(Q, p), tot = somma(r), ms = mesi(p), n = Math.max(1, ms.length), el = $('#res-a');
  if (!r.length) { el.innerHTML = '<div class="card empty">Nessuna spesa in questo periodo con questi filtri.</div>'; return; }
  let conf = '';
  if (p.prec) { const rp = filtra(Q, p.prec), tp = somma(rp), pr = I().vivi.filter(m => m.t === 'S').slice(-1)[0]; conf = rp.length && pr.d <= p.prec.da.slice(0, 8) + '31' && tp > 0 ? `<div><span>Rispetto a: ${esc(p.prec.lab)}</span><b>${tot >= tp ? '+' : '−'}${nu(Math.abs(pct(tot - tp, tp)))}%</b><span class="num">era ${eur(tp)}</span></div>` : ''; }
  const due = (tit, dim, a, b) => { const g = gruppi(r, DIM[dim][1]), c = k => (g.find(x => x.k === k) || { c: 0 }).c; return `<div class="card stack"><h2>${tit}</h2><div class="split" aria-hidden="true"><i style="background:${COL[0]};flex:${Math.max(0, c(a))}"></i><i style="background:${COL[1]};flex:${Math.max(0, c(b))}"></i></div><table>${[a, b].map((k, i) => `<tr><td style="white-space:nowrap"><span class="key" style="background:${COL[i]}"></span>${DIM[dim][2](k)}</td><td class="r num">${nu(pct(c(k), tot))}%</td><td class="r num"><b>${eur(c(k))}</b></td><td class="r num muted">${eur(c(k) / n)}/mese</td></tr>`).join('')}</table></div>`; };
  const gv = gruppi(r, DIM.voce[1]), mx = Math.max(...gv.map(g => g.c), 1), gg2 = gruppi(r, DIM.gruppo[1]);
  const pp = {}; filtra(Object.assign({}, Q, { base: 'paga' }), p).forEach(x => { for (const k in x.per) (pp[k] = pp[k] || [0, 0])[0] += x.per[k]; }); filtra(Object.assign({}, Q, { base: 'quota' }), p).forEach(x => { for (const k in x.per) (pp[k] = pp[k] || [0, 0])[1] += x.per[k]; });
  const uno = ms.length <= 1, mg = uno ? mesi(periodo({ per: 'date', da: iso(new Date(+p.da.slice(0, 4), +p.da.slice(5, 7) - 12, 1)), a: p.a })) : ms, rg = uno && mg.length ? filtra(Q, { da: mg[0] + '-01', a: p.a }) : r;
  el.innerHTML = `<div class="kpi"><div><span>Totale, ${esc(p.lab)}</span><b>${eur(tot)}</b><span>${nu(r.length)} spese</span></div><div><span>Media al mese</span><b>${eur(tot / n)}</b><span>su ${n} ${n === 1 ? 'mese' : 'mesi'}${ms.includes(oggi().slice(0, 7)) ? ', anche quello in corso' : ''}</span></div><div><span>Media per spesa</span><b>${eur(tot / r.length)}</b></div>${conf}</div>
    <div class="card stack"><div class="row between wrapf"><h2>${uno ? 'Gli ultimi 12 mesi' : 'Mese per mese'}</h2><select data-c="q" data-k="serie" style="width:auto" aria-label="Colora il grafico per">${[['nat', 'Buone / non buone'], ['fis', 'Fisse / variabili'], ['persona', 'Persone'], ['uno', 'Solo totale']].map(([k, l]) => `<option value="${k}" ${Q.serie === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div id="graf"></div>
      <details><summary class="small">Vedi i numeri</summary><div id="grafT"></div></details></div>
    ${due('Buone e non buone', 'nat', 'B', 'N')}${due('Fisse e variabili', 'fis', 'F', 'V')}
    <div class="card stack"><h2>Per persona</h2><table><tr><th>Persona</th><th class="r">Ha pagato</th><th class="r">A suo carico</th></tr>${Object.keys(pp).filter(k => !Q.persone.length || Q.persone.includes(k)).sort((a, b) => perOrd(I().P[a] || { nome: '' }, I().P[b] || { nome: '' })).map(k => `<tr><td>${esc(pn(k))}</td><td class="r num">${eur(pp[k][0])}<br><span class="tiny muted">${eur(pp[k][0] / n)}/mese</span></td><td class="r num">${eur(pp[k][1])}<br><span class="tiny muted">${eur(pp[k][1] / n)}/mese</span></td></tr>`).join('')}</table></div>
    <div class="card"><h2 style="margin-bottom:6px">Per voce</h2>${gv.map(g => `<button class="li" data-a="soloVoce" data-x="${g.k}"><span class="grow"><span class="row between"><span class="ell">${esc(vo(g.k).icona)} ${esc(vo(g.k).nome)}</span><b class="num">${eur(g.c)}</b></span><span class="bar" style="display:block;margin:5px 0;width:${Math.max(0, 100 * g.c / mx)}%"></span><span class="tiny muted">${nu(pct(g.c, tot))}% · ${nu(g.n)} spese · media ${eur(g.c / n)}/mese</span></span></button>`).join('')}</div>
    <div class="card stack"><h2>Per gruppo</h2><table>${gg2.map(g => `<tr><td>${esc(g.k)}</td><td class="r num">${nu(pct(g.c, tot))}%</td><td class="r num"><b>${eur(g.c)}</b></td></tr>`).join('')}</table></div>
    ${carburante(r, p)}
    <div class="card stack"><h2>Tabella incrociata</h2><div class="g2">${['pr', 'pc'].map((k, i) => `<label class="f">${i ? 'Colonne' : 'Righe'}<select data-c="q" data-k="${k}" style="margin-top:5px;color:var(--ink)">${Object.keys(DIM).map(d => `<option value="${d}" ${Q[k] === d ? 'selected' : ''}>${DIM[d][0]}</option>`).join('')}</select></label>`).join('')}</div><div class="tw">${incrociata(r)}</div></div>
    <button class="btn b" data-a="vai" data-x="elenco">Vedi le ${nu(r.length)} spese una per una</button>`;
  grafico(rg, mg);
}
function incrociata(r) {
  const A = DIM[Q.pr], B = DIM[Q.pc], M = new Map(), cs = new Map(), rs = new Map(); let tot = 0;
  r.forEach(x => { const ca = A[1](x), cb = B[1](x); (Q.pr === Q.pc ? ca.map(a => [a[0], a[0], a[1]]) : ca.flatMap(a => cb.map(b => [a[0], b[0], (ca.length > 1 || Q.pr === 'persona') ? a[1] : b[1]]))).forEach(([a, b, c]) => { M.set(a + '\t' + b, (M.get(a + '\t' + b) || 0) + c); rs.set(a, (rs.get(a) || 0) + c); cs.set(b, (cs.get(b) || 0) + c); tot += c; }); });
  const ord = (m, d) => [...m.keys()].sort((x, y) => d === 'mese' || d === 'anno' ? x.localeCompare(y) : m.get(y) - m.get(x)), C = ord(cs, Q.pc), R = ord(rs, Q.pr);
  return `<table><tr><th>${A[0]}</th>${C.map(c => `<th class="r">${esc(B[2](c))}</th>`).join('')}<th class="r">Totale</th></tr>${R.map(a => `<tr><td>${esc(A[2](a))}</td>${C.map(c => `<td class="r num">${M.has(a + '\t' + c) ? eur0(M.get(a + '\t' + c)) : ''}</td>`).join('')}<td class="r num"><b>${eur0(rs.get(a))}</b></td></tr>`).join('')}<tr class="tot"><td>Totale</td>${C.map(c => `<td class="r num">${eur0(cs.get(c))}</td>`).join('')}<td class="r num">${eur0(tot)}</td></tr></table>`;
}
/** Consumo separato per auto; conta tutti i pieni di quell'auto nel periodo, chiunque li abbia pagati. */
function carburante(r, p) {
  if (!r.some(x => vo(x.m.v).carb)) return '';
  const G = {}; I().vivi.forEach(m => { if (m.t === 'S' && m.l > 0 && m.k > 0 && m.a > 0 && m.d >= p.da && m.d <= p.a) (G[autoDi(m)] = G[autoDi(m)] || []).push(m); });
  const righe = S.persone.slice().sort(perOrd).filter(x => G[x.id] && (!Q.persone.length || Q.persone.includes(x.id))).map(x => {
    const l = G[x.id].sort((a, b) => a.k - b.k), lt = m => m.a / m.l, li = l.slice(1).reduce((t, m) => t + lt(m), 0), tt = l.reduce((t, m) => t + lt(m), 0), km = l[l.length - 1].k - l[0].k, eu = l.slice(1).reduce((t, m) => t + m.a, 0), ok = l.length > 1 && km > 0;
    return `<h3>Auto di ${esc(x.nome)}</h3><table><tr><td>Consumo medio</td><td class="r num"><b>${ok ? nu(km / li, 1) + ' km/l' : '—'}</b></td></tr><tr><td>Prezzo medio al litro</td><td class="r num">${nu(l.reduce((t, m) => t + m.a, 0) / tt, 3)} €</td></tr><tr><td>Costo per 100 km</td><td class="r num">${ok ? eur(100 * 100 * eu / km) : '—'}</td></tr></table><p class="tiny muted">${ok ? `Da ${l.length} rifornimenti, tra ${nu(l[0].k)} e ${nu(l[l.length - 1].k)} km.` : 'Il consumo compare dal secondo rifornimento con prezzo e km.'}</p>`;
  });
  return righe.length ? `<div class="card stack"><h2>Carburante</h2>${righe.join('')}<p class="tiny muted">Se manca qualche pieno, il consumo reale è peggiore di quello mostrato.</p></div>` : '';
}
let grafDati = [];
function grafico(r, ms) {
  const el = $('#graf'); if (!el || !ms.length) return; const anni = ms.length > 36, kk = x => x.m.d.slice(0, anni ? 4 : 7), cols = anni ? [...new Set(ms.map(m => m.slice(0, 4)))] : ms;
  let ser; if (Q.serie === 'nat') ser = [['B', 'Buone', COL[0]], ['N', 'Non buone', COL[1]]]; else if (Q.serie === 'fis') ser = [['F', 'Fisse', COL[0]], ['V', 'Variabili', COL[1]]]; else if (Q.serie === 'persona') ser = S.persone.slice().sort(perOrd).filter(p => !Q.persone.length || Q.persone.includes(p.id)).map(p => [p.id, p.nome, colP(p.id)]); else ser = [['T', 'Totale', COL[0]]];
  const D = {}; cols.forEach(c => D[c] = {}); r.forEach(x => { const o = D[kk(x)]; if (!o) return; (Q.serie === 'uno' ? [['T', x.c]] : DIM[Q.serie][1](x)).forEach(([k, c]) => o[k] = (o[k] || 0) + c); });
  const tot = cols.map(c => ser.reduce((t, s) => t + (D[c][s[0]] || 0), 0)), alt = cols.map(c => ser.reduce((t, s) => t + Math.max(0, D[c][s[0]] || 0), 0)), top = Math.max(...alt, 100) / 100, po = Math.pow(10, Math.floor(Math.log10(top / 3))), step = [1, 2, 2.5, 5, 10].map(k => k * po).find(k => k * 4 >= top) || po * 10, max = Math.ceil(top / step) * step;
  const w = Math.max(el.clientWidth || 320, cols.length * 22 + 50), H = 210, x0 = 46, y0 = H - 24, ph = y0 - 10, bw = (w - x0 - 4) / cols.length, b = Math.min(24, bw * .68), Y = c => y0 - ph * (c / 100) / max;
  let g = ''; for (let t = 0; t <= max + 1e-9; t += step) g += `<line x1="${x0}" x2="${w}" y1="${Y(t * 100)}" y2="${Y(t * 100)}" stroke="${t ? '#e6eaf0' : '#aeb6c2'}"/><text x="${x0 - 6}" y="${Y(t * 100) + 4}" text-anchor="end">${nu(t)}</text>`;
  grafDati = cols.map((c, i) => `<b>${anni ? c : MESI[+c.slice(5) - 1] + ' ' + c.slice(0, 4)}</b><br>${ser.length > 1 ? ser.map(s => `<span class="key" style="background:${s[2]}"></span>${esc(s[1])}: ${eur(D[c][s[0]] || 0)}`).join('<br>') + '<br>' : ''}Totale: ${eur(tot[i])}`);
  const og = Math.ceil(46 / bw);
  cols.forEach((c, i) => { let y = y0; const cx = x0 + bw * i + (bw - b) / 2, vis = ser.filter(s => (D[c][s[0]] || 0) > 0); vis.forEach((s, j) => { const h = ph * D[c][s[0]] / 100 / max, hh = Math.max(.5, h - (j ? 2 : 0)), ty = y - h; if (j === vis.length - 1) { const q = Math.min(4, hh); g += `<path d="M${cx} ${ty + hh}V${ty + q}Q${cx} ${ty} ${cx + q} ${ty}H${cx + b - q}Q${cx + b} ${ty} ${cx + b} ${ty + q}V${ty + hh}Z" fill="${s[2]}"/>`; } else g += `<rect x="${cx}" y="${ty}" width="${b}" height="${hh}" fill="${s[2]}"/>`; y = ty; }); if (i % og === 0) g += `<text x="${cx + b / 2}" y="${H - 7}" text-anchor="middle">${anni ? c : mm(c)}</text>`; g += `<rect data-tip="${i}" tabindex="0" role="img" aria-label="${esc(grafDati[i].replace(/<br>/g, ', ').replace(/<[^>]+>/g, ''))}" x="${x0 + bw * i}" y="0" width="${bw}" height="${y0}" fill="transparent"/>`; });
  el.innerHTML = `${ser.length > 1 ? `<div class="row wrapf small" style="gap:14px;margin-bottom:8px">${ser.map(s => `<span><span class="key" style="background:${s[2]}"></span>${esc(s[1])}</span>`).join('')}</div>` : ''}<div style="overflow-x:auto"><svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" style="display:block">${g}</svg></div>`;
  $('#grafT').innerHTML = `<div class="tw"><table><tr><th>${anni ? 'Anno' : 'Mese'}</th>${ser.length > 1 ? ser.map(s => `<th class="r">${esc(s[1])}</th>`).join('') : ''}<th class="r">Totale</th></tr>${cols.map((c, i) => `<tr><td>${anni ? c : mm(c)}</td>${ser.length > 1 ? ser.map(s => `<td class="r num">${eur(D[c][s[0]] || 0)}</td>`).join('') : ''}<td class="r num"><b>${eur(tot[i])}</b></td></tr>`).join('')}</table></div>`;
}
function csv() {
  const r = filtra(Q), q = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v) && !/^-?[\d.,]+$/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  const t = [['Data', 'Voce', 'Gruppo', 'Pagato da', Q.base === 'quota' ? 'Importo a carico' : 'Importo', 'Importo intero', 'Divisa tra', 'Tipo', 'Natura', 'Nota']].concat(r.map(({ m, c }) => [gg(m.d), vo(m.v).nome, vo(m.v).gruppo, pn(m.p), chiaro((c / 100).toFixed(2)), chiaro(m.a.toFixed(2)), divisa(m) ? parti(m).map(pn).join(', ') : 'non divisa', BN[m.b], FV[m.f], m.n || ''])).map(x => x.map(q).join(';')).join('\r\n');
  scarica('spese-' + periodo(Q).lab.replace(/[^\w]+/g, '-') + '.csv', '\ufeff' + t, 'text/csv');
}
function scarica(nome, testo, tipo) { const u = URL.createObjectURL(new Blob([testo], { type: tipo })), a = document.createElement('a'); a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); }

/* --------------------------------------------------------------- debiti */
function debiti() {
  const s = saldi(), d = chiDeve(s), ps = S.persone.slice().sort(perOrd).filter(p => p.attiva || s[p.id]); if (!conto || !I().P[conto]) conto = cfg.io;
  const mv = I().vivi, c = {}; ps.forEach(p => c[p.id] = { pag: 0, quo: 0, dati: 0, ric: 0, ini: 0 });
  mv.forEach(m => { const g = (p, k, v) => { if (c[p]) c[p][k] += v; }; if (m.t === 'S') { if (divisa(m)) { g(m.p, 'pag', cent(m.a)); const q = esatte(m); for (const p in q) g(p, 'quo', q[p]); } } else if (m.t === 'R') { g(m.p, 'dati', cent(m.a)); g(m.q, 'ric', cent(m.a)); } else { g(m.p, 'ini', -cent(m.a)); g(m.q, 'ini', cent(m.a)); } });
  let prog = s[conto] || 0; const est = []; for (const m of mv) { const e = effetto(m)[conto]; if (!e) continue; est.push([m, e, prog]); prog -= e; if (est.length >= mostra) break; }
  const sg = x => (x > 0 ? '+' : x < 0 ? '−' : '') + eur(Math.abs(x));
  $('#t-debiti').innerHTML = (d.length ? d.map(x => `<div class="hero"><div>${esc(pn(x.da))} deve a ${esc(pn(x.a))}</div><b>${eur(x.c)}</b><button class="btn s" style="margin-top:10px;color:var(--brand);background:#fff" data-a="rendi" data-x="${x.da}|${x.a}|${x.c}">Registra soldi resi</button></div>`).join('') : '<div class="hero"><b>Siete in pari</b><div>Nessuno deve soldi a nessuno.</div></div>') +
    `<div class="card stack"><h2>Come si arriva a questa cifra</h2><div class="${ps.length > 2 ? 'tw' : ''}"><table><tr><th></th>${ps.map(p => `<th class="r">${esc(p.nome)}</th>`).join('')}</tr>${[['ini', 'Saldo iniziale', 1], ['pag', 'Ha pagato per spese divise', 1], ['quo', 'La sua parte di quelle spese', -1], ['dati', 'Soldi che ha reso', 1], ['ric', 'Soldi che ha ricevuto', -1]].map(([k, l, g]) => `<tr><td>${l}</td>${ps.map(p => `<td class="r num">${sg(g * c[p.id][k])}</td>`).join('')}</tr>`).join('')}<tr class="tot"><td>Saldo</td>${ps.map(p => `<td class="r num">${sg(s[p.id] || 0)}</td>`).join('')}</tr></table></div><p class="tiny muted">Con il segno + deve ricevere, con il segno − deve dare. Comprende tutti gli anni, non solo quello in corso.</p></div>
    <div class="card stack"><div class="row between wrapf"><h2>Movimento per movimento</h2><div class="chips">${ps.map(p => `<button class="chip ${conto === p.id ? 'on' : ''}" data-a="conto" data-x="${p.id}">${esc(p.nome)}</button>`).join('')}</div></div>${est.length ? `<div>${est.map(([m, e, t]) => rigaMov(m, `<span class="r num"><b style="color:var(${e > 0 ? '--ok' : '--bad'})">${sg(e)}</b><br><span class="tiny muted">saldo ${sg(t)}</span></span>`)).join('')}</div>${est.length >= mostra ? '<button class="btn b" data-a="altre">Mostra altri</button>' : ''}` : '<p class="small muted">Nessun movimento.</p>'}</div>`;
}

/* ------------------------------------------------- altro / amministrazione */
function altro() {
  const a = isAdm(); let h = '';
  if (!a) h += `<div class="card stack"><h2>Amministratore</h2><p class="small muted">Serve la password per correggere o eliminare spese, gestire persone e voci, importare dati.</p><button class="btn p b" data-a="password">Entra come amministratore</button></div>`;
  h += `<div class="card"><h2 style="margin-bottom:6px">Persone</h2>${S.persone.slice().sort(perOrd).map(p => `<div class="li"><span class="grow"><b>${esc(p.nome)}</b>${p.attiva ? '' : ' <span class="tag">non attiva</span>'}<br><span class="tiny muted">${p.divide ? 'partecipa alle spese divise' : 'non partecipa alle spese divise'}${adm ? ` · ${telefoni[p.id] || 0} dispositivi collegati` : ''}</span></span>${a ? `${adm ? `<button class="btn s" data-a="invita" data-x="${p.id}">Invita</button>` : ''}<button class="btn s" data-a="persona" data-x="${p.id}">Modifica</button>` : ''}</div>`).join('')}${a ? '<button class="btn b" style="margin-top:10px" data-a="persona" data-x="">Aggiungi una persona</button>' : ''}</div>
  <div class="card"><details><summary><h2>Voci di spesa (${S.voci.filter(v => v.attiva).length})</h2></summary>${S.voci.slice().sort(perOrd).map(v => `<div class="li"><span class="ico">${esc(v.icona)}</span><span class="grow"><b>${esc(v.nome)}</b><br><span class="row wrapf" style="gap:4px">${tagDiv(v.divide)}<span class="tag ${v.natura === 'B' ? 'ok' : 'warn'}">${BN[v.natura].toLowerCase()}</span><span class="tag">${FV[v.fissa].toLowerCase()}</span>${v.attiva ? '' : '<span class="tag bad">nascosta</span>'}</span></span>${a ? `<button class="btn s" data-a="voce" data-x="${v.id}">Modifica</button>` : ''}</div>`).join('')}${a ? '<button class="btn b" style="margin-top:10px" data-a="voce" data-x="">Aggiungi una voce</button>' : ''}</details></div>
  <div class="card"><h2>Spese automatiche</h2><p class="small muted">Si registrano da sole ogni mese: mutuo, affitto, abbonamenti.</p>${S.auto.map(r => `<div class="li"><span class="ico">${esc(vo(r.v).icona)}</span><span class="grow"><b>${esc(vo(r.v).nome)}</b>${r.attiva ? '' : ' <span class="tag">sospesa</span>'}<br><span class="tiny muted">${esc(pn(r.p))} · il ${r.giorno} del mese · da ${mm(r.dal + '-01')}${r.al ? ' a ' + mm(r.al + '-01') : ''}</span></span><b class="num">${eur(cent(r.a))}</b>${a ? `<button class="btn s" data-a="ricorr" data-x="${r.id}">Modifica</button>` : ''}</div>`).join('')}${a ? '<button class="btn b" style="margin-top:10px" data-a="ricorr" data-x="">Aggiungi una spesa automatica</button>' : ''}</div>`;
  if (a) {
    const lot = {}; I().vivi.forEach(m => { if (m.o && m.o.startsWith('imp:')) lot[m.o] = (lot[m.o] || 0) + 1; });
    h += `<div class="card stack"><h2>Dati</h2><button class="btn b" data-a="saldoIni">Aggiungi un saldo iniziale (debito precedente)</button><button class="btn b" data-a="importa">Importa dal vecchio foglio o da un file CSV</button>
      ${Object.keys(lot).sort().map(k => `<div class="row between small"><span>Importazione del ${gg(k.slice(4))}: ${lot[k]} movimenti</span><button class="link" style="color:var(--bad)" data-a="annullaImp" data-x="${esc(k)}">Annulla</button></div>`).join('')}
      <label class="btn g b">Ripristina da una copia di sicurezza<input type="file" accept=".json,application/json" hidden data-c="caricaFile"></label><div id="avanz" class="small muted"></div></div>`;
  }
  h += `<div class="card stack"><h2>Questo dispositivo</h2><button class="btn b" data-a="copia">Salva una copia di sicurezza dei dati</button>${cfg.locale ? '<button class="btn b" data-a="passaFoglio">Collega un foglio Google</button>' : ''}<button class="btn g b" style="color:var(--bad)" data-a="scollega">${cfg.locale ? 'Cancella i dati da questo dispositivo' : 'Scollega questo dispositivo'}</button>${cfg.ultima && !cfg.locale ? `<p class="tiny muted">Ultimo aggiornamento: ${new Date(cfg.ultima).toLocaleString('it-IT')}</p>` : ''}</div><p class="tiny muted" style="text-align:center">Spese di casa ${VERSIONE}</p>`;
  $('#t-altro').innerHTML = h;
}
function apriFoglio(tit, h) { $('#sheet').innerHTML = `<div class="row between"><h2>${esc(tit)}</h2><button class="x" data-a="chiudi" aria-label="Chiudi">✕</button></div>${h}`; $('#bg').hidden = false; document.body.style.overflow = 'hidden'; $('#sheet').scrollTop = 0; }
function chiudi() { $('#bg').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; E = null; W = null; }
function chiediPassword() { apriFoglio('Amministratore', `<div class="card stack"><label class="f">Password<input id="a-pw" type="password" autocomplete="current-password" style="margin-top:5px"></label><button class="btn p b" data-a="entra">Entra</button><p class="tiny muted">Dopo 30 minuti senza attività, o chiudendo l'app, va riscritta. Se l'hai dimenticata la reimposti dal menu "Spese di casa" del foglio Google.</p></div>`); $('#a-pw').focus(); }
async function entra(pw) { try { const j = await chiama({ azione: 'entra', pw }); adm = j.token; ricevi(j); cfg.errore = ''; salva(); salvaCfg(); return true; } catch (e) { toast(e.message[0].toUpperCase() + e.message.slice(1)); return false; } }
const campo = (id, l, v, x) => `<label class="f">${l}<input id="${id}" value="${esc(v ?? '')}" style="margin-top:5px;color:var(--ink)" ${x || ''}></label>`;
const scelta = (id, l, o, v) => `<label class="f">${l}<select id="${id}" style="margin-top:5px;color:var(--ink)">${o.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
const spunta = (id, l, v) => `<label class="row"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${l}</label>`;
function dettaglio(id) {
  const m = I().vivi.concat(I().canc).find(x => x.id === id); if (!m) return; const q = m.t === 'S' ? quote(m) : null, R = (a, b) => `<tr><td class="muted">${a}</td><td class="r">${b}</td></tr>`;
  apriFoglio(m.t === 'S' ? vo(m.v).nome : m.t === 'R' ? 'Soldi resi' : 'Saldo iniziale', `<div class="card"><table>${R('Importo', `<b class="num">${eur(cent(m.a))}</b>`)}${R('Data', gg(m.d))}${m.t === 'S' ? R('Pagato da', esc(pn(m.p))) + R('Divisione', divisa(m) ? Object.keys(q).map(p => `${esc(pn(p))} ${eur(q[p])}`).join('<br>') : 'non divisa') + R('Tipo', BN[m.b]) + R('Natura', FV[m.f]) : R(m.t === 'R' ? 'Chi rende i soldi' : 'Chi deve', esc(pn(m.p))) + R('A chi', esc(pn(m.q)))}${m.l ? R('Rifornimento', `${nu(m.l, 3)} €/l · ${nu(m.a / m.l)} litri`) : ''}${m.k ? R('Km auto', nu(m.k)) : ''}${m.l || m.k ? R('Auto di', esc(pn(autoDi(m)))) : ''}${m.n ? R('Nota', esc(m.n)) : ''}${m.o ? R('Origine', m.o === 'auto' ? 'spesa automatica' : 'importata il ' + gg(m.o.slice(4))) : ''}${m.u && I().P[m.u] ? R('Inserita da', esc(pn(m.u)) + (m.c ? ' il ' + gg(m.c) : '')) : ''}${m.m ? R('Corretta', 'il ' + gg(m.m)) : ''}</table></div>
    ${m.x ? `<button class="btn p b" data-a="recupera" data-x="${m.id}">Recupera dal cestino</button>` : `${m.t !== 'I' ? `<button class="btn b" data-a="ripeti" data-x="${m.id}">Ripeti con la data di oggi</button>` : ''}${m._attesa ? `<button class="btn g b" style="color:var(--bad)" data-a="annulla" data-x="${m.id}">Elimina (non ancora inviata)</button>` : `<button class="btn b" data-a="correggi" data-x="${m.id}">Correggi o elimina${isAdm() ? '' : ' (serve la password)'}</button>`}`}`);
}
function editor(m) { E = m; apriFoglio(m.id ? 'Correggi' : 'Saldo iniziale', '<div data-form="E" id="formE"></div>'); modulo('E'); }

/* ---------------------------------------------- importazione guidata */
function importa() { W = { passo: 1 }; disegnaW(); }
const CAMPI = [['d', 'Data della spesa', /^data|date/], ['a', 'Importo', /importo|euro|spesa €|prezzo totale|costo$/], ['v', 'Voce', /categoria|voce/], ['p', 'Chi ha pagato', /pagato|chi|persona|nome/], ['b', 'Buona / non buona', /tipo/], ['f', 'Fissa / variabile', /natura|fiss/], ['n', 'Nota', /^not/], ['l', 'Prezzo al litro', /litro/], ['k', 'Km dell\'auto', /\bkm\b/]];
function disegnaW() {
  let h = '';
  if (W.passo === 1) h = `<div class="card stack"><h3>Da un foglio Google</h3><p class="small muted">Incolla l'indirizzo del foglio con le risposte del modulo. Viene solo letto, non modificato.</p><input id="i-url" type="url" placeholder="https://docs.google.com/spreadsheets/…" ${cfg.locale ? 'disabled' : ''}>${cfg.locale ? '<p class="tiny muted">Disponibile dopo aver collegato il tuo foglio Google.</p>' : '<button class="btn p b" data-a="iLeggi">Leggi il foglio</button>'}</div><div class="card stack"><h3>Da un file CSV</h3><p class="small muted">In Google Fogli: File, Scarica, Valori separati da virgola.</p><label class="btn b">Scegli il file<input type="file" accept=".csv,text/csv" hidden data-c="iCsv"></label></div>`;
  if (W.passo === 2) h = `<div class="card stack"><h3>Quale scheda contiene le spese?</h3>${W.schede.map(s => `<button class="btn b" data-a="iScheda" data-x="${esc(s.nome)}">${esc(s.nome)} <span class="muted small">(${nu(s.righe)} righe)</span></button>`).join('')}</div>`;
  if (W.passo === 3) h = `<div class="card stack"><h3>Che cosa c'è in ogni colonna?</h3>${CAMPI.map(([k, l]) => scelta('ic-' + k, l, [[-1, '— non c\'è —']].concat(W.testa.map((t, i) => [i, t || 'Colonna ' + (i + 1)])), W.col[k])).join('')}<div class="tw small"><table><tr>${W.testa.map(t => `<th>${esc(String(t).slice(0, 24))}</th>`).join('')}</tr>${W.righe.slice(0, 3).map(r => `<tr>${W.testa.map((_, i) => `<td>${esc(String(r[i] ?? '').slice(0, 24))}</td>`).join('')}</tr>`).join('')}</table></div><button class="btn p b" data-a="iColonne">Continua</button></div>`;
  if (W.passo === 4) h = `<div class="card stack"><h3>Persone</h3>${W.per.map((x, i) => scelta('ip-' + i, `"${x.k}" (${x.n} righe)`, [['', '— ignora queste righe —']].concat(S.persone.map(p => [p.id, p.nome])), x.id)).join('')}</div><div class="card stack"><h3>Voci</h3>${W.voc.map((x, i) => scelta('iv-' + i, `"${x.k}" (${x.n} righe)`, [['', '— ignora queste righe —'], ['+', '＋ crea questa voce'], ['R', '↔ soldi resi (riduce il debito)']].concat(S.voci.slice().sort(perOrd).map(v => [v.id, v.nome])), x.id)).join('')}</div>${W.voc.some(x => x.id === 'R') && persone().length > 2 ? `<div class="card">${scelta('ir', 'I soldi resi vanno a', persone().map(p => [p.id, p.nome]), '')}</div>` : ''}<button class="btn p b" data-a="iPrepara">Controlla prima di importare</button>`;
  if (W.passo === 5) { const n = W.nuovi, sp = n.filter(m => m.t === 'S'), rs = n.filter(m => m.t === 'R'); h = `<div class="card stack"><h3>Controllo</h3><table><tr><td>Spese da importare</td><td class="r num">${nu(sp.length)}</td><td class="r num"><b>${eur(sp.reduce((t, m) => t + cent(m.a), 0))}</b></td></tr><tr><td>Soldi resi</td><td class="r num">${nu(rs.length)}</td><td class="r num"><b>${eur(rs.reduce((t, m) => t + cent(m.a), 0))}</b></td></tr><tr><td>Già presenti, saltate</td><td class="r num">${nu(W.gia)}</td><td></td></tr><tr><td>Ignorate per tua scelta</td><td class="r num">${nu(W.ign)}</td><td></td></tr></table>${W.err.length ? `<div class="note warn">${W.err.length} righe non leggibili: ${W.err.slice(0, 5).map(esc).join('; ')}${W.err.length > 5 ? '…' : ''}</div>` : ''}${n.length ? `<p class="small muted">Dal ${gg(n.reduce((a, m) => m.d < a ? m.d : a, '9999-99-99'))} al ${gg(n.reduce((a, m) => m.d > a ? m.d : a, ''))}.</p>` : ''}<div id="w-av" class="small"></div><button class="btn p b" data-a="iFai" ${n.length ? '' : 'disabled'}>Importa ${nu(n.length)} movimenti</button><p class="tiny muted">Se qualcosa non torna, potrai annullare tutta l'importazione da Altro.</p></div>`; }
  apriFoglio('Importa spese', h);
}
function leggiCsv(t) {
  t = t.replace(/^\ufeff/, ''); const l1 = t.split('\n')[0], sep = [';', '\t', ','].sort((a, b) => l1.split(b).length - l1.split(a).length)[0], out = []; let r = [], c = '', q = false;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"') q = true; else if (x === sep) { r.push(c); c = ''; } else if (x === '\n') { r.push(c.replace(/\r$/, '')); out.push(r); r = []; c = ''; } else c += x; }
  if (c || r.length) { r.push(c); out.push(r); } return out;
}
function colonneW(rs) {
  W.testa = rs[0].map(String); W.righe = rs.slice(1).filter(r => r.some(x => String(x ?? '').trim() !== '')); W.col = {}; const usate = new Set();
  ['l', 'k', 'd', 'v', 'p', 'b', 'f', 'n', 'a'].forEach(k => { const c = CAMPI.find(x => x[0] === k), i = W.testa.findIndex((t, j) => !usate.has(j) && c[2].test(norm(t))); W.col[k] = i; if (i >= 0) usate.add(i); }); W.passo = 3; disegnaW();
}
function dist(a, b) { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
function valoriW() {
  const conta = i => { const o = new Map(); W.righe.forEach(r => { const k = i < 0 ? 'Tutte le righe' : String(r[i] ?? '').trim(); o.set(k, (o.get(k) || 0) + 1); }); return [...o].map(([k, n]) => ({ k, n, id: '' })).sort((a, b) => b.n - a.n); };
  W.per = conta(W.col.p); W.voc = conta(W.col.v);
  W.per.forEach(x => { const n = norm(x.k), p = S.persone.find(p => norm(p.nome) === n || String(p.alias || '').split(',').some(a => norm(a) === n && n)); x.id = p ? p.id : ''; });
  W.voc.forEach(x => { const n = nvoce(x.k); if (/\b(rendere|rimbors|restitu|resi)/.test(n)) { x.id = 'R'; return; } const v = S.voci.find(v => nvoce(v.nome) === n) || (n.length > 5 && S.voci.find(v => dist(nvoce(v.nome), n) <= 2)); x.id = v ? v.id : n ? '+' : ''; });
  W.passo = 4; disegnaW();
}
function impronta(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (b >>> 0).toString(36) + '_' + (a >>> 0).toString(36); }
function preparaW() {
  const mp = {}, mv = {}; W.per.forEach(x => mp[x.k] = x.id); W.voc.forEach(x => mv[x.k] = x.id); W.nuoveVoci = []; W.nuovi = []; W.gia = 0; W.ign = 0; W.err = [];
  W.voc.filter(x => x.id === '+').forEach((x, i) => { const nome = x.k.replace(/\s*\((da non dividere|da dividere)\)\s*/i, '').replace(/^\d+[.)\s]+/, '').trim(), v = { id: 'v' + impronta(nvoce(x.k)), nome, icona: '•', desc: '', divide: /da dividere/i.test(x.k) && !/non dividere/i.test(x.k), fissa: 'V', natura: 'B', gruppo: '', ordine: 100 + i, attiva: true, carb: false }; W.nuoveVoci.push(v); mv[x.k] = v.id; });
  const V = Object.assign({}, I().V); W.nuoveVoci.forEach(v => V[v.id] = v); const g = (r, k) => W.col[k] < 0 ? '' : r[W.col[k]] ?? '', giorni = W.righe.map(r => String(g(r, 'd')));
  const us = giorni.some(s => { const m = /^(\d{1,2})\/(\d{1,2})\/\d{4}/.exec(s); return m && +m[2] > 12; }), punto = W.righe.some(r => /^\s*-?\d+\.\d{1,2}\s*$/.test(String(g(r, 'a')))) && !W.righe.some(r => /,/.test(String(g(r, 'a')))), volte = {}, ids = I().ids, div = dividono().map(p => p.id), lotto = 'imp:' + oggi();
  W.righe.forEach((r, i) => {
    const kp = W.col.p < 0 ? 'Tutte le righe' : String(g(r, 'p')).trim(), kv = String(g(r, 'v')).trim(), p = mp[kp], v = mv[kv]; if (!p || !v) { W.ign++; return; }
    const s = String(g(r, 'd')); let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s), d = ''; if (m) d = m[0]; else if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/.exec(s))) d = us ? `${m[3]}-${z2(m[1])}-${z2(m[2])}` : `${m[3]}-${z2(m[2])}-${z2(m[1])}`;
    const cifra = x => typeof x === 'number' ? x : punto ? parseFloat(String(x).replace(/[^\d.\-]/g, '')) : numero(x), a = Math.round(cifra(g(r, 'a')) * 100) / 100; if (!d || !a) { W.err.push(`riga ${i + 2}: ${!d ? 'data' : 'importo'} "${String(g(r, d ? 'a' : 'd')).slice(0, 20)}"`); return; }
    const f0 = [d, nvoce(kv), norm(kp), cent(a)].join('|'), nn = volte[f0] = (volte[f0] || 0) + 1, id = 'i' + impronta(f0 + '|' + nn); if (ids.has(id)) { W.gia++; return; }
    const o = { id, d, p, a, n: String(g(r, 'n')).trim().slice(0, 300), o: lotto };
    if (v === 'R') { const q = persone().length === 2 ? persone().find(x => x.id !== p)?.id : W.rendeA; if (!q || q === p || a < 0) { W.err.push(`riga ${i + 2}: soldi resi, non so a chi`); return; } Object.assign(o, { t: 'R', q }); }
    else { const w = V[v], b = norm(g(r, 'b')), f = norm(g(r, 'f')), l = numero(String(g(r, 'l')).replace('.', ',')), k = numero(String(g(r, 'k')).replace(/\.0$/, '')); Object.assign(o, { t: 'S', v, s: w.divide && div.length ? div.join(',') : p, b: /^non/.test(b) ? 'N' : /^buon/.test(b) ? 'B' : w.natura, f: /^fiss/.test(f) ? 'F' : /^vari/.test(f) ? 'V' : w.fissa }); if (l > 0) o.l = l; if (k > 0) o.k = Math.round(k); }
    W.nuovi.push(o);
  }); W.passo = 5; disegnaW();
}

/* --------------------------------------------------------------- azioni */
const A = {
  vai: x => vai(x), sync: () => sync(true), chiudi, password: chiediPassword,
  entra: async () => { if (await entra($('#a-pw').value)) { chiudi(); disegna(); toast('Ora puoi modificare tutto'); } },
  esciAdmin: () => { chiama({ azione: 'esci' }).catch(() => { }); adm = ''; Q.cosa = 'S'; disegna(); },
  ft: (x, w) => { const f = forma(w); f.t = x; if (x === 'R' && !f.q) f.q = ''; modulo(w); },
  fv: (x, w) => { const f = forma(w), v = I().V[x]; Object.assign(f, { v: x, split: !!v.divide, f: v.fissa, b: v.natura, cerca: '' }); if (!f.s.length) f.s = dividono().map(p => p.id); modulo(w); },
  fc: (x, w) => { const [k, v] = x.split('|'), f = forma(w); f[k] = k === 'split' ? !!v : v; if (k === 'p' && f.q === v) f.q = ''; modulo(w); },
  fs: (x, w) => { const f = forma(w); f.s = f.s.includes(x) ? f.s.filter(p => p !== x) : f.s.concat(x); modulo(w); },
  salvaF: (x, w) => salvaF(w),
  annulla: x => { const m = coda.find(y => y.id === x); if (!m && !cfg.locale) { toast('Già inviata: può correggerla l\'amministratore'); return; } coda = coda.filter(y => y.id !== x); if (cfg.locale) S.mov = S.mov.filter(y => y.id !== x); salva(); chiudi(); disegna(); toast('Annullata'); },
  riprendi: i => { const m = rifiutate.splice(+i, 1)[0]; F = inForma(m); F.id = ''; salva(); disegna(); modulo('F'); }, scarta: i => { if (!confirm('Eliminare definitivamente questa spesa non accettata?')) return; rifiutate.splice(+i, 1); salva(); disegna(); },
  per: x => { Q.per = x; Q.off = 0; mostra = 60; barra(); risultati(); }, off: x => { Q.off += +x; barra(); risultati(); }, base: x => { Q.base = x; barra(); risultati(); }, cosa: x => { Q.cosa = x; mostra = 60; elenco(); },
  fp: x => { Q.persone = !x ? [] : Q.persone.includes(x) ? Q.persone.filter(p => p !== x) : Q.persone.concat(x); barra(); risultati(); }, fqv: x => { Q.voci = Q.voci.includes(x) ? Q.voci.filter(p => p !== x) : Q.voci.concat(x); barra(); risultati(); },
  soloVoce: x => { Q.voci = Q.voci.length === 1 && Q.voci[0] === x ? [] : [x]; barra(); risultati(); window.scrollTo(0, 0); },
  azzera: () => { Object.assign(Q, { persone: [], voci: [], nat: '', fis: '', div: '', gruppo: '', txt: '', min: '', max: '', per: 'anno', off: 0 }); barra(); risultati(); },
  salvaRic: () => { const n = (prompt('Che nome vuoi dare a questa ricerca?') || '').trim(); if (!n) return; cfg.ricerche.push({ nome: n.slice(0, 40), q: Object.assign({}, Q) }); salvaCfg(); barra(); }, usaRic: i => { Q = Object.assign({}, Q, cfg.ricerche[i].q); barra(); risultati(); }, viaRic: i => { cfg.ricerche.splice(+i, 1); salvaCfg(); barra(); },
  altre: () => { mostra += 100; tab === 'debiti' ? debiti() : elenco(); }, csv, conto: x => { conto = x; mostra = 60; debiti(); },
  apri: dettaglio, ripeti: x => { F = inForma(I().vivi.find(m => m.id === x), true); chiudi(); vai('nuova'); modulo('F'); },
  rendi: x => { const [p, q, c] = x.split('|'); F = nuovoF({ t: 'R', p, q, a: chiaro((c / 100).toFixed(2)) }); vai('nuova'); modulo('F'); },
  correggi: x => { if (!isAdm()) return chiediPassword(); editor(inForma(I().vivi.find(m => m.id === x))); },
  eliminaMov: async x => { if (!confirm('Eliminare questo movimento? Resta nel cestino e si può recuperare.')) return; if (await modifica([{ a: 'salva', t: 'mov', r: { id: x, x: true } }], 'Spostato nel cestino')) chiudi(); }, recupera: async x => { if (await modifica([{ a: 'salva', t: 'mov', r: { id: x, x: false } }], 'Recuperato')) chiudi(); },
  saldoIni: () => editor(nuovoF({ t: 'I', p: '', d: oggi().slice(0, 4) + '-01-01' })),
  persona: x => { const p = x ? I().P[x] : { nome: '', divide: true, attiva: true, alias: '', ordine: S.persone.length + 1 }; apriFoglio(x ? 'Modifica persona' : 'Nuova persona', `<div class="card stack">${campo('p-n', 'Nome', p.nome, 'maxlength="40"')}${spunta('p-d', 'Partecipa alle spese divise', p.divide)}${x ? spunta('p-a', 'Attiva (compare quando si aggiunge una spesa)', p.attiva) : ''}${campo('p-al', 'Come si chiama nel vecchio foglio (serve solo per importare)', p.alias)}<p class="tiny muted">Una persona nuova partecipa solo alle spese registrate da ora in poi: quelle passate restano divise com'erano.</p><button class="btn p b" data-a="salvaPersona" data-x="${x}">Salva</button>${adm && x ? `<button class="btn g b" style="color:var(--bad)" data-a="scollegaP" data-x="${x}">Scollega tutti i suoi dispositivi</button>` : ''}${x ? `<button class="btn g b" style="color:var(--bad)" data-a="togli" data-x="persone|${x}">Elimina (solo se non ha movimenti)</button>` : ''}</div>`); },
  salvaPersona: async x => { const nome = $('#p-n').value.trim(); if (!nome) return toast('Scrivi il nome'); if (S.persone.some(p => p.id !== x && norm(p.nome) === norm(nome))) return toast('Esiste già una persona con questo nome'); const r = { id: x || uid('p'), nome, divide: $('#p-d').checked, attiva: x ? $('#p-a').checked : true, alias: $('#p-al').value.trim() }; if (!x) r.ordine = S.persone.length + 1; if (await modifica([{ a: 'salva', t: 'persone', r }], x ? 'Salvato' : adm ? `${nome} aggiunta: ora premi Invita per collegare il suo telefono` : 'Salvato')) { F = null; chiudi(); disegna(); } },
  togli: async x => { const [t, id] = x.split('|'); if (!confirm('Eliminare?')) return; if (await modifica([{ a: 'togli', t, r: { id } }])) { if (S[t].some(r => r.id === id)) toast('Ha già dei movimenti: puoi solo disattivarla'); else { chiudi(); toast('Eliminata'); } } },
  scollegaP: async x => { if (!confirm(`Scollegare tutti i dispositivi di ${pn(x)}? Per rientrare servirà un nuovo invito.`)) return; try { telefoni = (await chiama({ azione: 'scollega', p: x })).telefoni; chiudi(); disegna(); toast('Scollegati'); } catch (e) { toast(e.message); } },
  invita: async x => { try { const j = await chiama({ azione: 'invita', p: x }); telefoni = j.telefoni; altro(); const l = location.href.split('#')[0] + '#invito=' + btoa(JSON.stringify({ u: cfg.url, k: j.k })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); apriFoglio('Invito per ' + pn(x), `<div class="card stack"><p class="small">Manda questo link solo a <b>${esc(pn(x))}</b>: chi lo possiede vede tutte le spese. Se finisce in mani sbagliate, usa "Scollega tutti i suoi dispositivi".</p><textarea id="inv" rows="4" readonly class="small">${esc(l)}</textarea><button class="btn p b" data-a="mandaInv">Condividi il link</button><p class="tiny muted">Su iPhone: prima aggiungere l'app alla schermata Home (Condividi, Aggiungi alla schermata Home), poi aprirla e incollare il link in "Ho ricevuto un invito".</p></div>`); } catch (e) { toast(e.message); } },
  mandaInv: async () => { const t = $('#inv').value; if (navigator.share) { try { await navigator.share({ title: 'Spese di casa', text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } } try { await navigator.clipboard.writeText(t); toast('Link copiato'); } catch (e) { $('#inv').select(); toast('Copia il testo selezionato'); } },
  voce: x => { const v = x ? I().V[x] : { nome: '', icona: '•', divide: false, fissa: 'V', natura: 'B', gruppo: '', attiva: true, desc: '' }; apriFoglio(x ? 'Modifica voce' : 'Nuova voce', `<div class="card stack">${campo('v-n', 'Nome', v.nome, 'maxlength="60"')}<div class="g2">${campo('v-i', 'Simbolo (emoji)', v.icona, 'maxlength="8"')}${scelta('v-g', 'Gruppo', [['', 'Senza gruppo']].concat([...new Set(GRUPPI.concat(S.voci.map(y => y.gruppo).filter(Boolean)))].map(g => [g, g])), v.gruppo)}</div>${campo('v-d', 'Descrizione (facoltativa)', v.desc)}${spunta('v-s', 'Si divide', v.divide)}<div class="g2">${scelta('v-b', 'Proposta: tipo', [['B', 'Buona'], ['N', 'Non buona']], v.natura)}${scelta('v-f', 'Proposta: natura', [['V', 'Variabile'], ['F', 'Fissa']], v.fissa)}</div>${spunta('v-c', 'È carburante (chiede prezzo al litro e km)', v.carb)}${x ? spunta('v-a', 'Visibile quando si aggiunge una spesa', v.attiva) : ''}<p class="tiny muted">Sono le scelte già selezionate per le prossime spese: quelle registrate non cambiano.</p><button class="btn p b" data-a="salvaVoce" data-x="${x}">Salva</button>${x ? `<button class="btn g b" style="color:var(--bad)" data-a="togli" data-x="voci|${x}">Elimina (solo se non ha movimenti)</button>` : ''}</div>`); },
  salvaVoce: async x => {
    const nome = $('#v-n').value.trim(); if (!nome) return toast('Scrivi il nome'); const v = x && I().V[x], r = { id: x || uid('v'), nome, icona: $('#v-i').value.trim() || '•', gruppo: $('#v-g').value, desc: $('#v-d').value.trim(), divide: $('#v-s').checked, natura: $('#v-b').value, fissa: $('#v-f').value, carb: $('#v-c').checked, attiva: x ? $('#v-a').checked : true }; if (!x) r.ordine = S.voci.length + 1; const ops = [{ a: 'salva', t: 'voci', r }];
    if (v && !!v.divide !== r.divide) { const l = I().vivi.filter(m => m.v === x && !m._attesa && divisa(m) !== r.divide), s = dividono().map(p => p.id).join(','); if (l.length && confirm(`Vuoi cambiare anche le ${l.length} spese già registrate con questa voce, così che ${r.divide ? 'si dividano' : 'non si dividano'}? Il debito verrà ricalcolato.\n\nOK = anche quelle passate\nAnnulla = solo le prossime`)) l.forEach(m => ops.push({ a: 'salva', t: 'mov', r: { id: m.id, s: r.divide ? s : m.p } })); }
    if (await modifica(ops, 'Salvato')) { chiudi(); disegna(); }
  },
  ricorr: x => { const r = x ? S.auto.find(y => y.id === x) : { v: '', p: cfg.io, a: '', s: '', f: 'F', b: 'B', giorno: 1, dal: oggi().slice(0, 7), al: '', n: '', attiva: true }, sp = x && divisa(r); apriFoglio('Spesa automatica', `<div class="card stack">${scelta('r-v', 'Voce', S.voci.slice().sort(perOrd).map(v => [v.id, v.nome]), r.v)}${campo('r-a', 'Importo in euro', r.a === '' ? '' : chiaro(Number(r.a).toFixed(2)), 'inputmode="decimal"')}<div class="g2">${scelta('r-p', 'Chi paga', persone().map(p => [p.id, p.nome]), r.p)}${campo('r-g', 'Giorno del mese (1-28)', r.giorno, 'inputmode="numeric"')}</div>${spunta('r-s', 'Si divide in parti uguali', sp)}<div class="g2">${scelta('r-b', 'Tipo', [['B', 'Buona'], ['N', 'Non buona']], r.b)}${scelta('r-f', 'Natura', [['F', 'Fissa'], ['V', 'Variabile']], r.f)}</div><div class="g2"><label class="f">Dal mese<input type="month" id="r-dal" value="${r.dal}"></label><label class="f">Fino al mese (facoltativo)<input type="month" id="r-al" value="${r.al || ''}"></label></div>${campo('r-n', 'Nota', r.n)}${x ? spunta('r-t', 'Attiva', r.attiva) : ''}<p class="tiny muted">Le modifiche valgono per i mesi non ancora registrati. Se due persone pagano quote diverse, crea una spesa automatica per ciascuna e non dividerla.</p><button class="btn p b" data-a="salvaRicorr" data-x="${x}">Salva</button>${x ? `<button class="btn g b" style="color:var(--bad)" data-a="togli" data-x="auto|${x}">Elimina (le spese già registrate restano)</button>` : ''}</div>`); },
  salvaRicorr: async x => { const a = numero($('#r-a').value), g = +$('#r-g').value, p = $('#r-p').value, dal = $('#r-dal').value, al = $('#r-al').value; if (!(a > 0)) return toast('Scrivi l\'importo'); if (!(g >= 1 && g <= 28)) return toast('Il giorno va da 1 a 28'); if (!/^\d{4}-\d{2}$/.test(dal) || (al && !/^\d{4}-\d{2}$/.test(al))) return toast('Scrivi il mese come 2027-01'); const r = { id: x || uid('a'), v: $('#r-v').value, p, a, s: $('#r-s').checked ? dividono().map(y => y.id).join(',') : p, f: $('#r-f').value, b: $('#r-b').value, giorno: g, dal, al, n: $('#r-n').value.trim(), attiva: x ? $('#r-t').checked : true }; if (await modifica([{ a: 'salva', t: 'auto', r }], 'Salvata')) { chiudi(); if (generaAuto()) programma(300); disegna(); } },
  importa, iLeggi: async () => { W.url = $('#i-url').value.trim(); if (!/^https:\/\/docs\.google\.com\/spreadsheets\//.test(W.url)) return toast('Incolla l\'indirizzo di un foglio Google'); toast('Leggo…'); try { const j = await chiama({ azione: 'leggiFoglio', url: W.url }); W.schede = j.schede.filter(s => s.righe > 0); W.passo = 2; disegnaW(); } catch (e) { toast(e.message); } },
  iScheda: async x => { toast('Leggo…'); try { colonneW((await chiama({ azione: 'leggiFoglio', url: W.url, scheda: x }, 120000)).righe); } catch (e) { toast(e.message); } },
  iColonne: () => { CAMPI.forEach(([k]) => W.col[k] = +$('#ic-' + k).value); if (W.col.d < 0 || W.col.a < 0 || W.col.v < 0) return toast('Servono almeno data, importo e voce'); valoriW(); },
  iPrepara: () => { W.per.forEach((x, i) => x.id = $('#ip-' + i).value); W.voc.forEach((x, i) => x.id = $('#iv-' + i).value); W.rendeA = $('#ir') ? $('#ir').value : ''; preparaW(); },
  iFai: async (x, w, b) => { b.disabled = true; const ops = W.nuoveVoci.map(r => ({ a: 'salva', t: 'voci', r })); W.per.filter(y => y.id && W.col.p >= 0).forEach(y => { const p = I().P[y.id], al = String(p.alias || '').split(',').map(s => s.trim()).filter(Boolean); if (norm(p.nome) !== norm(y.k) && !al.some(a => norm(a) === norm(y.k))) { p.alias = al.concat(y.k).join(', '); ops.push({ a: 'salva', t: 'persone', r: { id: p.id, alias: p.alias } }); } }); W.nuovi.forEach(r => ops.push({ a: 'nuovo', t: 'mov', r })); const n = W.nuovi.length; if (await modifica(ops, `Importati ${n} movimenti`, (a, t) => { if ($('#w-av')) $('#w-av').textContent = `Importo ${a} di ${t}…`; })) { chiudi(); disegna(); } else b.disabled = false; },
  annullaImp: async x => { if (confirm('Togliere tutti i movimenti di questa importazione?')) await modifica([{ a: 'togliImportazione', t: 'mov', r: { o: x } }], 'Importazione annullata'); },
  copia: () => scarica(`spese-copia-${oggi()}.json`, JSON.stringify(Object.assign({ app: 'spese-di-casa', versione: 1, il: new Date().toISOString() }, S, { mov: I().vivi.concat(I().canc).map(m => { const o = Object.assign({}, m); delete o._attesa; return o; }) }), null, 1), 'application/json'),
  scollega: () => { if (!confirm(cfg.locale ? 'Cancellare tutti i dati da questo dispositivo? Non esiste un\'altra copia.' : `Scollegare questo dispositivo? I dati restano nel foglio Google.${coda.length ? ` ATTENZIONE: ${coda.length} spese non ancora inviate andranno perse.` : ''}`)) return; Object.values(LS).forEach(k => { try { localStorage.removeItem(k); } catch (e) { } }); location.replace(location.pathname); },
  passaFoglio: () => { if (!confirm('I dati di questo dispositivo vengono messi da parte: potrai caricarli nel foglio dopo aver scritto la password. Continuare?')) return; scrivi(LS.loc, S); Object.assign(cfg, { locale: false, io: '', rev: '' }); S = vuoto(); F = null; salva(); salvaCfg(); disegna(); },
  prova: x => { cfg.locale = true; F = null; if (x) { S = pulisciDati(demo()); cfg.io = 'p1'; } salva(); salvaCfg(); if (x) generaAuto(); disegna(); },
  usaInvito: () => usaInvito($('#w-inv').value),
  collega: async () => { const u = $('#w-url').value.trim(); if (!/^https:\/\/script\.google\.com\/(a\/[^/]+\/)?macros\/s\/[\w-]+\/exec$/.test(u)) return toast('L\'indirizzo deve iniziare con https://script.google.com e finire con /exec'); cfg.url = u; cfg.k = ''; toast('Mi collego…'); if (await entra($('#w-pw').value)) disegna(); },
  caricaPrima: () => caricaDati(leggi(LS.loc, vuoto())),
  iniziaVuoto: async () => { const n = [...new Set($('#w-nomi').value.split(',').map(s => s.trim()).filter(Boolean))]; if (!n.length) return toast('Scrivi almeno un nome'); await caricaDati({ persone: n.map((nome, i) => ({ id: uid('p') + i, nome, divide: true, attiva: true, ordine: i + 1 })), voci: vociBase() }); },
  sonoIo: async x => { if (!cfg.locale) { try { const j = await chiama({ azione: 'invita', p: x }); cfg.k = j.k; telefoni = j.telefoni; } catch (e) { return toast(e.message); } } cfg.io = x; F = null; salvaCfg(); if (generaAuto()) programma(300); disegna(); }
};
async function leggiFile(el) { const f = el.files[0]; if (!f) return ''; const t = await f.text(); el.value = ''; return t; }
const C = {
  q: el => { Q[el.dataset.k] = el.value; if (!['serie', 'pr', 'pc'].includes(el.dataset.k)) barra(); risultati(); }, neg: (el, w) => { forma(w).neg = el.checked; ante(w); }, iCsv: async el => { const r = leggiCsv(await leggiFile(el)); if (r.length < 2) return toast('File vuoto'); colonneW(r); },
  caricaFile: async el => { let d; try { d = JSON.parse(await leggiFile(el)); } catch (e) { return toast('File non leggibile'); } if (d.app !== 'spese-di-casa') return toast('Non è un file di questa app'); if (S.persone.length && !confirm('I dati del file vengono aggiunti a quelli esistenti; quelli con lo stesso codice vengono sostituiti. Continuare?')) return; await caricaDati(d); }
};
function ante(w) { const el = document.querySelector(`[data-form="${w}"] [data-ante]`); if (el) el.innerHTML = anteprima(forma(w)); }
const wd = el => (el.closest('[data-form]') || { dataset: {} }).dataset.form;
document.addEventListener('click', e => { if (e.target.id === 'bg') { if (!E && !W) chiudi(); return; } const b = e.target.closest('[data-a]'); if (b && !b.disabled && A[b.dataset.a]) A[b.dataset.a](b.dataset.x || '', wd(b), b); });
document.addEventListener('change', e => { const c = e.target.dataset && e.target.dataset.c; if (c && C[c]) C[c](e.target, wd(e.target)); });
let tQ = null;
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.i; if (!k) return; if (k[0] === 'q' && k.length > 1) { Q[k.slice(1)] = e.target.value; clearTimeout(tQ); tQ = setTimeout(risultati, 200); return; }
  const w = wd(e.target), f = forma(w); f[k] = e.target.value; if (k === 'cerca') { const g = e.target.parentNode.querySelector('[data-voci]'); if (g) g.innerHTML = vociHtml(f); } else ante(w);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#bg').hidden) chiudi(); if (e.key === 'Enter' && e.target.id === 'a-pw') A.entra(); if (e.key === 'Enter' && e.target.id === 'w-pw') A.collega(); });
function suggerimento(e) { const r = e.target.closest && e.target.closest('[data-tip]'), t = $('#tip'); if (!r) { t.hidden = true; return; } t.innerHTML = grafDati[+r.dataset.tip] || ''; t.hidden = false; const b = r.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, b.left + b.width / 2 - t.offsetWidth / 2)) + 'px'; t.style.top = Math.max(8, b.top - t.offsetHeight + 10) + 'px'; }
['pointerover', 'focusin', 'pointerdown'].forEach(n => document.addEventListener(n, suggerimento)); document.addEventListener('scroll', () => { $('#tip').hidden = true; }, true);

/* ---------------------------------------------------------------- avvio */
function avvia() {
  cfg = Object.assign(cfg, leggi(LS.cfg, {})); S = pulisciDati(leggi(LS.dati, null)); coda = leggi(LS.coda, []); rifiutate = leggi(LS.rif, []); Q = Object.assign(Q, leggi(LS.q, {})); if (Q.cosa === 'X') Q.cosa = 'S'; if (!Array.isArray(coda)) coda = []; if (!Array.isArray(cfg.ricerche)) cfg.ricerche = [];
  const h = location.hash; if (/invito=/.test(h)) { history.replaceState(null, '', location.pathname + location.search); usaInvito(h); }
  if (cfg.locale) generaAuto(); disegna(); sync(false);
  setInterval(() => { if (document.visibilityState === 'visible' && navigator.onLine !== false && $('#bg').hidden) sync(false); }, 90000);
  document.addEventListener('visibilitychange', () => { sync(false); }); addEventListener('online', () => sync(false)); addEventListener('offline', stato);
  let rw = 0; addEventListener('resize', () => { if (innerWidth !== rw) { rw = innerWidth; if (tab === 'analisi' && $('#graf')) analisi(); } });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
}
avvia();
