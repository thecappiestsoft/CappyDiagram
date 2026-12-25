/* CappyDiagram · moduł E/R: encje, związki z liczebnością (kurza stopka / Chen), SQL w 4 dialektach, DBML, Mermaid */
'use strict';
(function () {
const { t, esc, measure, FONT, MONO, uid, one, num } = KD;
const HEAD = 32, ROW = 22;
const TYPES = ['INT', 'INT UNSIGNED', 'TINYINT', 'SMALLINT', 'BIGINT', 'DECIMAL(8,2)', 'FLOAT', 'DOUBLE', 'CHAR(2)', 'VARCHAR(30)', 'VARCHAR(50)', 'VARCHAR(100)', 'VARCHAR(255)', 'TEXT', 'DATE', 'DATETIME', 'TIMESTAMP', 'TIME', 'YEAR', 'BOOLEAN', "ENUM('a','b')", 'BLOB', 'JSON'];
KD.ER_TYPES = TYPES;
const CARDS = ['1', '0..1', '1..N', '0..N'];
const many = c => /N|M|\*/i.test(String(c));
const opt = c => String(c).startsWith('0');
const cardWord = (c, plural) => {
  c = String(c).toUpperCase();
  if (c === '1') return t('dokładnie jeden', 'exactly one');
  if (c === '0..1') return t('zero albo jeden', 'zero or one');
  if (opt(c)) return t('zero lub wiele', 'zero or many');
  return t('jeden lub wiele', 'one or many');
};
KD.cardWord = cardWord;
const keyIcon = (x, y, col) => `<g transform="translate(${x},${y})"><circle cx="4" cy="0" r="3.4" fill="none" stroke="${col}" stroke-width="1.8"/><path d="M7.2 0H14M11 0V3M13.4 0V2.4" stroke="${col}" stroke-width="1.8" fill="none" stroke-linecap="round"/></g>`;
const linkIcon = (x, y, col) => `<g transform="translate(${x},${y})"><path d="M1 0.5a3 3 0 0 1 3-3h2.5M13 -0.5a3 3 0 0 1-3 3H7.5M4.5 0H9.5" stroke="${col}" stroke-width="1.7" fill="none" stroke-linecap="round"/></g>`;

/* ---------- encja ---------- */
KD.shape('er.entity', {
  mod: 'er', name: () => t('Tabela (encja)', 'Table (entity)'), w: 210, h: 100, geo: 'round', noText: true,
  text: () => t('tabela', 'table'),
  data: () => ({ attrs: [{ n: 'id', t: 'INT UNSIGNED', pk: true, ai: true, nn: true }] }),
  st: { fill: '#4f46e5', stroke: '#c7d2fe', color: '#1e293b', r: 10 },
  auto(n) {
    const A = n.d.attrs || (n.d.attrs = []);
    let w = Math.max(150, measure(n.text, 14, true) + 40);
    for (const a of A) w = Math.max(w, 46 + measure(a.n, 12.5, a.pk) + 16 + measure(String(a.t || '').toLowerCase(), 11, false, false, true) + 14);
    n.w = Math.max(n.w || 0, Math.ceil(w)); n.h = HEAD + Math.max(1, A.length) * ROW + 8;
  },
  draw(n, st, o) {
    const A = n.d.attrs || []; const r = Math.min(st.r, 12); const head = st.fill;
    let s = `<rect width="${n.w}" height="${n.h}" rx="${r}" fill="#ffffff" stroke="${st.stroke}" stroke-width="1.4"${st.shadow && !o.flat ? ' filter="url(#kdSh)"' : ''}/>`;
    s += `<path d="M0 ${r}Q0 0 ${r} 0H${n.w - r}Q${n.w} 0 ${n.w} ${r}V${HEAD}H0Z" fill="${head}"/>`;
    if (!o.flat) s += `<path d="M0 ${r}Q0 0 ${r} 0H${n.w - r}Q${n.w} 0 ${n.w} ${r}V${HEAD}H0Z" fill="url(#kdGl)"/>`;
    s += `<text x="${n.w / 2}" y="${HEAD / 2 + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${textOn(head)}" font-family="${esc(FONT)}">${esc(n.text)}</text>`;
    A.forEach((a, i) => {
      const y = HEAD + 4 + i * ROW, cy = y + ROW / 2;
      if (i % 2) s += `<rect x="1" y="${y}" width="${n.w - 2}" height="${ROW}" fill="#f8fafc"/>`;
      if (a.pk) s += keyIcon(9, cy, '#d97706'); else if (a.fk) s += linkIcon(9, cy, '#0284c7'); else s += `<circle cx="15" cy="${cy}" r="2.6" fill="${a.nn ? '#94a3b8' : 'none'}" stroke="#94a3b8" stroke-width="1.2"/>`;
      if (a.pk && a.fk) s += linkIcon(9, cy + 7, '#0284c7');
      s += `<text x="32" y="${cy + 4.5}" font-size="12.5" fill="#1e293b"${a.pk ? ' font-weight="700"' : ''}${a.uq && !a.pk ? ' font-style="italic"' : ''} font-family="${esc(FONT)}">${esc(a.n)}</text>`;
      s += `<text x="${n.w - 10}" y="${cy + 4}" text-anchor="end" font-size="11" fill="#64748b" font-family="${esc(MONO)}">${esc(String(a.t || '').toLowerCase())}${a.ai ? ' ⁺' : ''}</text>`;
    });
    return s;
  },
  textBox: n => ({ x: 8, y: 4, w: n.w - 16, h: HEAD - 8 }),
});
function textOn(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#fff'; const v = parseInt(m[1], 16); const l = 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255); return l > 160 ? '#1e293b' : '#ffffff'; }
KD.textOn = textOn;
KD.shape('er.view', {
  mod: 'er', name: () => t('Widok (VIEW)', 'View'), w: 170, h: 70, geo: 'round', text: () => t('widok', 'view'),
  st: { fill: '#f0fdfa', stroke: '#0d9488', dash: '6 4', r: 12, bold: true },
});

/* ---------- związek ---------- */
function rowY(n, name) { const i = (n.d.attrs || []).findIndex(a => a.n.toLowerCase() === String(name || '').toLowerCase()); return i < 0 ? null : n.y + HEAD + 4 + i * ROW + ROW / 2; }
function relRows(e, A, B) {
  // strona „jeden” – klucz główny, strona „wiele” – klucz obcy
  const [P, C] = parentChild(e, A, B); const pk = (P.d.attrs || []).find(a => a.pk);
  const fkName = e.d.fk || guessFk(P, C);
  const yP = pk ? rowY(P, pk.n) : null, yC = fkName ? rowY(C, fkName) : null;
  return P === A ? [yP, yC] : [yC, yP];
}
function parentChild(e, A, B) { return many(e.d.ca) && !many(e.d.cb) ? [B, A] : [A, B]; }
function stem(name) { return String(name).toLowerCase().replace(/(ies)$/, 'y').replace(/(es|s|e|y|i|a|owie)$/, ''); }
function guessFk(P, C) {
  const pk = (P.d.attrs || []).find(a => a.pk); if (!pk) return null; const s = stem(P.text);
  const c = (C.d.attrs || []).find(a => a.fk && a.n.toLowerCase().startsWith(s.slice(0, Math.max(3, s.length - 1)))) || (C.d.attrs || []).find(a => a.n.toLowerCase() === `${s}_${pk.n}`.toLowerCase());
  return c ? c.n : null;
}
KD.edgeType('er.rel', {
  mod: 'er', name: () => t('Związek', 'Relationship'), cardLabels: true, data: { ca: '1', cb: '0..N' },
  ends: e => [KD.crowKind(e.d.ca), KD.crowKind(e.d.cb)],
  endLabels: e => [e.d.ca, e.d.cb],
  custom(e, A, B, pg, off) {
    if (pg.opts.erRoute === 'free') return null;
    if (A.type !== 'er.entity' || B.type !== 'er.entity') return null;
    let [ya, yb] = relRows(e, A, B);
    ya = (ya == null ? A.y + A.h / 2 : ya) + (off && ya == null ? off : 0); yb = (yb == null ? B.y + B.h / 2 : yb) + (off && yb == null ? off : 0);
    const st = 22;
    if (B.x > A.x + A.w + 2 * st) { const pa = { x: A.x + A.w, y: ya }, pb = { x: B.x, y: yb }; const mx = (pa.x + pb.x) / 2 + off; return { pts: simp([pa, { x: mx, y: ya }, { x: mx, y: yb }, pb]), mode: 'orth' }; }
    if (A.x > B.x + B.w + 2 * st) { const pa = { x: A.x, y: ya }, pb = { x: B.x + B.w, y: yb }; const mx = (pa.x + pb.x) / 2 + off; return { pts: simp([pa, { x: mx, y: ya }, { x: mx, y: yb }, pb]), mode: 'orth' }; }
    // jedna nad drugą – obejście z prawej (albo z lewej, gdy bliżej)
    const right = Math.max(A.x + A.w, B.x + B.w) + 32 + Math.abs(off), left = Math.min(A.x, B.x) - 32 - Math.abs(off);
    const useLeft = (A.x + B.x) / 2 > 0 && (pg.nodes.some(n => n !== A && n !== B && n.y < Math.max(ya, yb) && n.y + n.h > Math.min(ya, yb) && n.x > Math.max(A.x + A.w, B.x + B.w) && n.x < right + 20));
    if (useLeft) return { pts: [{ x: A.x, y: ya }, { x: left, y: ya }, { x: left, y: yb }, { x: B.x, y: yb }], mode: 'orth' };
    return { pts: [{ x: A.x + A.w, y: ya }, { x: right, y: ya }, { x: right, y: yb }, { x: B.x + B.w, y: yb }], mode: 'orth' };
  },
});
function simp(p) { return Math.abs(p[0].y - p[3].y) < 0.6 ? [p[0], p[3]] : p; }
/** opis związku słowami (dymek) */
function relTip(e, pg) {
  const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg); if (!A || !B) return '';
  const v = e.text ? ` — <i>${esc(e.text)}</i> — ` : ' — ';
  return `<b>${esc(A.text)}</b> <span class="kd-cb">${esc(e.d.ca)}</span>${v}<span class="kd-cb">${esc(e.d.cb)}</span> <b>${esc(B.text)}</b>` +
    `<div class="kd-tip-s">${t('Jeden rekord', 'One record of')} <b>${esc(A.text)}</b> ↔ ${cardWord(e.d.cb)} ${t('rekordów', 'records of')} <b>${esc(B.text)}</b></div>` +
    `<div class="kd-tip-s">${t('Jeden rekord', 'One record of')} <b>${esc(B.text)}</b> ↔ ${cardWord(e.d.ca)} ${t('rekordów', 'records of')} <b>${esc(A.text)}</b></div>` +
    `<div class="kd-tip-k">${relKind(e)}</div>`;
}
const relKind = e => { const a = many(e.d.ca), b = many(e.d.cb); return a && b ? t('Związek wiele do wielu (N:M) – w SQL powstanie tabela pośrednicząca', 'Many-to-many (N:M) – SQL gets a junction table') : a || b ? t('Związek jeden do wielu (1:N) – klucz obcy po stronie „wiele”', 'One-to-many (1:N) – foreign key on the “many” side') : t('Związek jeden do jednego (1:1) – klucz obcy z UNIQUE', 'One-to-one (1:1) – foreign key with UNIQUE'); };

/* ---------- po utworzeniu połączenia ---------- */
function onConnect(e, pg) {
  if (e.type !== 'er.rel') return;
  const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg);
  if (!A || !B || A.type !== 'er.entity' || B.type !== 'er.entity') return;
  e.d.ca = '1'; e.d.cb = '0..N';
  if (pg.opts.autoFk !== false && A !== B) addFk(e, A, B);
}
function addFk(e, A, B) {
  const [P, C] = parentChild(e, A, B); if (many(e.d.ca) && many(e.d.cb)) return;
  const pk = (P.d.attrs || []).find(a => a.pk); if (!pk) return;
  const existing = guessFk(P, C); if (existing) { e.d.fk = existing; return; }
  let name = `${stem(P.text) || P.text}_${pk.n}`; let k = 2; while ((C.d.attrs || []).some(a => a.n === name)) name = `${stem(P.text)}${k++}_${pk.n}`;
  C.d.attrs.push({ n: name, t: String(pk.t || 'INT').replace(/\s*AUTO_INCREMENT/i, ''), fk: true, nn: !opt(e.d.ca) });
  e.d.fk = name; KD.SH['er.entity'].auto(C);
}
KD.erAddFk = addFk;

/* ---------- SQL ---------- */
const DIALECTS = { mysql: 'MySQL / MariaDB', pg: 'PostgreSQL', sqlite: 'SQLite', mssql: 'SQL Server' };
/** typ kolumny w SQL: nazwa, ewentualnie z nawiasem i dopiskiem; z innego tekstu zostaje sam początek */
const sqlType = T => (/^[\p{L}\p{N}_ ]+(?:\((?:[^()';]|'[^']*')*\))?[\p{L}\p{N}_ ]*(?:\[\])?$/u.test(T) ? T : ((/^[\p{L}\p{N}_ ]+/u.exec(T) || [''])[0].trim() || 'INT'));
/** wartość domyślna w SQL: liczba, tekst w apostrofach albo nazwa; inny tekst trafia w apostrofy */
const sqlDef = v => (/^(?:[+-]?\d+(?:\.\d+)?|'(?:[^'\\]|'')*'|[A-Za-z_]\w*(?:\(\d*\))?)$/.test(v) ? v : `'${String(v).replace(/\\/g, '').replace(/'/g, "''")}'`);
function qid(n, d) { if (/^[A-Za-z_][\w]*$/.test(n)) return n; return d === 'mysql' ? '`' + n.replace(/`/g, '') + '`' : d === 'mssql' ? '[' + n.replace(/]/g, ']]') + ']' : '"' + n.replace(/"/g, '') + '"'; }
function mapType(ty, d, a) {
  let T = sqlType(String(ty || 'INT').toUpperCase().trim());
  if (d === 'mysql') return T;
  const un = /UNSIGNED/.test(T); T = T.replace(/\s*UNSIGNED/, '');
  if (d === 'pg') {
    if (/^TINYINT/.test(T)) return 'SMALLINT'; if (/^DOUBLE/.test(T)) return 'DOUBLE PRECISION'; if (/^DATETIME/.test(T)) return 'TIMESTAMP'; if (/^YEAR/.test(T)) return 'SMALLINT';
    if (/^ENUM/.test(T)) return 'VARCHAR(30)'; if (/^BLOB/.test(T)) return 'BYTEA'; if (/^INT$/.test(T) && un) return 'INTEGER'; if (/^FLOAT/.test(T)) return 'REAL'; if (/^JSON/.test(T)) return 'JSONB'; return T.replace(/^INT$/, 'INTEGER');
  }
  if (d === 'sqlite') {
    if (/INT/.test(T)) return 'INTEGER'; if (/CHAR|TEXT|ENUM|DATE|TIME|YEAR|JSON/.test(T)) return /^(VARCHAR|CHAR)/.test(T) ? T : 'TEXT'; if (/DEC|FLOAT|DOUBLE|REAL/.test(T)) return 'REAL'; if (/BOOL/.test(T)) return 'INTEGER'; if (/BLOB/.test(T)) return 'BLOB'; return T;
  }
  if (d === 'mssql') {
    if (/^BOOL/.test(T)) return 'BIT'; if (/^DOUBLE/.test(T)) return 'FLOAT'; if (/^TEXT/.test(T)) return 'NVARCHAR(MAX)'; if (/^VARCHAR/.test(T)) return 'N' + T; if (/^ENUM/.test(T)) return 'NVARCHAR(30)'; if (/^YEAR/.test(T)) return 'SMALLINT'; if (/^DATETIME/.test(T)) return 'DATETIME2'; if (/^BLOB/.test(T)) return 'VARBINARY(MAX)'; if (/^JSON/.test(T)) return 'NVARCHAR(MAX)'; if (/^TIMESTAMP/.test(T)) return 'DATETIME2'; return T;
  }
  return T;
}
/** model relacyjny z diagramu: tabele + klucze obce (z tabelami pośredniczącymi N:M) */
function relational(pg) {
  const ents = pg.nodes.filter(n => n.type === 'er.entity').map(n => ({ n: n.text, a: (n.d.attrs || []).map(a => ({ ...a })), fks: [], node: n }));
  const byId = {}; pg.nodes.forEach(n => { const e = ents.find(x => x.node === n); if (e) byId[n.id] = e; });
  const extra = [];
  for (const r of pg.edges.filter(e => e.type === 'er.rel')) {
    const A = byId[r.s.n], B = byId[r.t.n]; if (!A || !B) continue;
    const pk = E => E.a.find(a => a.pk);
    if (many(r.d.ca) && many(r.d.cb)) {
      const pa = pk(A), pb = pk(B); if (!pa || !pb) continue;
      const ca = `${stem(A.n)}_${pa.n}`, cb = `${stem(B.n)}_${pb.n}`;
      const name = r.d.jt || `${A.n}_${B.n}`;
      extra.push({ n: name, a: [{ n: ca, t: String(pa.t).replace(/AUTO_INCREMENT/i, ''), pk: true, nn: true, fk: true }, { n: cb, t: String(pb.t).replace(/AUTO_INCREMENT/i, ''), pk: true, nn: true, fk: true }], fks: [{ col: ca, ref: A.n, rc: pa.n, del: r.d.onDel }, { col: cb, ref: B.n, rc: pb.n, del: r.d.onDel }] });
      continue;
    }
    const [P, C] = many(r.d.ca) && !many(r.d.cb) ? [B, A] : [A, B]; const pp = pk(P); if (!pp) continue;
    let colName = r.d.fk && C.a.find(a => a.n === r.d.fk) ? r.d.fk : guessFk(P.node, C.node);
    if (!colName) { colName = `${stem(P.n)}_${pp.n}`; if (!C.a.find(a => a.n === colName)) C.a.push({ n: colName, t: String(pp.t).replace(/AUTO_INCREMENT/i, ''), fk: true, nn: !opt(P === A ? r.d.ca : r.d.cb) }); }
    const one = !many(r.d.ca) && !many(r.d.cb);
    C.fks.push({ col: colName, ref: P.n, rc: pp.n, uq: one, del: r.d.onDel });
  }
  // kolejność tworzenia: najpierw tabele nadrzędne
  const all = ents.concat(extra); const out = [], seen = new Set();
  const visit = (E, st = new Set()) => { if (seen.has(E.n) || st.has(E.n)) return; st.add(E.n); for (const f of E.fks) { const p = all.find(x => x.n === f.ref); if (p && p !== E) visit(p, st); } seen.add(E.n); out.push(E); };
  all.forEach(E => visit(E));
  return out;
}
KD.erRelational = relational;
function toSql(pg, d = 'mysql') {
  const tabs = relational(pg); const q = n => qid(n, d);
  const head = `-- ${t('Wygenerowano w CappyDiagram', 'Generated by CappyDiagram')} · ${DIALECTS[d]}\n` + (d === 'sqlite' ? 'PRAGMA foreign_keys = ON;\n' : '') + '\n';
  return head + tabs.map(E => {
    const pks = E.a.filter(a => a.pk); const L = [];
    for (const a of E.a) {
      let s = `  ${q(a.n)} ${mapType(a.t, d, a)}`;
      const inlinePk = d === 'sqlite' && a.ai && pks.length === 1 && a.pk;
      if (inlinePk) { s = `  ${q(a.n)} INTEGER PRIMARY KEY AUTOINCREMENT`; L.push(s); continue; }
      if (a.nn || a.pk) s += ' NOT NULL';
      if (a.ai) s += d === 'mysql' ? ' AUTO_INCREMENT' : d === 'pg' ? ' GENERATED ALWAYS AS IDENTITY' : d === 'mssql' ? ' IDENTITY(1,1)' : '';
      if (a.uq && !a.pk) s += ' UNIQUE';
      if (a.def != null && a.def !== '') s += ` DEFAULT ${sqlDef(a.def)}`;
      L.push(s);
    }
    if (pks.length && !(d === 'sqlite' && pks.length === 1 && pks[0].ai)) L.push(`  PRIMARY KEY (${pks.map(a => q(a.n)).join(', ')})`);
    for (const f of E.fks) { if (f.uq) L.push(`  UNIQUE (${q(f.col)})`); L.push(`  FOREIGN KEY (${q(f.col)}) REFERENCES ${q(f.ref)}(${q(f.rc)})${/^[A-Z]+( [A-Z]+)?$/.test(f.del || '') ? ' ON DELETE ' + f.del : ''}`); }
    return `CREATE TABLE ${q(E.n)} (\n${L.join(',\n')}\n)${d === 'mysql' ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : ''};`;
  }).join('\n\n') + '\n';
}
KD.erToSql = toSql;

/** parser poleceń CREATE TABLE / ALTER TABLE … FOREIGN KEY */
function parseSql(sql) {
  sql = String(sql).replace(/--[^\n]*/g, '').replace(/#[^\n]*/g, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const stmts = []; let depth = 0, cur = '', qch = null;
  for (const ch of sql) { if (qch) { cur += ch; if (ch === qch) qch = null; continue; } if (ch === "'" || ch === '"' || ch === '`') { qch = ch; cur += ch; continue; } if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ';' && depth <= 0) { stmts.push(cur); cur = ''; continue; } cur += ch; }
  if (cur.trim()) stmts.push(cur);
  const unq = s => String(s || '').trim().replace(/^[`"[]|[`"\]]$/g, '').replace(/^.*\./, '').replace(/^[`"[]|[`"\]]$/g, '');
  const splitTop = s => { const o = []; let d = 0, c = '', qc = null; for (const ch of s) { if (qc) { c += ch; if (ch === qc) qc = null; continue; } if (ch === "'" || ch === '"' || ch === '`') { qc = ch; c += ch; continue; } if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { o.push(c.trim()); c = ''; continue; } c += ch; } if (c.trim()) o.push(c.trim()); return o; };
  const tables = [], fks = [];
  for (const st of stmts) {
    let m = /^\s*CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"[\]\w.]+)\s*\(([\s\S]*)\)[^)]*$/i.exec(st);
    if (m) {
      const T = { n: unq(m[1]), a: [] };
      for (const def of splitTop(m[2])) {
        let mm;
        if ((mm = /^(?:CONSTRAINT\s+\S+\s+)?PRIMARY\s+KEY\s*\(([^)]*)\)/i.exec(def))) { mm[1].split(',').map(unq).forEach(c => { const a = T.a.find(x => x.n.toLowerCase() === c.toLowerCase()); if (a) { a.pk = true; a.nn = true; } }); continue; }
        if ((mm = /^(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+([`"[\]\w.]+)\s*\(([^)]*)\)(.*)$/i.exec(def))) { const col = unq(mm[1].split(',')[0]); fks.push({ t: T.n, col, ref: unq(mm[2]), rc: unq(mm[3].split(',')[0]), del: (/ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT|NO\s+ACTION)/i.exec(mm[4]) || [])[1] }); continue; }
        if ((mm = /^(?:CONSTRAINT\s+\S+\s+)?UNIQUE\s*(?:KEY|INDEX)?\s*\S*\s*\(([^)]*)\)/i.exec(def))) { const cols = mm[1].split(',').map(unq); if (cols.length === 1) { const a = T.a.find(x => x.n.toLowerCase() === cols[0].toLowerCase()); if (a) a.uq = true; } continue; }
        if (/^(KEY|INDEX|CHECK|CONSTRAINT|FULLTEXT|SPATIAL)\b/i.test(def)) continue;
        mm = /^([`"[\]\w]+)\s+([A-Za-z]+(?:\s+(?:PRECISION|VARYING))?(?:\s*\([^)]*\))?(?:\s+UNSIGNED)?)(.*)$/i.exec(def); if (!mm) continue;
        const rest = mm[3] || '';
        const a = { n: unq(mm[1]), t: mm[2].toUpperCase().replace(/\s+/g, ' ').replace(/^INTEGER$/, 'INT').replace(/^SERIAL$/, 'INT'), pk: /PRIMARY\s+KEY/i.test(rest), nn: /NOT\s+NULL/i.test(rest) || /PRIMARY\s+KEY/i.test(rest), ai: /AUTO_?INCREMENT|IDENTITY|SERIAL/i.test(rest + ' ' + mm[2]), uq: /\bUNIQUE\b/i.test(rest) };
        const r = /REFERENCES\s+([`"[\]\w.]+)\s*\(([^)]*)\)/i.exec(rest); if (r) fks.push({ t: T.n, col: a.n, ref: unq(r[1]), rc: unq(r[2]) });
        T.a.push(a);
      }
      tables.push(T); continue;
    }
    m = /^\s*ALTER\s+TABLE\s+([`"[\]\w.]+)\s+ADD\s+(?:CONSTRAINT\s+\S+\s+)?FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+([`"[\]\w.]+)\s*\(([^)]*)\)/i.exec(st);
    if (m) fks.push({ t: unq(m[1]), col: unq(m[2].split(',')[0]), ref: unq(m[3]), rc: unq(m[4].split(',')[0]) });
  }
  if (!tables.length) throw new Error(t('Nie znaleziono poleceń CREATE TABLE.', 'No CREATE TABLE statements found.'));
  return buildFrom(tables, fks);
}
function buildFrom(tables, fks) {
  const pg = KD.newPage('er', t('Baza danych', 'Database'));
  const ids = Object.create(null);
  tables.forEach((T, i) => { const n = KD.newNode('er.entity', 0, 0, { text: T.n }); n.d.attrs = T.a.map(a => ({ n: a.n, t: a.t, pk: !!a.pk, fk: !!a.fk, nn: !!a.nn, uq: !!a.uq, ai: !!a.ai })); ids[T.n.toLowerCase()] = n; pg.nodes.push(n); });
  for (const f of fks) {
    const C = ids[f.t.toLowerCase()], P = ids[f.ref.toLowerCase()]; if (!C || !P) continue;
    const col = C.d.attrs.find(a => a.n.toLowerCase() === f.col.toLowerCase()); if (col) col.fk = true;
    const e = KD.newEdge('er.rel', P.id, C.id); e.d = { ca: col && col.nn ? '1' : '0..1', cb: col && col.uq ? '0..1' : '0..N', fk: f.col }; if (f.del) e.d.onDel = f.del.toUpperCase();
    pg.edges.push(e);
  }
  pg.nodes.forEach(n => KD.SH['er.entity'].auto(n));
  KD.autoLayout(pg, { dir: 'LR', gapX: 90, gapY: 50 });
  return pg;
}
KD.erParseSql = parseSql;
/** zgodność ze starym projektantem CappyPasta: { ents: [{ n, x, y, a: [[nazwa, typ, 'pk,ai,nn,uq,fk']] }], rels: [{ a, b, ca, cb, n }] } */
KD.erFromSpec = spec => {
  const pg = KD.newPage('er', t('Diagram E/R', 'E/R diagram')); const by = Object.create(null); const hasPos = (spec.ents || []).every(e => e.x != null);
  for (const e of spec.ents || []) { const n = KD.newNode('er.entity', e.x != null ? Math.round(e.x * 1.25) : 0, e.y != null ? Math.round(e.y * 1.2) : 0, { text: e.n }); n.d.attrs = (e.a || []).map(a => { const f = String(a[2] || '').split(',').map(x => x.trim()); return { n: a[0], t: a[1] || 'INT', pk: f.includes('pk'), ai: f.includes('ai'), nn: f.includes('nn') || f.includes('pk'), uq: f.includes('uq'), fk: f.includes('fk') }; }); n.w = 0; KD.SH['er.entity'].auto(n); by[e.n.toLowerCase()] = n; pg.nodes.push(n); }
  const nc = c => { c = String(c || '1').toUpperCase(); return c === '1' || c === '0..1' ? c : c.startsWith('0') ? '0..N' : '1..N'; };
  for (const r of spec.rels || []) { const A = by[String(r.a).toLowerCase()], B = by[String(r.b).toLowerCase()]; if (!A || !B) continue; const e = KD.newEdge('er.rel', A.id, B.id, { text: r.n || '' }); e.d = { ca: nc(r.ca), cb: nc(r.cb) }; pg.edges.push(e); }
  if (!hasPos) KD.autoLayout(pg, { dir: 'LR', gapX: 90, gapY: 50 });
  return pg;
};

/* ---------- DBML ---------- */
function toDbml(pg) {
  const L = [];
  for (const n of pg.nodes.filter(n => n.type === 'er.entity')) {
    L.push(`Table ${one(n.text)} {`);
    for (const a of n.d.attrs || []) { const f = [a.pk && 'pk', a.ai && 'increment', a.nn && !a.pk && 'not null', a.uq && 'unique'].filter(Boolean); L.push(`  ${one(a.n)} ${String(a.t || 'int').toLowerCase().replace(/\s+/g, '_')}${f.length ? ` [${f.join(', ')}]` : ''}`); }
    L.push('}', '');
  }
  for (const r of relational(pg)) for (const f of r.fks) L.push(one(`Ref: ${r.n}.${f.col} ${f.uq ? '-' : '>'} ${f.ref}.${f.rc}`));
  return L.join('\n') + '\n';
}
function parseDbml(src) {
  const tables = [], fks = []; let T = null;
  for (let line of String(src).split('\n')) {
    line = line.replace(/\/\/.*$/, '').trim(); if (!line) continue;
    let m;
    if ((m = /^Table\s+("?[\w.]+"?)(?:\s+as\s+\w+)?\s*(?:\[.*\])?\s*\{/i.exec(line))) { T = { n: m[1].replace(/"/g, '').replace(/^.*\./, ''), a: [] }; tables.push(T); continue; }
    if (line.startsWith('}')) { T = null; continue; }
    if ((m = /^Ref\s*\w*\s*:\s*([\w".]+)\.([\w"]+)\s*([<>\-])\s*([\w".]+)\.([\w"]+)/i.exec(line))) { const u = s => s.replace(/"/g, '').replace(/^.*\./, ''); let [, t1, c1, op, t2, c2] = m; if (op === '<') { [t1, c1, t2, c2] = [t2, c2, t1, c1]; } fks.push({ t: u(t1), col: u(c1), ref: u(t2), rc: u(c2), one: op === '-' }); continue; }
    if (T && (m = /^("?\w+"?)\s+([\w()",.]+)\s*(\[(.*)\])?/.exec(line)) && !/^(indexes|Note)$/i.test(m[1])) {
      const fl = (m[4] || '').toLowerCase(); const a = { n: m[1].replace(/"/g, ''), t: m[2].replace(/"/g, '').toUpperCase().replace(/_/g, ' '), pk: /\bpk\b|primary key/.test(fl), ai: /increment/.test(fl), nn: /not null|\bpk\b/.test(fl), uq: /unique/.test(fl) };
      const r = /ref:\s*([<>\-])\s*([\w".]+)\.([\w"]+)/i.exec(fl); if (r) fks.push({ t: T.n, col: a.n, ref: r[2].replace(/"/g, '').replace(/^.*\./, ''), rc: r[3].replace(/"/g, ''), one: r[1] === '-' });
      T.a.push(a);
    }
  }
  if (!tables.length) throw new Error(t('Nie znaleziono tabel DBML.', 'No DBML tables found.'));
  fks.forEach(f => { const T2 = tables.find(x => x.n === f.t); const a = T2 && T2.a.find(x => x.n === f.col); if (a) { a.fk = true; if (f.one) a.uq = true; } });
  return buildFrom(tables, fks);
}
KD.erParseDbml = parseDbml;

/* ---------- Mermaid / PlantUML ---------- */
const MER_L = { '1': '||', '0..1': '|o', '1..N': '}|', '0..N': '}o' }, MER_R = { '1': '||', '0..1': 'o|', '1..N': '|{', '0..N': 'o{' };
const normC = c => { c = String(c).toUpperCase(); if (c === '1' || c === '0..1') return c; return opt(c) ? '0..N' : '1..N'; };
function toMermaid(pg) {
  const L = ['erDiagram']; const nm = id => (KD.node(id, pg) || {}).text || id; const safe = s => String(s).replace(/[^\w]/g, '_');
  for (const r of pg.edges.filter(e => e.type === 'er.rel')) L.push(`  ${safe(nm(r.s.n))} ${MER_L[normC(r.d.ca)]}--${MER_R[normC(r.d.cb)]} ${safe(nm(r.t.n))} : "${one(r.text || t('ma', 'has')).replace(/"/g, "'")}"`);
  for (const n of pg.nodes.filter(n => n.type === 'er.entity')) { L.push(`  ${safe(n.text)} {`); for (const a of n.d.attrs || []) L.push(`    ${String(a.t || 'int').toLowerCase().replace(/[^\w]+/g, '_').replace(/_+$/, '')} ${safe(a.n)}${a.pk ? ' PK' : a.fk ? ' FK' : a.uq ? ' UK' : ''}`); L.push('  }'); }
  return L.join('\n') + '\n';
}
function parseMermaidER(src) {
  const tables = Object.create(null), fks = []; let T = null;
  const tab = n => tables[n] || (tables[n] = { n, a: [] });
  const inv = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
  const IL = inv(MER_L), IR = inv(MER_R);
  for (let line of String(src).split('\n')) {
    line = line.replace(/%%.*$/, '').trim(); if (!line || /^erDiagram/.test(line)) continue;
    let m;
    if ((m = /^([\w-]+)\s*\{$/.exec(line))) { T = tab(m[1]); continue; }
    if (line === '}') { T = null; continue; }
    if (T && (m = /^([\w()]+)\s+([\w-]+)\s*((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*)?/.exec(line))) { const k = m[3] || ''; T.a.push({ n: m[2], t: m[1].toUpperCase().replace(/_/g, ' '), pk: /PK/.test(k), fk: /FK/.test(k), uq: /UK/.test(k), nn: /PK/.test(k) }); continue; }
    if ((m = /^([\w-]+)\s+(\|\||\|o|o\||\}\||\}o|\|\{|o\{)(--|\.\.)(\|\||\|o|o\||\}\||\}o|\|\{|o\{)\s+([\w-]+)\s*(?::\s*"?([^"]*)"?)?/.exec(line))) { tab(m[1]); tab(m[5]); fks.push({ a: m[1], b: m[5], ca: IL[m[2]] || IR[m[2]] || '1', cb: IR[m[4]] || IL[m[4]] || '0..N', verb: m[6] || '' }); }
  }
  const list = Object.values(tables); if (!list.length) throw new Error('Mermaid erDiagram?');
  const pg = buildFrom(list, []);
  const byN = n => pg.nodes.find(x => x.text === n);
  for (const f of fks) { const A = byN(f.a), B = byN(f.b); if (!A || !B) continue; const e = KD.newEdge('er.rel', A.id, B.id, { text: f.verb }); e.d = { ca: f.ca, cb: f.cb }; pg.edges.push(e); }
  KD.autoLayout(pg, { dir: 'LR', gapX: 90, gapY: 50 });
  return pg;
}
function toPlantUML(pg) {
  const L = ['@startuml', 'hide circle', 'skinparam linetype ortho', '']; const safe = s => String(s).replace(/[^\w]/g, '_'); const nm = id => safe((KD.node(id, pg) || {}).text || id);
  for (const n of pg.nodes.filter(n => n.type === 'er.entity')) { L.push(`entity ${safe(n.text)} {`); const A = n.d.attrs || []; A.filter(a => a.pk).forEach(a => L.push(one(`  * ${a.n} : ${a.t} <<PK>>`))); if (A.some(a => a.pk)) L.push('  --'); A.filter(a => !a.pk).forEach(a => L.push(one(`  ${a.nn ? '* ' : ''}${a.n} : ${a.t}${a.fk ? ' <<FK>>' : ''}`))); L.push('}', ''); }
  for (const r of pg.edges.filter(e => e.type === 'er.rel')) L.push(`${nm(r.s.n)} ${MER_L[normC(r.d.ca)]}--${MER_R[normC(r.d.cb)]} ${nm(r.t.n)}${r.text ? ' : ' + one(r.text) : ''}`);
  return L.concat(['@enduml']).join('\n') + '\n';
}

/* ---------- widok Chena (podgląd) ---------- */
function chenWorld(pg, o = {}) {
  const ents = pg.nodes.filter(n => n.type === 'er.entity').map(KD.geo); let out = '';
  const pos = {}; ents.forEach(n => { pos[n.id] = { x: n.x + n.w / 2, y: n.y + 40 }; });
  ents.forEach(n => {
    const p = pos[n.id]; const A = n.d.attrs || []; const k = A.length;
    A.forEach((a, i) => {
      const ang = Math.PI * (0.12 + 0.76 * (k === 1 ? 0.5 : i / (k - 1))); const rx = p.x + Math.cos(ang + Math.PI) * 110, ry = p.y + 70 + Math.sin(ang) * 50;
      const w = Math.max(44, measure(a.n, 12) + 20);
      out += `<line x1="${p.x}" y1="${p.y}" x2="${rx}" y2="${ry}" stroke="#64748b" stroke-width="1.2"/><ellipse cx="${rx}" cy="${ry}" rx="${w / 2}" ry="13" fill="#ecfeff" stroke="#0e7490" stroke-width="1.3"/><text x="${rx}" y="${ry + 4}" text-anchor="middle" font-size="12" fill="#0f172a"${a.pk ? ' text-decoration="underline" font-weight="700"' : ''} font-family="${esc(FONT)}">${esc(a.n)}</text>`;
    });
  });
  pg.edges.filter(e => e.type === 'er.rel').forEach(e => {
    const pa = pos[e.s.n], pb = pos[e.t.n]; if (!pa || !pb) return;
    const mx = (pa.x + pb.x) / 2, my = (pa.y + pb.y) / 2 - 10 + (e.s.n === e.t.n ? -80 : 0); const lbl = e.text || t('ma', 'has'); const w = Math.max(80, measure(lbl, 12) + 40);
    const cc = c => ({ '1': '1', '0..1': '1', '1..N': 'N', '0..N': 'N' })[normC(c)];
    out += `<g class="kd-e" data-id="${esc(e.id)}"><line x1="${pa.x}" y1="${pa.y}" x2="${mx}" y2="${my}" stroke="#475569" stroke-width="1.5"/><line x1="${pb.x}" y1="${pb.y}" x2="${mx}" y2="${my}" stroke="#475569" stroke-width="1.5"/><polygon points="${mx - w / 2},${my} ${mx},${my - 24} ${mx + w / 2},${my} ${mx},${my + 24}" fill="#fce7f3" stroke="#be185d" stroke-width="1.5"/><text x="${mx}" y="${my + 4}" text-anchor="middle" font-size="12" font-style="italic" fill="#831843" font-family="${esc(FONT)}">${esc(lbl)}</text><text x="${(pa.x + mx) / 2 + 8}" y="${(pa.y + my) / 2 - 6}" font-size="13" font-weight="700" fill="#b91c1c" font-family="${esc(FONT)}">${cc(e.d.cb)}</text><text x="${(pb.x + mx) / 2 + 8}" y="${(pb.y + my) / 2 - 6}" font-size="13" font-weight="700" fill="#b91c1c" font-family="${esc(FONT)}">${cc(e.d.ca)}</text></g>`;
  });
  ents.forEach(n => { const p = pos[n.id]; const w = Math.max(100, measure(n.text, 14, true) + 30); out += `<g class="kd-n" data-id="${esc(n.id)}"><rect x="${p.x - w / 2}" y="${p.y - 18}" width="${w}" height="36" fill="#fef9c3" stroke="#a16207" stroke-width="1.6"${o.flat ? '' : ' filter="url(#kdSh)"'}/><text x="${p.x}" y="${p.y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#422006" font-family="${esc(FONT)}">${esc(n.text)}</text></g>`; });
  return out;
}

/* ---------- inspektor ---------- */
function inspNode(n) {
  if (n.type !== 'er.entity') return '';
  const A = n.d.attrs || [];
  const heads = ['#4f46e5', '#7c3aed', '#0d9488', '#0284c7', '#16a34a', '#ea580c', '#db2777', '#475569'];
  return `<div class="ins-sec"><div class="ins-h">🗃️ ${t('Tabela', 'Table')}</div>
<label class="fld">${t('Nazwa tabeli', 'Table name')}<input data-k="text" value="${esc(n.text)}" spellcheck="false"></label>
<div class="swatches">${heads.map(c => `<button class="sw${(n.st.fill || '#4f46e5') === c ? ' on' : ''}" style="background:${c}" data-act="er.color" data-v="${c}" title="${c}"></button>`).join('')}</div>
<div class="ins-h">${t('Kolumny (atrybuty)', 'Columns (attributes)')}</div>
<table class="attr-t"><thead><tr><th></th><th>${t('nazwa', 'name')}</th><th>${t('typ', 'type')}</th><th title="${t('klucz główny', 'primary key')}">PK</th><th title="${t('klucz obcy', 'foreign key')}">FK</th><th title="NOT NULL">NN</th><th title="UNIQUE">UQ</th><th title="AUTO_INCREMENT">AI</th><th></th></tr></thead><tbody>
${A.map((a, i) => `<tr data-i="${i}"><td class="mv"><button data-act="er.up" data-i="${i}" title="${t('w górę', 'up')}">▲</button><button data-act="er.down" data-i="${i}" title="${t('w dół', 'down')}">▼</button></td><td><input data-attr="n" value="${esc(a.n)}" spellcheck="false"></td><td><input data-attr="t" list="kd-types" value="${esc(a.t || '')}" spellcheck="false"></td>${['pk', 'fk', 'nn', 'uq', 'ai'].map(f => `<td><input type="checkbox" data-attrf="${f}"${a[f] ? ' checked' : ''}></td>`).join('')}<td><button class="x" data-act="er.del" data-i="${i}" title="${t('usuń', 'delete')}">✕</button></td></tr>`).join('')}
</tbody></table><datalist id="kd-types">${TYPES.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
<div class="row"><button class="btn sm pri" data-act="er.add">＋ ${t('Kolumna', 'Column')}</button><button class="btn sm" data-act="er.addFk">🔗 ${t('Kolumna FK…', 'FK column…')}</button></div>
<div class="hint">${t('Ikony: 🔑 klucz główny, 🔗 klucz obcy, ● NOT NULL. Kolumny możesz też przestawiać strzałkami.', 'Icons: 🔑 primary key, 🔗 foreign key, ● NOT NULL. Reorder columns with the arrows.')}</div></div>`;
}
function inspEdge(e, pg) {
  if (e.type !== 'er.rel') return '';
  const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg);
  const sel = (k, v) => `<select data-k="d.${k}">${CARDS.map(c => `<option${normC(v) === c ? ' selected' : ''} value="${c}">${c} – ${cardWord(c)}</option>`).join('')}</select>`;
  const pre = [['1', '1', '1 : 1'], ['1', '0..N', '1 : N'], ['0..N', '1', 'N : 1'], ['0..N', '0..N', 'N : M']];
  return `<div class="ins-sec"><div class="ins-h">🔗 ${t('Związek', 'Relationship')}</div>
<div class="rel-sum"><b>${esc(A ? A.text : '?')}</b> <span class="kd-cb">${esc(e.d.ca)}</span> ⟷ <span class="kd-cb">${esc(e.d.cb)}</span> <b>${esc(B ? B.text : '?')}</b> <button class="btn xs" data-act="er.swap" title="${t('zamień strony', 'swap sides')}">⇄</button></div>
<div class="seg">${pre.map(p => `<button class="${normC(e.d.ca) === p[0] && normC(e.d.cb) === p[1] ? 'on' : ''}" data-act="er.card" data-a="${p[0]}" data-b="${p[1]}">${p[2]}</button>`).join('')}</div>
<label class="fld">${t('Po stronie', 'At')} <b>${esc(A ? A.text : '')}</b>${sel('ca', e.d.ca)}</label>
<label class="fld">${t('Po stronie', 'At')} <b>${esc(B ? B.text : '')}</b>${sel('cb', e.d.cb)}</label>
<label class="fld">${t('Opis (czasownik)', 'Label (verb)')}<input data-k="text" value="${esc(e.text || '')}" placeholder="${t('np. pisze, składa', 'e.g. writes, places')}"></label>
<label class="fld">ON DELETE<select data-k="d.onDel">${['', 'CASCADE', 'SET NULL', 'RESTRICT'].map(v => `<option${(e.d.onDel || '') === v ? ' selected' : ''} value="${v}">${v || t('(domyślnie)', '(default)')}</option>`).join('')}</select></label>
<div class="tipbox">${relTip(e, pg)}</div></div>`;
}
function inspPage(pg) {
  return `<div class="ins-sec"><div class="ins-h">🗃️ ${t('Diagram E/R', 'E/R diagram')}</div>
<label class="fld">${t('Notacja', 'Notation')}<select data-pk="notation"><option value="crow"${pg.opts.notation !== 'chen' ? ' selected' : ''}>${t('Kurza stopka (edycja)', 'Crow’s foot (editing)')}</option><option value="chen"${pg.opts.notation === 'chen' ? ' selected' : ''}>${t('Chen (podgląd)', 'Chen (preview)')}</option></select></label>
<label class="fld">${t('Liczebności przy liniach', 'Cardinality labels')}<select data-pk="card"><option value="hover"${pg.opts.card !== 'always' ? ' selected' : ''}>${t('po najechaniu', 'on hover')}</option><option value="always"${pg.opts.card === 'always' ? ' selected' : ''}>${t('zawsze', 'always')}</option></select></label>
<label class="chk"><input type="checkbox" data-pk="autoFk"${pg.opts.autoFk !== false ? ' checked' : ''}> ${t('Dodawaj klucz obcy przy nowym związku', 'Add a foreign key for new relationships')}</label>
<label class="chk"><input type="checkbox" data-pk="erRoute" data-on="free" data-off=""${pg.opts.erRoute === 'free' ? ' checked' : ''}> ${t('Swobodne prowadzenie linii (bez dopinania do kolumn)', 'Free line routing (not pinned to columns)')}</label></div>`;
}
function act(name, el, sel, pg) {
  const n = sel[0];
  if (name === 'er.color') { n.st.fill = el.dataset.v; return 'all'; }
  if (name === 'er.add') { let k = n.d.attrs.length + 1; let nm = t('kolumna', 'column') + k; while (n.d.attrs.some(a => a.n === nm)) nm = t('kolumna', 'column') + (++k); n.d.attrs.push({ n: nm, t: 'VARCHAR(50)' }); KD.SH['er.entity'].auto(n); return 'all'; }
  if (name === 'er.del') { n.d.attrs.splice(+el.dataset.i, 1); n.h = 0; KD.SH['er.entity'].auto(n); return 'all'; }
  if (name === 'er.up' || name === 'er.down') { const i = +el.dataset.i, j = name === 'er.up' ? i - 1 : i + 1; if (j < 0 || j >= n.d.attrs.length) return; [n.d.attrs[i], n.d.attrs[j]] = [n.d.attrs[j], n.d.attrs[i]]; return 'all'; }
  if (name === 'er.addFk') {
    const others = pg.nodes.filter(x => x.type === 'er.entity' && x !== n); if (!others.length) return;
    KD.ui.pick(t('Klucz obcy wskazujący na tabelę:', 'Foreign key referencing table:'), others.map(o => [o.id, o.text]), id => {
      KD.change(() => { const P = KD.node(id); const e = KD.newEdge('er.rel', P.id, n.id); e.d = { ca: '1', cb: '0..N' }; addFk(e, P, n); pg.edges.push(e); });
    });
    return;
  }
  if (name === 'er.card') { const e = sel[0]; e.d.ca = el.dataset.a; e.d.cb = el.dataset.b; const A = KD.node(e.s.n), B = KD.node(e.t.n); if (A && B && !e.d.fk && pg.opts.autoFk !== false) addFk(e, A, B); return 'all'; }
  if (name === 'er.swap') { const e = sel[0]; [e.s, e.t] = [e.t, e.s]; [e.d.ca, e.d.cb] = [e.d.cb, e.d.ca]; return 'all'; }
}
/** edycja tabeli kolumn w inspektorze */
function input(el, sel) {
  const n = sel[0]; if (!n || n.type !== 'er.entity') return false;
  const tr = el.closest('tr[data-i]'); if (!tr) return false; const a = n.d.attrs[+tr.dataset.i];
  if (el.dataset.attr) { const old = a.n; a[el.dataset.attr] = el.value; if (el.dataset.attr === 'n') KD.page().edges.forEach(e => { if (e.d.fk === old && (e.t.n === n.id || e.s.n === n.id)) e.d.fk = el.value; }); }
  else if (el.dataset.attrf) { a[el.dataset.attrf] = el.checked; if (el.dataset.attrf === 'pk' && el.checked) a.nn = true; if (el.dataset.attrf === 'ai' && el.checked) a.pk = a.pk || !n.d.attrs.some(x => x.pk); }
  else return false;
  n.w = 0; KD.SH['er.entity'].auto(n); return true;
}

/* ---------- szablony ---------- */
function E(text, x, y, attrs, fill) { const n = KD.newNode('er.entity', x, y, { text }); n.d.attrs = attrs.map(a => { const [nm, ty, fl = ''] = a; const f = fl.split(','); return { n: nm, t: ty, pk: f.includes('pk'), fk: f.includes('fk'), nn: f.includes('nn') || f.includes('pk'), uq: f.includes('uq'), ai: f.includes('ai') }; }); if (fill) n.st.fill = fill; n.w = 0; KD.SH['er.entity'].auto(n); return n; }
function R(pg, a, b, ca, cb, text, fk) { const e = KD.newEdge('er.rel', a.id, b.id, { text }); e.d = { ca, cb }; if (fk) e.d.fk = fk; pg.edges.push(e); }
const en = () => KD.lang === 'en';
const TEMPLATES = [
  { id: 'lib', name: () => t('Biblioteka', 'Library'), make() {
    const pg = KD.newPage('er', t('Biblioteka', 'Library'));
    const au = E(en() ? 'authors' : 'autorzy', 40, 40, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'first_name' : 'imie', 'VARCHAR(30)', 'nn'], [en() ? 'last_name' : 'nazwisko', 'VARCHAR(40)', 'nn']]);
    const bk = E(en() ? 'books' : 'ksiazki', 340, 40, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'title' : 'tytul', 'VARCHAR(100)', 'nn'], [en() ? 'author_id' : 'autor_id', 'INT UNSIGNED', 'fk,nn'], ['isbn', 'CHAR(13)', 'uq'], [en() ? 'year' : 'rok', 'YEAR', '']], '#7c3aed');
    const rd = E(en() ? 'readers' : 'czytelnicy', 40, 260, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'last_name' : 'nazwisko', 'VARCHAR(40)', 'nn'], ['email', 'VARCHAR(100)', 'uq']], '#0d9488');
    const ln = E(en() ? 'loans' : 'wypozyczenia', 340, 270, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'book_id' : 'ksiazka_id', 'INT UNSIGNED', 'fk,nn'], [en() ? 'reader_id' : 'czytelnik_id', 'INT UNSIGNED', 'fk,nn'], [en() ? 'loan_date' : 'data_wyp', 'DATE', 'nn'], [en() ? 'return_date' : 'data_zwr', 'DATE', '']], '#ea580c');
    pg.nodes.push(au, bk, rd, ln);
    R(pg, au, bk, '1', '0..N', en() ? 'writes' : 'pisze', en() ? 'author_id' : 'autor_id'); R(pg, bk, ln, '1', '0..N', en() ? 'is loaned' : 'jest wypożyczana', en() ? 'book_id' : 'ksiazka_id'); R(pg, rd, ln, '1', '0..N', en() ? 'borrows' : 'wypożycza', en() ? 'reader_id' : 'czytelnik_id');
    bk.x = 340; ln.x = 640; ln.y = 150; rd.x = 340; rd.y = 330;
    return pg;
  } },
  { id: 'shop', name: () => t('Sklep internetowy', 'Online shop'), make() {
    const pg = KD.newPage('er', t('Sklep', 'Shop'));
    const c = E(en() ? 'customers' : 'klienci', 40, 60, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'name' : 'nazwa', 'VARCHAR(80)', 'nn'], ['email', 'VARCHAR(100)', 'uq,nn'], [en() ? 'city' : 'miasto', 'VARCHAR(40)', '']], '#0284c7');
    const o = E(en() ? 'orders' : 'zamowienia', 330, 60, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'customer_id' : 'klient_id', 'INT UNSIGNED', 'fk,nn'], [en() ? 'order_date' : 'data', 'DATETIME', 'nn'], ['status', "ENUM('nowe','wyslane')", 'nn']]);
    const it = E(en() ? 'order_items' : 'pozycje', 620, 60, [[en() ? 'order_id' : 'zamowienie_id', 'INT UNSIGNED', 'pk,fk'], [en() ? 'product_id' : 'produkt_id', 'INT UNSIGNED', 'pk,fk'], [en() ? 'quantity' : 'ilosc', 'SMALLINT', 'nn'], [en() ? 'price' : 'cena', 'DECIMAL(8,2)', 'nn']], '#ea580c');
    const p = E(en() ? 'products' : 'produkty', 620, 300, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'name' : 'nazwa', 'VARCHAR(100)', 'nn'], [en() ? 'price' : 'cena', 'DECIMAL(8,2)', 'nn'], [en() ? 'category_id' : 'kategoria_id', 'INT UNSIGNED', 'fk']], '#16a34a');
    const k = E(en() ? 'categories' : 'kategorie', 330, 320, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'name' : 'nazwa', 'VARCHAR(50)', 'nn,uq']], '#db2777');
    pg.nodes.push(c, o, it, p, k);
    R(pg, c, o, '1', '0..N', en() ? 'places' : 'składa'); R(pg, o, it, '1', '1..N', en() ? 'contains' : 'zawiera'); R(pg, p, it, '1', '0..N', en() ? 'appears in' : 'występuje'); R(pg, k, p, '0..1', '0..N', en() ? 'groups' : 'grupuje');
    return pg;
  } },
  { id: 'school', name: () => t('Dziennik szkolny', 'School register'), make() {
    const pg = KD.newPage('er', t('Szkoła', 'School'));
    const kl = E(en() ? 'classes' : 'klasy', 40, 60, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'name' : 'nazwa', 'CHAR(3)', 'nn,uq'], [en() ? 'year' : 'rocznik', 'YEAR', '']], '#0d9488');
    const u = E(en() ? 'students' : 'uczniowie', 320, 60, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'first_name' : 'imie', 'VARCHAR(30)', 'nn'], [en() ? 'last_name' : 'nazwisko', 'VARCHAR(40)', 'nn'], [en() ? 'class_id' : 'klasa_id', 'INT UNSIGNED', 'fk,nn']]);
    const o = E(en() ? 'grades' : 'oceny', 620, 60, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'student_id' : 'uczen_id', 'INT UNSIGNED', 'fk,nn'], [en() ? 'subject_id' : 'przedmiot_id', 'INT UNSIGNED', 'fk,nn'], [en() ? 'grade' : 'ocena', 'TINYINT', 'nn'], [en() ? 'date' : 'data', 'DATE', 'nn']], '#ea580c');
    const p = E(en() ? 'subjects' : 'przedmioty', 620, 300, [['id', 'INT UNSIGNED', 'pk,ai'], [en() ? 'name' : 'nazwa', 'VARCHAR(40)', 'nn,uq']], '#7c3aed');
    pg.nodes.push(kl, u, o, p);
    R(pg, kl, u, '1', '0..N', en() ? 'has' : 'ma'); R(pg, u, o, '1', '0..N', en() ? 'gets' : 'otrzymuje'); R(pg, p, o, '1', '0..N', en() ? 'concerns' : 'dotyczy');
    return pg;
  } },
];

KD.MOD.er = {
  id: 'er', icon: '🗃️', color: '#4f46e5', order: 1,
  name: () => t('Diagram E/R', 'E/R diagram'), desc: () => t('Tabele, klucze i związki bazy danych. Gotowy kod SQL.', 'Tables, keys and relationships. Ready SQL code.'),
  pageName: () => t('Baza danych', 'Database'), route: 'orth', defEdge: 'er.rel', quick: ['er.entity', 'g.note'],
  pageOpts: { card: 'hover', notation: 'crow', autoFk: true },
  palette: () => [{ name: t('Baza danych', 'Database'), items: ['er.entity', 'er.view'] }],
  edgeTypes: ['er.rel', 'g.line', 'g.dashed'],
  edgeFor: (A, B) => (A.type === 'er.entity' && B.type === 'er.entity' ? 'er.rel' : 'g.dashed'),
  onConnect, tip: (e, pg) => (e.type === 'er.rel' ? relTip(e, pg) : ''),
  inspector: { node: inspNode, edge: inspEdge, page: inspPage }, act, input,
  altView: pg => (pg.opts.notation === 'chen' ? chenWorld : null),
  panels: [{ id: 'sql', icon: '🧾', name: () => 'SQL', render: el => {
    const pg = KD.page(); const d = KD.prefs.dialect || 'mysql';
    el.innerHTML = `<div class="pan-h"><select data-pref="dialect">${Object.entries(DIALECTS).map(([k, v]) => `<option value="${k}"${k === d ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn sm" data-act="copySql">📋 ${t('Kopiuj', 'Copy')}</button><button class="btn sm" data-act="saveSql">💾 .sql</button></div><pre class="code">${KD.hl(toSql(pg, d), 'sql')}</pre><div class="row"><button class="btn sm" data-act="impSql">📥 ${t('Wczytaj z CREATE TABLE…', 'Load from CREATE TABLE…')}</button></div>`;
  } }],
  panelAct(name) {
    const pg = KD.page(); const d = KD.prefs.dialect || 'mysql';
    if (name === 'copySql') { KD.ui.copy(toSql(pg, d)); return true; }
    if (name === 'saveSql') { download(KD.safeName(KD.P.title) + '.sql', toSql(pg, d), 'text/sql'); return true; }
    if (name === 'impSql') { KD.ui.textPrompt(t('Wklej polecenia CREATE TABLE (MySQL, MariaDB, PostgreSQL, SQLite, SQL Server):', 'Paste CREATE TABLE statements (MySQL, MariaDB, PostgreSQL, SQLite, SQL Server):'), '', txt => KD.io.replacePage(parseSql(txt))); return true; }
  },
  templates: TEMPLATES,
  exports: [
    { id: 'sql-mysql', name: 'SQL · MySQL / MariaDB', ext: '.sql', mime: 'text/sql', run: pg => toSql(pg, 'mysql') },
    { id: 'sql-pg', name: 'SQL · PostgreSQL', ext: '.sql', mime: 'text/sql', run: pg => toSql(pg, 'pg') },
    { id: 'sql-sqlite', name: 'SQL · SQLite', ext: '.sql', mime: 'text/sql', run: pg => toSql(pg, 'sqlite') },
    { id: 'sql-mssql', name: 'SQL · SQL Server', ext: '.sql', mime: 'text/sql', run: pg => toSql(pg, 'mssql') },
    { id: 'dbml', name: 'DBML (dbdiagram.io)', ext: '.dbml', mime: 'text/plain', run: toDbml },
  ],
  mermaid: toMermaid, plantuml: toPlantUML,
  imports: [
    { id: 'sql', name: 'SQL (CREATE TABLE)', ext: ['.sql'], run: txt => parseSql(txt) },
    { id: 'dbml', name: 'DBML', ext: ['.dbml'], run: txt => parseDbml(txt) },
  ],
  parseMermaid: parseMermaidER,
  stats: pg => `${pg.nodes.filter(n => n.type === 'er.entity').length} ${t('tabel', 'tables')} · ${pg.edges.length} ${t('związków', 'relationships')}`,
};
const download = (...a) => KD.download(...a);
})();
