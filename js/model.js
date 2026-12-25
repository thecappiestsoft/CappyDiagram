/* CappyDiagram · model projektu: projekt → strony → węzły i krawędzie; historia zmian */
'use strict';
(function () {
const { uid, deep, t, plain, isObj, text, oneOf, safeId, uniqueIds, num, color, imgSrc } = KD;

KD.FORMAT = 'KapiDiagram';
KD.VERSION = 1;
KD.EXT = '.CappyDiagram';
KD.MOD = Object.create(null); // bez pól wbudowanych: typ „constructor” z pliku nie jest kształtem
//     // moduły: er, uml, flow (+ ogólny)
KD.SH = Object.create(null);       // kształty
KD.ET = Object.create(null);       // typy połączeń

/** rejestracja kształtu */
KD.shape = (type, def) => { KD.SH[type] = Object.assign({ type, w: 120, h: 60, geo: 'rect', st: {}, text: '' }, def); };
KD.edgeType = (type, def) => { KD.ET[type] = Object.assign({ type, s: 'none', e: 'arrow', dash: false }, def); };

const BASE_ST = { fill: '#ffffff', stroke: '#475569', sw: 1.5, color: '#1e293b', fs: 13, bold: false, italic: false, align: 'c', valign: 'm', r: 6, shadow: true, op: 1, dash: '' };
const BASE_EST = { stroke: '#475569', sw: 1.6, dash: '', route: '', color: '#334155', fs: 12 };
KD.BASE_ST = BASE_ST; KD.BASE_EST = BASE_EST;

/** pola stylu: co wolno w nich zapisać; zła wartość znika, więc obowiązuje domyślna */
const nn = (a, b) => v => { const x = num(v, null, a, b); return x === null ? undefined : x; }, bool = v => (typeof v === 'boolean' ? v : typeof v === 'number' ? !!v : undefined), col = v => color(v, undefined), from = L => v => oneOf(v, L, undefined);
const STYLE = { fill: v => color(v) || undefined, stroke: v => color(v) || undefined, color: v => color(v) || undefined, sw: nn(0, 200), fs: nn(1, 500), r: nn(0, 1000), op: nn(0, 1), bold: bool, italic: bool, shadow: bool, align: from(['l', 'c', 'r']), valign: from(['t', 'm', 'b']), dash: v => (typeof v === 'string' && /^[\d\s.,]{0,40}$/.test(v) ? v : undefined), route: from(['', 'orth', 'straight', 'curve']), tint: v => (typeof v === 'string' && /^[a-z]{1,20}$/.test(v) ? v : undefined) };
const only = (o, R) => { for (const k of Object.keys(R)) if (k in o) { const v = R[k](o[k]); if (v === undefined) delete o[k]; else o[k] = v; } return o; };
const cleanSt = st => only(isObj(st) ? { ...st } : {}, STYLE);
/** położenie i rozmiar zawsze jako liczby (drugie zabezpieczenie przy rysowaniu) */
KD.geo = n => (n && [n.x, n.y, n.w, n.h].every(Number.isFinite) ? n : n && Object.assign({}, n, { x: num(n.x), y: num(n.y), w: num(n.w, 120, 1, 1e5), h: num(n.h, 60, 1, 1e5) }));
/** pełny styl węzła: domyślne → kształt → węzeł */
KD.stOf = n => Object.assign({}, BASE_ST, (KD.SH[n.type] || {}).st, cleanSt(n.st));
KD.estOf = e => Object.assign({}, BASE_EST, (KD.ET[e.type] || {}).st, cleanSt(e.st));

KD.newPage = (module = 'flow', name) => ({
  id: uid('p'), name: name || KD.MOD[module] && KD.MOD[module].pageName() || t('Strona', 'Page'), module,
  nodes: [], edges: [], opts: Object.assign({ grid: true, snap: true, card: 'hover', notation: 'crow', bg: '' }, (KD.MOD[module] || {}).pageOpts || {}),
  view: { x: 40, y: 40, z: 1 },
});
KD.newProject = (module = 'flow', title) => ({
  format: KD.FORMAT, version: KD.VERSION, title: title || t('Mój diagram', 'My diagram'),
  created: new Date().toISOString(), modified: new Date().toISOString(),
  pages: [KD.newPage(module)], cur: 0,
});

/** nowy węzeł z kształtu */
KD.newNode = (type, x = 0, y = 0, extra = {}) => {
  const S = KD.SH[type]; if (!S) throw new Error('shape ' + type);
  const n = { id: uid('n'), type, x, y, w: S.w, h: S.h, text: typeof S.text === 'function' ? S.text() : S.text, st: {}, d: S.data ? deep(typeof S.data === 'function' ? S.data() : S.data) : {} };
  Object.assign(n, extra);
  if (S.auto) S.auto(n);
  return n;
};
KD.newEdge = (type, s, tt, extra = {}) => {
  const E = KD.ET[type] || {};
  const e = { id: uid('e'), type, s: { n: s }, t: { n: tt }, text: typeof E.text === 'function' ? E.text() : (E.text || ''), sl: E.sl || '', tl: E.tl || '', st: {}, d: E.data ? deep(E.data) : {} };
  return Object.assign(e, extra);
};

/* ---------- dostęp ---------- */
KD.page = () => KD.P.pages[KD.P.cur];
KD.node = (id, pg = KD.page()) => pg.nodes.find(n => n.id === id);
KD.edge = (id, pg = KD.page()) => pg.edges.find(e => e.id === id);
KD.item = id => KD.node(id) || KD.edge(id);
KD.mod = (pg = KD.page()) => KD.MOD[pg.module] || KD.MOD.flow;

/** porządek rysowania: kontenery pod spodem */
KD.drawOrder = pg => pg.nodes.slice().sort((a, b) => ((KD.SH[b.type] || {}).container ? 1 : 0) - ((KD.SH[a.type] || {}).container ? 1 : 0));

/** przeliczenie automatycznych rozmiarów */
KD.autosize = (pg = KD.page()) => { for (const n of pg.nodes) { const S = KD.SH[n.type]; if (S && S.auto) S.auto(n); } };

/* ---------- historia ---------- */
const H = KD.hist = { undo: [], redo: [], max: 200 };
KD.snapshot = () => JSON.stringify({ cur: KD.P.cur, pages: KD.P.pages.map(p => ({ ...p, view: undefined })) , title: KD.P.title });
KD.pushHist = () => { H.undo.push(KD.snapshot()); if (H.undo.length > H.max) H.undo.shift(); H.redo.length = 0; };
function restore(s) {
  const o = KD.normalize(JSON.parse(s)); const views = {}; KD.P.pages.forEach(p => { views[p.id] = p.view; });
  KD.P.pages = o.pages.map(p => Object.assign(p, { view: views[p.id] || { x: 40, y: 40, z: 1 } })); KD.P.cur = Math.min(o.cur, KD.P.pages.length - 1); KD.P.title = o.title;
}
KD.undo = () => { if (!H.undo.length) return false; H.redo.push(KD.snapshot()); restore(H.undo.pop()); return true; };
KD.redo = () => { if (!H.redo.length) return false; H.undo.push(KD.snapshot()); restore(H.redo.pop()); return true; };
KD.clearHist = () => { H.undo.length = 0; H.redo.length = 0; };

/* ---------- dane z pliku, importu, schowka i pamięci przeglądarki: sprawdzona kopia ---------- */
const str = v => text(v), lines = v => (Array.isArray(v) ? v.filter(x => x != null && typeof x !== 'object').map(str) : []), rows = R => v => (Array.isArray(v) ? v.filter(isObj).map(x => only(x, R)) : []);
const NODE_D = { stereo: str, kind: str, els: str, body: str, gw: str, dns: str, vlan: str, abstract: bool, hideA: bool, hideO: bool, open: bool, split: nn(0, 1), src: imgSrc, ops: lines, ifaces: rows({ n: str, ip: str, mask: str, vlan: str }) };
const COLUMN = { n: str, t: str, def: str, pk: bool, fk: bool, nn: bool, uq: bool, ai: bool };
const ENDINGS = ['none', 'arrow', 'arrowS', 'open', 'tri', 'dia', 'diaF', 'circ', 'dot', 'cross', 'one', 'zeroOne', 'oneMany', 'zeroMany', 'many'];
const EDGE_D = { ca: str, cb: str, fk: str, jt: str, pa: str, pb: str, y: nn(-1e6, 1e6), se: from(ENDINGS), ee: from(ENDINGS), onDel: v => oneOf(text(v).trim().toUpperCase().replace(/\s+/g, ' '), ['', 'CASCADE', 'SET NULL', 'SET DEFAULT', 'RESTRICT', 'NO ACTION'], '') };
const OPTS = { grid: bool, snap: bool, autoFk: bool, netLabels: bool, card: from(['hover', 'always']), notation: from(['crow', 'chen']), erRoute: from(['', 'free']), netBox: from(['b', 'r']), bg: v => color(v) };
const view = v => (isObj(v) ? { x: num(v.x, 40), y: num(v.y, 40), z: num(v.z, 1, 0.05, 20) } : { x: 40, y: 40, z: 1 });
const port = p => (Array.isArray(p) && p.length === 2 && p.every(Number.isFinite) ? p.map(x => num(x, 0.5, 0, 1)) : null);
function cleanNode(n) {
  const S = KD.SH[n.type]; n.id = safeId(n.id) || uid('n'); n.text = text(n.text); n.x = num(n.x); n.y = num(n.y); n.w = num(n.w, S.w, 1, 1e5); n.h = num(n.h, S.h, 1, 1e5); if ('lock' in n) n.lock = !!n.lock;
  n.st = cleanSt(n.st); n.d = only(isObj(n.d) ? n.d : {}, NODE_D);
  if ('attrs' in n.d) n.d.attrs = n.type === 'er.entity' ? rows(COLUMN)(n.d.attrs).map(a => ('n' in a ? a : { n: '', ...a })) : lines(n.d.attrs);
  if (S.mod === 'net' && Array.isArray(n.d.ifaces)) n.d.ifaces = n.d.ifaces.map(i => ('n' in i ? i : { n: '', ...i }));
  return n;
}
function cleanEdge(e, module) {
  e.id = safeId(e.id) || uid('e'); if (typeof e.type !== 'string' || !KD.ET[e.type]) e.type = KD.MOD[module].defEdge;
  for (const k of ['text', 'sl', 'tl']) if (k in e) e[k] = text(e[k]);
  for (const k of ['s', 't']) if ('p' in e[k]) e[k].p = port(e[k].p);
  if ('mid' in e) { const v = isObj(e.mid) ? num(e.mid.v, null) : null; if (v === null) delete e.mid; else e.mid = { ax: e.mid.ax === 'y' ? 'y' : 'x', v }; }
  e.st = cleanSt(e.st); e.d = only(isObj(e.d) ? e.d : {}, EDGE_D); return e;
}
/** strona (także z importu i ze schowka): typy, wartości z listy, identyfikatory razem z połączeniami */
KD.cleanPage = pg => {
  pg = plain(pg); if (!isObj(pg)) return null; const list = v => (Array.isArray(v) ? v.filter(isObj) : []);
  pg.id = safeId(pg.id) || uid('p'); pg.module = typeof pg.module === 'string' && KD.MOD[pg.module] ? pg.module : 'flow'; pg.name = text(pg.name) || KD.MOD[pg.module].pageName();
  pg.nodes = list(pg.nodes).filter(n => typeof n.type === 'string' && KD.SH[n.type]).map(cleanNode);
  const ids = new Set(pg.nodes.map(n => n.id));
  pg.edges = list(pg.edges).filter(e => isObj(e.s) && isObj(e.t) && ids.has(e.s.n = safeId(e.s.n)) && ids.has(e.t.n = safeId(e.t.n))).map(e => cleanEdge(e, pg.module));
  uniqueIds(pg.nodes.concat(pg.edges));
  pg.opts = Object.assign({ grid: true, snap: true, card: 'hover', notation: 'crow', bg: '' }, only(isObj(pg.opts) ? pg.opts : {}, OPTS)); pg.view = view(pg.view);
  KD.autosize(pg); return pg;
};
/** wczytany projekt (także starszych wersji) → sprawdzona kopia */
KD.normalize = P => {
  if (!P || !Array.isArray(P.pages)) throw new Error(t('To nie jest plik CappyDiagram.', 'Not a CappyDiagram file.'));
  P = plain(P); P.format = KD.FORMAT; P.version = KD.VERSION; P.title = text(P.title) || t('Mój diagram', 'My diagram');
  P.pages = uniqueIds(P.pages.map(KD.cleanPage).filter(Boolean)); if (!P.pages.length) P.pages.push(KD.newPage());
  P.cur = Math.round(num(P.cur, 0, 0, P.pages.length - 1)); return P;
};
})();
