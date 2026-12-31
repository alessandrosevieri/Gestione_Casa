/**
 * SPESE DI CASA - parte che gira dentro il TUO foglio Google (versione 1.0)
 *
 * In questo file NON c'e' nessuna password e nessun dato personale:
 * puo' stare su GitHub cosi' com'e'. Password e chiavi dei telefoni vengono
 * conservate (cifrate con un'impronta) nelle "Proprieta' dello script".
 *
 * INSTALLAZIONE (i dettagli sono nel file README.md)
 * 1. Crea un foglio Google NUOVO e non condividerlo con nessuno.
 * 2. Estensioni > Apps Script: cancella tutto, incolla questo file, salva.
 * 3. Ricarica il foglio: compare il menu "Spese di casa".
 *    Scegli "1. Imposta la password amministratore".
 * 4. In Apps Script: Esegui il deployment > Nuovo deployment > App web
 *    Esegui come: Me  -  Chi ha accesso: Chiunque
 *    ("Chiunque" serve ai telefoni per raggiungere lo script: senza una chiave
 *    personale o la password lo script non restituisce alcun dato.)
 * 5. Copia l'indirizzo che finisce con /exec e incollalo nell'app.
 *
 * REGOLE DI ACCESSO (controllate qui, non solo nell'app)
 *  - chiave personale : legge tutto, AGGIUNGE spese e rimborsi. Non modifica e non elimina.
 *  - amministratore   : con la password modifica, elimina, importa, gestisce persone e voci.
 */
var CARTELLA_BACKUP = 'Backup Spese di casa';
var FILE_BACKUP = 'spese-copia-di-sicurezza.json';   // un solo file, riscritto ogni notte
var MINUTI_AMMINISTRATORE = 30;   // dopo quanti minuti senza attivita' va riscritta la password
var MAX_OPERAZIONI = 1000;

var TIPI = { S: 'Spesa', R: 'Rimborso', I: 'Saldo iniziale' };
var SCHEMA = {
  persone: { sheet: 'Persone', cols: [
    ['id', 'ID'], ['nome', 'Nome'], ['divide', 'PartecipaAlleSpeseDivise', 'b'], ['attiva', 'Attiva', 'b'], ['ordine', 'Ordine', 'n'], ['alias', 'NomeNelVecchioFoglio']
  ]},
  voci: { sheet: 'Voci', cols: [
    ['id', 'ID'], ['nome', 'Nome'], ['desc', 'Descrizione'], ['icona', 'Icona'], ['divide', 'SiDivide', 'b'],
    ['fissa', 'FissaVariabile'], ['natura', 'BuonaNonBuona'], ['gruppo', 'Gruppo'], ['ordine', 'Ordine', 'n'], ['attiva', 'Attiva', 'b'], ['carb', 'Carburante', 'b']
  ]},
  auto: { sheet: 'Automatiche', cols: [
    ['id', 'ID'], ['v', 'VoceID'], ['p', 'PersonaID'], ['a', 'Importo', 'n'], ['s', 'DivisaTraID'], ['f', 'FissaVariabile'], ['b', 'BuonaNonBuona'],
    ['giorno', 'Giorno', 'n'], ['dal', 'DalMese'], ['al', 'AlMese'], ['n', 'Nota'], ['attiva', 'Attiva', 'b']
  ]},
  mov: { sheet: 'Movimenti', cols: [
    ['d', 'Data', 'd'], ['t', 'Tipo'], ['pn', 'Persona'], ['qn', 'AChi'], ['vn', 'Voce'], ['a', 'Importo', 'n'], ['sn', 'DivisaTra'], ['n', 'Nota'],
    ['f', 'FissaVariabile'], ['b', 'BuonaNonBuona'], ['l', 'PrezzoLitro', 'n'], ['k', 'KmAuto', 'n'], ['id', 'ID'], ['p', 'PersonaID'], ['q', 'AChiID'], ['v', 'VoceID'], ['s', 'DivisaTraID'],
    ['o', 'Origine'], ['c', 'InseritoIl'], ['u', 'InseritoDaID'], ['m', 'ModificatoIl'], ['x', 'Eliminato', 'b'], ['w', 'AutoDiID']
  ]}
};
var COLONNE_AGGIUNTE = { Movimenti: ['AutoDiID'] };   // arrivate con gli aggiornamenti: si creano da sole nei fogli gia' in uso
var FV = { F: 'Fissa', V: 'Variabile' }, BN = { B: 'Buona', N: 'Non buona' };

/* ------------------------------------------------------------------ menu */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Spese di casa')
    .addItem('1. Imposta la password amministratore', 'impostaPassword')
    .addItem('2. Attiva il backup notturno', 'attivaBackup')
    .addItem('Disattiva il backup notturno', 'disattivaBackup')
    .addSeparator()
    .addItem('Scollega tutti i telefoni', 'scollegaTutti')
    .addToUi();
}
/** Se correggi qualcosa a mano nel foglio, i telefoni se ne accorgono alla sincronizzazione successiva. */
function onEdit() { nuovaRev_(); }

function impostaPassword() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Password amministratore', 'Scrivi una password di almeno 10 caratteri, diversa da quelle che usi altrove:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var pw = String(r.getResponseText() || '').trim();
  if (pw.length < 10) { ui.alert('Password troppo corta: servono almeno 10 caratteri. Riprova.'); return; }
  salvaPassword_(pw);
  prepara_(SpreadsheetApp.getActiveSpreadsheet());
  ui.alert('Fatto. Ora in Apps Script: Esegui il deployment > Nuovo deployment > App web (Esegui come: Me, Accesso: Chiunque).');
}
function salvaPassword_(pw) {
  var sale = Utilities.getUuid();
  props_().setProperties({ PW_SALE: sale, PW: impronta_(sale, pw), PW_VER: Utilities.getUuid() });
  CacheService.getScriptCache().remove('ERRORI');
}
function scollegaTutti() {
  var ui = SpreadsheetApp.getUi();
  if (ui.alert('Scollegare tutti i telefoni?', 'Nessun dato viene cancellato, ma ognuno avra\' bisogno di un nuovo link di invito.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  var all = props_().getProperties();
  Object.keys(all).forEach(function (k) { if (k.indexOf('K_') === 0) props_().deleteProperty(k); });
  props_().setProperty('PW_VER', Utilities.getUuid());
  ui.alert('Fatto.');
}

/* -------------------------------------------------------------- richieste */
function doGet() { return out_({ ok: 1, messaggio: 'Spese di casa: collegamento attivo. Usa l\'app per vedere i dati.' }); }

function doPost(e) {
  var b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_(no_('Richiesta non valida')); }
  if (!b || typeof b !== 'object') return out_(no_('Richiesta non valida'));
  try { return out_(gestisci_(b)); }
  catch (err) { return out_(no_(String((err && err.message) || err))); }
}

function gestisci_(b) {
  var io = chi_(b.k), adm = eAdmin_(b.adm);
  if (b.azione === 'entra') return conLock_(function () { return entra_(b, io); });
  if (!io && !adm) return no_(b.k ? 'Questo telefono non e\' piu\' collegato: chiedi un nuovo link all\'amministratore' : 'Accesso negato', 'CHIAVE');

  if (b.azione === 'sync') {
    var ops = Array.isArray(b.ops) ? b.ops : [];
    if (ops.length > MAX_OPERAZIONI) return no_('Troppe operazioni in un solo invio');
    if (!ops.length && b.rev && b.rev === rev_()) return { ok: 1, rev: b.rev, uguale: 1, io: io, adm: adm };
    return conLock_(function () {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var res = ops.length ? applica_(ss, ops.map(function (r) { return { a: 'nuovo', t: 'mov', r: r }; }), io, false) : { rifiutati: [] };
      return risposta_(ss, io, adm, res);
    });
  }

  // da qui in poi serve la password
  if (!adm) return no_('Serve la password di amministratore', 'ADMIN');
  switch (b.azione) {
    case 'modifica': return conLock_(function () {
      if (!Array.isArray(b.ops) || b.ops.length > MAX_OPERAZIONI) return no_('Operazioni non valide');
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var res = applica_(ss, b.ops, io, true);
      return b.breve ? { ok: 1, rifiutati: res.rifiutati } : risposta_(ss, io, adm, res);
    });
    case 'invita': return conLock_(function () {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      if (!carica_(ss, 'persone').perId[String(b.p)]) return no_('Persona inesistente');
      var k = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
      props_().setProperty('K_' + sha_(k), JSON.stringify({ p: String(b.p), il: new Date().toISOString() }));
      return { ok: 1, k: k, telefoni: telefoni_() };
    });
    case 'scollega': return conLock_(function () {
      var all = props_().getProperties();
      Object.keys(all).forEach(function (k) {
        if (k.indexOf('K_') === 0 && JSON.parse(all[k]).p === String(b.p)) props_().deleteProperty(k);
      });
      return { ok: 1, telefoni: telefoni_() };
    });
    case 'telefoni': return { ok: 1, telefoni: telefoni_() };
    case 'esci': CacheService.getScriptCache().remove('A_' + sha_(String(b.adm))); return { ok: 1 };
    case 'leggiFoglio': return leggiFoglio_(b);
  }
  return no_('Azione sconosciuta');
}

function entra_(b, io) {
  var c = CacheService.getScriptCache(), n = Number(c.get('ERRORI') || 0), p = props_();
  if (!p.getProperty('PW')) return no_('Prima imposta la password dal menu "Spese di casa" del foglio Google');
  if (n >= 8) return no_('Troppi tentativi sbagliati: riprova tra 15 minuti');
  if (impronta_(p.getProperty('PW_SALE'), String(b.pw || '').trim()) !== p.getProperty('PW')) {
    c.put('ERRORI', String(n + 1), 900);
    return no_('Password sbagliata');
  }
  c.remove('ERRORI');
  var t = Utilities.getUuid() + Utilities.getUuid();
  c.put('A_' + sha_(t), p.getProperty('PW_VER'), MINUTI_AMMINISTRATORE * 60);
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var r = risposta_(ss, io, true, { rifiutati: [] });
  r.token = t; r.telefoni = telefoni_();
  return r;
}
function eAdmin_(t) {
  if (!t) return false;
  var c = CacheService.getScriptCache(), key = 'A_' + sha_(String(t)), v = c.get(key), ver = props_().getProperty('PW_VER');
  if (!v || v !== ver) return false;
  c.put(key, v, MINUTI_AMMINISTRATORE * 60);
  return true;
}
function chi_(k) {
  if (!k) return '';
  var v = props_().getProperty('K_' + sha_(String(k)));
  return v ? JSON.parse(v).p : '';
}
function telefoni_() {
  var all = props_().getProperties(), o = {};
  Object.keys(all).forEach(function (k) { if (k.indexOf('K_') === 0) { var p = JSON.parse(all[k]).p; o[p] = (o[p] || 0) + 1; } });
  return o;
}
function risposta_(ss, io, adm, res) {
  prepara_(ss);
  var data = {};
  Object.keys(SCHEMA).forEach(function (t) {
    data[t] = carica_(ss, t).righe.map(function (r) {
      var o = {};
      Object.keys(r).forEach(function (k) {
        if (k === 'pn' || k === 'qn' || k === 'vn' || k === 'sn') return;
        if (k.charAt(0) === '_' || r[k] === '' || ((k === 'x' || k === 'l' || k === 'k') && !r[k])) return;
        o[k] = r[k];
      });
      return o;
    });
  });
  return { ok: 1, ver: 2, rev: rev_(), io: io, adm: adm, dati: data, rifiutati: res.rifiutati };
}

/* --------------------------------------------------------- scrittura dati */
/** ops: {a:'nuovo'|'salva'|'togli'|'togliImportazione', t:tabella, r:record}. */
function applica_(ss, ops, io, adm) {
  prepara_(ss);
  var rif = [], T = {}, ora = new Date().toISOString(), registro = [], rinomina = false, toccato = false;
  Object.keys(SCHEMA).forEach(function (t) { T[t] = carica_(ss, t); T[t].nuove = []; T[t].cambiate = {}; });
  var ordine = { persone: 0, voci: 1, auto: 2, mov: 3 };
  ops = ops.filter(function (o) { return o && typeof o === 'object' && SCHEMA.hasOwnProperty(o.t) && o.r && typeof o.r === 'object'; });
  ops.map(function (o, i) { return [o, i]; }).sort(function (x, y) { return ordine[x[0].t] - ordine[y[0].t] || x[1] - y[1]; }).forEach(function (w) {
    var op = w[0], tb = T[op.t], id = String(op.r.id || '');
    if (!adm && !(op.a === 'nuovo' && op.t === 'mov')) { rif.push({ id: id, perche: 'non consentito' }); return; }

    if (op.a === 'togliImportazione') {
      var via = tb.righe.filter(function (r) { return r.o && r.o === String(op.r.o); });
      if (via.length) { tb.togli = tb.togli || {}; via.forEach(function (r) { tb.togli[r.id] = 1; delete tb.perId[r.id]; }); toccato = true;
        registro.push([ora, nome_(T, io), 'Annullata importazione', String(op.r.o), via.length + ' righe']); }
      return;
    }
    if (!/^[A-Za-z0-9_-]{2,60}$/.test(id)) { rif.push({ id: id, perche: 'codice non valido' }); return; }
    var prima = tb.perId[id];
    if (op.a === 'togli') {
      if (op.t === 'mov' || !prima) { rif.push({ id: id, perche: 'non eliminabile' }); return; }
      var usata = op.t !== 'auto' && T.mov.righe.concat(T.mov.nuove, T.auto.righe, T.auto.nuove).some(function (m) { return m.v === id || m.p === id || m.q === id || m.w === id || (',' + m.s + ',').indexOf(',' + id + ',') >= 0; });
      if (usata) { rif.push({ id: id, perche: 'ha gia\' dei movimenti: puoi solo disattivarla' }); return; }
      tb.togli = tb.togli || {}; tb.togli[id] = 1; delete tb.perId[id]; toccato = true;
      registro.push([ora, nome_(T, io), 'Eliminato ' + op.t, id, JSON.stringify(prima)]);
      return;
    }
    if (op.a === 'nuovo' && prima) return;            // gia' ricevuto: era un reinvio
    var r = {}, k;
    if (prima) for (k in prima) r[k] = prima[k];
    SCHEMA[op.t].cols.forEach(function (c) { if (op.r[c[0]] !== undefined && op.r[c[0]] !== null) r[c[0]] = op.r[c[0]]; });
    r = pulisci_(op.t, r);
    var err = controlla_(op.t, r, T);
    if (err) { rif.push({ id: id, perche: err }); return; }
    if (op.t === 'mov') {
      if (!adm) { r.c = ora; r.u = io; r.m = ''; r.x = false; r.o = r.o === 'auto' ? 'auto' : ''; }
      else { r.c = r.c || ora; r.u = r.u || io; if (prima) r.m = ora; }
    }
    if (prima) {
      var com = JSON.stringify(prima);
      if ((op.t === 'persone' || op.t === 'voci') && prima.nome !== r.nome) rinomina = true;
      for (k in r) prima[k] = r[k];
      if (tb.nuove.indexOf(prima) < 0) tb.cambiate[id] = 1;
      registro.push([ora, nome_(T, io), (op.t === 'mov' && r.x ? 'Eliminato' : 'Modificato') + ' ' + op.t, id, com]);
    } else { tb.nuove.push(r); tb.perId[id] = r; }
    toccato = true;
  });

  if (!toccato) return { rifiutati: rif };
  Object.keys(SCHEMA).forEach(function (t) {
    var tb = T[t];
    if (t === 'mov') tb.righe.concat(tb.nuove).forEach(function (m) {
      if (!rinomina && !tb.cambiate[m.id] && tb.nuove.indexOf(m) < 0) return;
      m.pn = nome_(T, m.p); m.qn = nome_(T, m.q); m.vn = (T.voci.perId[m.v] || {}).nome || '';
      m.sn = String(m.s || '').split(',').filter(String).map(function (i) { return nome_(T, i); }).join(', ');
    });
    var n = Object.keys(tb.cambiate).length;
    if (tb.togli || n > 15 || (rinomina && t === 'mov')) riscrivi_(tb);
    else {
      tb.righe.forEach(function (r) { if (tb.cambiate[r.id]) tb.sh.getRange(r._riga, 1, 1, tb.larg).setValues([riga_(tb, r)]); });
      aggiungi_(tb);
    }
  });
  if (registro.length) {
    var sh = ss.getSheetByName('Registro');
    if (registro.length > 60) registro = registro.slice(0, 60).concat([[ora, nome_(T, io), 'Altre modifiche nello stesso invio', '', String(registro.length - 60)]]);
    var da = sh.getLastRow() + 1;
    righeMinime_(sh, da + registro.length - 1);
    sh.getRange(da, 1, registro.length, 5).setNumberFormat('@').setValues(registro.map(function (x) { return x.map(testo_); }));
  }
  nuovaRev_();
  return { rifiutati: rif };
}
function nome_(T, id) { return id && T.persone.perId[id] ? T.persone.perId[id].nome : ''; }

function pulisci_(t, r) {
  var o = {};
  SCHEMA[t].cols.forEach(function (c) {
    var v = r[c[0]];
    if (v === undefined || v === null) v = '';
    if (c[2] === 'n') { v = Number(String(v).replace(',', '.')); if (!isFinite(v)) v = 0; if (c[0] === 'a') v = Math.round(v * 100) / 100; }
    else if (c[2] === 'b') v = vero_(v);
    else v = String(v).trim().slice(0, 500);
    o[c[0]] = v;
  });
  if (r._riga) { o._riga = r._riga; o._orig = r._orig; }
  return o;
}
function controlla_(t, r, T) {
  if (t === 'persone') return r.nome ? '' : 'manca il nome';
  if (t === 'voci') {
    if (!r.nome) return 'manca il nome della voce';
    if (!FV[r.fissa]) return 'indica se fissa o variabile';
    if (!BN[r.natura]) return 'indica se buona o non buona';
    return '';
  }
  if (t === 'auto') {
    if (!/^\d{4}-\d{2}$/.test(r.dal) || (r.al && !/^\d{4}-\d{2}$/.test(r.al))) return 'mese non valido';
    if (!(r.giorno >= 1 && r.giorno <= 28)) return 'giorno non valido (1-28)';
    r.t = 'S';
  } else {
    if (!TIPI[r.t]) return 'tipo non valido';
    if (!dataValida_(r.d)) return 'data non valida';
  }
  if (!r.a || Math.abs(r.a) > 10000000) return 'importo non valido';
  if (!T.persone.perId[r.p]) return 'persona non trovata';
  if (r.t === 'S') {
    if (!T.voci.perId[r.v]) return 'voce non trovata';
    if (!FV[r.f]) return 'indica se fissa o variabile';
    if (!BN[r.b]) return 'indica se buona o non buona';
    var ids = r.s.split(',').filter(String), visti = {};
    if (!ids.length) return 'manca chi partecipa alla spesa';
    for (var i = 0; i < ids.length; i++) { if (!T.persone.perId[ids[i]] || visti[ids[i]]) return 'partecipanti non validi'; visti[ids[i]] = 1; }
    r.q = '';
    if (r.w && !T.persone.perId[r.w]) return 'auto non trovata';
  } else {
    if (!T.persone.perId[r.q] || r.q === r.p) return 'indica due persone diverse';
    if (r.a < 0) return 'importo non valido';
    r.v = ''; r.s = ''; r.f = ''; r.b = ''; r.l = 0; r.k = 0; r.w = '';
  }
  return '';
}
function dataValida_(s) {
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false;
  var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return +m[1] >= 1990 && +m[1] <= 2100 && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

/* --------------------------------------------------------- fogli e righe */
function prepara_(ss) {
  Object.keys(SCHEMA).forEach(function (t) { foglio_(ss, SCHEMA[t].sheet, SCHEMA[t].cols); });
  foglio_(ss, 'Registro', [['', 'Quando'], ['', 'Chi'], ['', 'Cosa'], ['', 'ID'], ['', 'Prima']]);
}
function foglio_(ss, nome, cols) {
  var sh = ss.getSheetByName(nome);
  if (sh && sh.getLastRow() > 0) {
    (COLONNE_AGGIUNTE[nome] || []).forEach(function (t) {
      var n = sh.getLastColumn();
      if (sh.getRange(1, 1, 1, n).getValues()[0].map(String).indexOf(t) >= 0) return;
      if (sh.getMaxColumns() < n + 1) sh.insertColumnsAfter(sh.getMaxColumns(), 1);
      sh.getRange(1, n + 1, sh.getMaxRows(), 1).setNumberFormat('@');
      sh.getRange(1, n + 1, 1, 1).setValues([[t]]).setFontWeight('bold').setBackground('#e4ebf5');
    });
    return sh;
  }
  if (!sh) sh = ss.insertSheet(nome);
  if (sh.getMaxColumns() < cols.length) sh.insertColumnsAfter(sh.getMaxColumns(), cols.length - sh.getMaxColumns());
  cols.forEach(function (c, i) { sh.getRange(1, i + 1, sh.getMaxRows(), 1).setNumberFormat(formato_(c)); });
  sh.getRange(1, 1, 1, cols.length).setValues([cols.map(function (c) { return c[1]; })]).setFontWeight('bold').setBackground('#e4ebf5');
  sh.setFrozenRows(1);
  return sh;
}
/** Legge una tabella cercando le colonne per titolo: puoi spostarle o aggiungerne di tue. */
function carica_(ss, t) {
  var sc = SCHEMA[t], sh = ss.getSheetByName(sc.sheet);
  var tb = { t: t, sh: sh, col: {}, larg: Math.max(sh.getLastColumn(), 1), righe: [], perId: {} };
  var vals = sh.getRange(1, 1, Math.max(sh.getLastRow(), 1), tb.larg).getValues(), testa = vals[0].map(String);
  sc.cols.forEach(function (c) {
    var i = testa.indexOf(c[1]);
    if (i < 0) throw new Error('Nel foglio "' + sc.sheet + '" manca la colonna "' + c[1] + '": ripristina il titolo');
    tb.col[c[0]] = i;
  });
  tb.testa = vals[0];
  var tz = ss.getSpreadsheetTimeZone();
  for (var i = 1; i < vals.length; i++) {
    var v = vals[i];
    if (!String(v[tb.col.id]).trim()) continue;       // righe senza ID: ignorate
    var r = { _riga: i + 1, _orig: v };
    sc.cols.forEach(function (c) {
      var x = v[tb.col[c[0]]];
      if (x instanceof Date) x = Utilities.formatDate(x, tz, c[2] === 'd' ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm:ss');
      if (c[2] === 'n') x = numero_(x);
      else if (c[2] === 'b') x = vero_(x);
      else x = String(x).trim();
      if (c[2] === 'd') { var m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(x); if (m) x = m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); }
      r[c[0]] = x;
    });
    if (t === 'mov') r.t = codice_(TIPI, r.t);
    if (t === 'mov' || t === 'auto') { r.f = codice_(FV, r.f); r.b = codice_(BN, r.b); }
    if (t === 'voci') { r.fissa = codice_(FV, r.fissa); r.natura = codice_(BN, r.natura); }
    tb.righe.push(r); tb.perId[r.id] = r;
  }
  return tb;
}
function numero_(x) {
  if (typeof x === 'number') return x;
  var s = String(x).replace(/[^\d,.\-]/g, '');
  if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  var n = Number(s); return isFinite(n) ? n : 0;
}
function codice_(mappa, v) { for (var k in mappa) if (mappa[k] === v || k === v) return k; return ''; }
function riga_(tb, r) {
  var out = r._orig ? r._orig.slice() : [];
  while (out.length < tb.larg) out.push('');
  SCHEMA[tb.t].cols.forEach(function (c) {
    var v = r[c[0]];
    if (c[2] === 'n') v = Number(v) || 0;
    else if (c[2] === 'b') v = c[0] === 'x' ? (v ? 'SI' : '') : (v ? 'SI' : 'NO');
    else if (tb.t === 'mov' && c[0] === 't') v = TIPI[v];
    else if (c[0] === 'f' || c[0] === 'fissa') v = FV[v] || '';
    else if (c[0] === 'b' || c[0] === 'natura') v = BN[v] || '';
    else v = testo_(v);
    out[tb.col[c[0]]] = v;
  });
  return out;
}
/** Un testo che inizia con = + - @ potrebbe diventare una formula: lo spazio davanti lo impedisce. */
function testo_(v) { v = String(v === undefined || v === null ? '' : v); return /^[=+\-@]/.test(v) ? ' ' + v : v; }
function aggiungi_(tb) {
  if (!tb.nuove.length) return;
  var da = tb.sh.getLastRow() + 1;
  righeMinime_(tb.sh, da + tb.nuove.length - 1);
  formati_(tb, da, tb.nuove.length);
  tb.sh.getRange(da, 1, tb.nuove.length, tb.larg).setValues(tb.nuove.map(function (r) { return riga_(tb, r); }));
}
function riscrivi_(tb) {
  var tutte = tb.righe.filter(function (r) { return !(tb.togli && tb.togli[r.id]); }).concat(tb.nuove);
  var prima = tb.sh.getLastRow() - 1;
  righeMinime_(tb.sh, tutte.length + 1);
  if (tutte.length) {
    formati_(tb, 2, tutte.length);
    tb.sh.getRange(2, 1, tutte.length, tb.larg).setValues(tutte.map(function (r) { return riga_(tb, r); }));
  }
  if (prima > tutte.length) tb.sh.getRange(2 + tutte.length, 1, prima - tutte.length, tb.larg).clearContent();
}
function formati_(tb, da, n) {
  SCHEMA[tb.t].cols.forEach(function (c) { tb.sh.getRange(da, tb.col[c[0]] + 1, n, 1).setNumberFormat(formato_(c)); });
}
function formato_(c) { return c[0] === 'a' ? '#,##0.00' : c[0] === 'l' ? '0.000' : c[2] === 'n' ? '0' : '@'; }
function righeMinime_(sh, n) { var m = sh.getMaxRows(); if (m < n) sh.insertRowsAfter(m, n - m); }

/* -------------------------------- lettura del vecchio foglio (modulo Google) */
function leggiFoglio_(b) {
  var ss = b.url ? SpreadsheetApp.openByUrl(String(b.url)) : SpreadsheetApp.getActiveSpreadsheet();
  var nostri = b.url && ss.getId() !== SpreadsheetApp.getActiveSpreadsheet().getId() ? [] : ['Persone', 'Voci', 'Automatiche', 'Movimenti', 'Registro'];
  var schede = ss.getSheets().map(function (s) { return { nome: s.getName(), righe: Math.max(0, s.getLastRow() - 1) }; })
    .filter(function (s) { return nostri.indexOf(s.nome) < 0; });
  if (!b.scheda) return { ok: 1, titolo: ss.getName(), schede: schede };
  var sh = ss.getSheetByName(String(b.scheda));
  if (!sh || sh.getLastRow() < 2) return no_('La scheda e\' vuota');
  var tz = ss.getSpreadsheetTimeZone();
  var v = sh.getRange(1, 1, Math.min(sh.getLastRow(), 20001), Math.min(sh.getLastColumn(), 60)).getValues();
  return { ok: 1, titolo: ss.getName(), righe: v.map(function (r) {
    return r.map(function (x) { return x instanceof Date ? Utilities.formatDate(x, tz, 'yyyy-MM-dd HH:mm:ss') : x; });
  }) };
}

/* ---------------------------------------------------------------- backup */
/** Un solo file, sempre lo stesso: si ripristina dall'app con "Ripristina da una copia di sicurezza". */
function backupGiornaliero() {
  var l = LockService.getScriptLock();
  if (!l.tryLock(60000)) throw new Error('Foglio occupato: il backup verra\' rifatto la prossima notte');
  try {
    var dati = risposta_(SpreadsheetApp.getActiveSpreadsheet(), '', true, { rifiutati: [] }).dati;
    if (!dati.persone.length) return false;           // foglio vuoto: non si cancella la copia buona
    dati.app = 'spese-di-casa'; dati.versione = 1; dati.il = new Date().toISOString();
    var testo = JSON.stringify(dati);
    var it = DriveApp.getFoldersByName(CARTELLA_BACKUP);
    var cart = it.hasNext() ? it.next() : DriveApp.createFolder(CARTELLA_BACKUP);
    var f = cart.getFilesByName(FILE_BACKUP);
    if (f.hasNext()) f.next().setContent(testo); else cart.createFile(FILE_BACKUP, testo, 'application/json');
    return true;
  } finally { l.releaseLock(); }
}
function togliBackup_() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'backupGiornaliero') ScriptApp.deleteTrigger(t); });
}
function attivaBackup() {
  togliBackup_();
  ScriptApp.newTrigger('backupGiornaliero').timeBased().everyDays(1).atHour(3).create();
  var fatto = backupGiornaliero();
  SpreadsheetApp.getUi().alert('Backup attivato: ogni notte viene aggiornato un solo file, "' + FILE_BACKUP + '", nella cartella "' + CARTELLA_BACKUP + '" del tuo Drive.' +
    (fatto ? ' La prima copia e\' gia\' pronta.' : ' Il foglio e\' ancora vuoto: la prima copia arrivera\' dopo che avrai caricato i dati.'));
}
function disattivaBackup() {
  togliBackup_();
  SpreadsheetApp.getUi().alert('Backup disattivato. Le copie gia\' fatte restano nel tuo Drive.');
}

/* --------------------------------------------------------------- utilita' */
function props_() { return PropertiesService.getScriptProperties(); }
function rev_() { return props_().getProperty('REV') || '0'; }
function nuovaRev_() { props_().setProperty('REV', Date.now().toString(36) + Math.random().toString(36).slice(2, 6)); }
function conLock_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(25000)) return no_('Foglio occupato da un altro telefono: riprova tra poco');
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); }
}
function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function impronta_(sale, pw) { var h = sale + pw; for (var i = 0; i < 100; i++) h = sha_(sale + h); return h; }
function vero_(v) { var s = String(v).toLowerCase().trim(); return v === true || s === 'si' || s === 'sì' || s === 'true' || s === '1'; }
function no_(m, codice) { return { ok: 0, errore: m, codice: codice || '' }; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
