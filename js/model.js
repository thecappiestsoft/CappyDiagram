/* KapiDiagram · model projektu: projekt → strony → węzły i krawędzie; historia zmian */
'use strict';
(function () {
const { uid, deep, t } = KD;

KD.FORMAT = 'KapiDiagram';
KD.VERSION = 1;
KD.EXT = '.KapiDiagram';
KD.MOD = {};      // moduły: er, uml, flow (+ ogólny)
KD.SH = {};       // kształty
KD.ET = {};       // typy połączeń

/** rejestracja kształtu */
KD.shape = (type, def) => { KD.SH[type] = Object.assign({ type, w: 120, h: 60, geo: 'rect', st: {}, text: '' }, def); };
KD.edgeType = (type, def) => { KD.ET[type] = Object.assign({ type, s: 'none', e: 'arrow', dash: false }, def); };

const BASE_ST = { fill: '#ffffff', stroke: '#475569', sw: 1.5, color: '#1e293b', fs: 13, bold: false, italic: false, align: 'c', valign: 'm', r: 6, shadow: true, op: 1, dash: '' };
const BASE_EST = { stroke: '#475569', sw: 1.6, dash: '', route: '', color: '#334155', fs: 12 };
KD.BASE_ST = BASE_ST; KD.BASE_EST = BASE_EST;

/** pełny styl węzła: domyślne → kształt → węzeł */
KD.stOf = n => Object.assign({}, BASE_ST, (KD.SH[n.type] || {}).st, n.st);
KD.estOf = e => Object.assign({}, BASE_EST, (KD.ET[e.type] || {}).st, e.st);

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
  const o = JSON.parse(s); const views = {}; KD.P.pages.forEach(p => { views[p.id] = p.view; });
  KD.P.pages = o.pages.map(p => Object.assign(p, { view: views[p.id] || { x: 40, y: 40, z: 1 } })); KD.P.cur = Math.min(o.cur, KD.P.pages.length - 1); KD.P.title = o.title;
}
KD.undo = () => { if (!H.undo.length) return false; H.redo.push(KD.snapshot()); restore(H.undo.pop()); return true; };
KD.redo = () => { if (!H.redo.length) return false; H.undo.push(KD.snapshot()); restore(H.redo.pop()); return true; };
KD.clearHist = () => { H.undo.length = 0; H.redo.length = 0; };

/** normalizacja wczytanego projektu (także starszych wersji) */
KD.normalize = P => {
  if (!P || !Array.isArray(P.pages)) throw new Error(t('To nie jest plik KapiDiagram.', 'Not a KapiDiagram file.'));
  P.format = KD.FORMAT; P.version = KD.VERSION; P.cur = Math.min(P.cur || 0, P.pages.length - 1);
  for (const pg of P.pages) {
    pg.id = pg.id || uid('p'); pg.module = KD.MOD[pg.module] ? pg.module : 'flow';
    pg.nodes = (pg.nodes || []).filter(n => KD.SH[n.type]); pg.edges = pg.edges || [];
    const ids = new Set(pg.nodes.map(n => n.id));
    pg.edges = pg.edges.filter(e => e.s && e.t && ids.has(e.s.n) && ids.has(e.t.n));
    for (const n of pg.nodes) { n.st = n.st || {}; n.d = n.d || {}; n.text = n.text == null ? '' : String(n.text); }
    for (const e of pg.edges) { e.st = e.st || {}; e.d = e.d || {}; if (!KD.ET[e.type]) e.type = KD.MOD[pg.module].defEdge; }
    pg.opts = Object.assign({ grid: true, snap: true, card: 'hover', notation: 'crow', bg: '' }, pg.opts || {});
    pg.view = pg.view || { x: 40, y: 40, z: 1 };
    KD.autosize(pg);
  }
  return P;
};
})();
