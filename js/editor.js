/* CappyDiagram · edytor płótna: widok, zaznaczanie, przeciąganie, łączenie uchwytami, edycja tekstu, schowek, klawiatura */
'use strict';
(function () {
const { t, esc, color, clamp, round, $, rectHit } = KD;
const ED = KD.ed = { sel: new Set(), hover: null, drag: null, space: false, tool: 'select', guides: [], quick: null };
let cv, world, over, gridR, stage;

/* ---------- widok ---------- */
const V = () => KD.page().view;
ED.toWorld = ev => { const r = cv.getBoundingClientRect(); const v = V(); return { x: (ev.clientX - r.left - v.x) / v.z, y: (ev.clientY - r.top - v.y) / v.z }; };
ED.toScreen = p => { const r = cv.getBoundingClientRect(); const v = V(); return { x: r.left + p.x * v.z + v.x, y: r.top + p.y * v.z + v.y }; };
ED.zoomAt = (z, sx, sy) => { const v = V(); const r = cv.getBoundingClientRect(); if (sx == null) { sx = r.width / 2; sy = r.height / 2; } z = clamp(z, 0.15, 4); const wx = (sx - v.x) / v.z, wy = (sy - v.y) / v.z; v.z = z; v.x = sx - wx * z; v.y = sy - wy * z; KD.render(); };
ED.fit = (pad = 50) => {
  const pg = KD.page(); const r = cv.getBoundingClientRect(); const b = KD.pageBounds(pg); if (!pg.nodes.length) { Object.assign(pg.view, { x: 40, y: 40, z: 1 }); KD.render(); return; }
  const z = clamp(Math.min((r.width - pad * 2) / b.w, (r.height - pad * 2) / b.h), 0.2, 1.4);
  Object.assign(pg.view, { z, x: (r.width - b.w * z) / 2 - b.x * z, y: (r.height - b.h * z) / 2 - b.y * z }); KD.render();
};
ED.reveal = id => { const n = KD.node(id); if (!n) return; const r = cv.getBoundingClientRect(); const v = V(); const sx = n.x * v.z + v.x, sy = n.y * v.z + v.y; if (sx < 40 || sy < 40 || sx > r.width - 80 || sy > r.height - 80) { v.x = r.width / 2 - (n.x + n.w / 2) * v.z; v.y = r.height / 2 - (n.y + n.h / 2) * v.z; } KD.render(); };

/* ---------- zaznaczenie ---------- */
ED.select = (ids, add = false) => { if (!add) ED.sel.clear(); for (const id of ids) ED.sel.add(id); hideQuick(); KD.render(); KD.ui.renderSide(); };
ED.selNodes = () => [...ED.sel].map(id => KD.node(id)).filter(Boolean);
ED.selEdges = () => [...ED.sel].map(id => KD.edge(id)).filter(Boolean);
ED.clear = () => { if (ED.sel.size) { ED.sel.clear(); KD.render(); KD.ui.renderSide(); } };
ED.prune = () => { for (const id of [...ED.sel]) if (!KD.item(id)) ED.sel.delete(id); };

/* ---------- trafienia ---------- */
function nodeAt(p, exclude) {
  const pg = KD.page(); const order = KD.drawOrder(pg).reverse(); const pad = 3 / V().z;
  let cont = null;
  for (const n of order) {
    if (n === exclude) continue; const S = KD.SH[n.type] || {};
    if (!rectHit(n, p, pad)) continue;
    if (S.container) { cont = cont || n; continue; }
    return n;
  }
  return cont;
}
ED.nodeAt = nodeAt;
const childrenOf = (c, pg) => pg.nodes.filter(n => n !== c && n.x >= c.x - 1 && n.y >= c.y - 1 && n.x + n.w <= c.x + c.w + 1 && n.y + n.h <= c.y + c.h + 1);

/* ---------- nakładka: uchwyty, prowadnice ---------- */
function overlay() {
  const pg = KD.page(); const z = V().z; let s = '';
  const alt = KD.mod(pg).altView && KD.mod(pg).altView(pg);
  const hl = KD.mod(pg).highlight && KD.mod(pg).highlight();
  if (hl) {
    const n = KD.geo(KD.node(hl.node)); if (n) s += `<rect x="${n.x - 6}" y="${n.y - 6}" width="${n.w + 12}" height="${n.h + 12}" rx="10" class="ov-run"/>`;
    const e = KD.edge(hl.edge); if (e) { const r = KD.route(e, pg, KD.edgeCache(pg)); if (r) s += `<path d="${KD.pathD(r)}" class="ov-runE"/>`; }
  }
  for (const e of ED.selEdges()) {
    const r = KD.route(e, pg, KD.edgeCache(pg)); if (!r) continue;
    s += `<path d="${KD.pathD(r)}" class="ov-esel" style="stroke-width:${6 / z}px"/>`;
    if (!alt) {
      const a = r.pts[0], b = r.pts[r.pts.length - 1];
      if (r.mode === 'orth' && ED.selEdges().length === 1) for (let i = 0; i < r.pts.length - 1; i++) { const p1 = r.pts[i], p2 = r.pts[i + 1]; const L = Math.abs(p1.x - p2.x) + Math.abs(p1.y - p2.y); if (L < 24 / z) continue; const hz = Math.abs(p1.y - p2.y) < 0.5; const mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2; const w = (hz ? 18 : 8) / z, h = (hz ? 8 : 18) / z; s += `<rect x="${mx - w / 2}" y="${my - h / 2}" width="${w}" height="${h}" rx="${4 / z}" class="ov-seg" data-h="sg:${i}:${esc(e.id)}" style="stroke-width:${1.2 / z}px;cursor:${hz ? 'ns-resize' : 'ew-resize'}"><title>${KD.t('Przeciągnij, aby przesunąć odcinek. Dwuklik – trasa automatyczna.', 'Drag to move the segment. Double-click – automatic route.')}</title></rect>`; }
      s += `<circle cx="${a.x}" cy="${a.y}" r="${6 / z}" class="ov-ep" data-h="ep:s:${esc(e.id)}"/><circle cx="${b.x}" cy="${b.y}" r="${6 / z}" class="ov-ep" data-h="ep:t:${esc(e.id)}"/>`;
    }
  }
  const nodes = ED.selNodes().map(KD.geo);
  for (const n of nodes) {
    const S = KD.SH[n.type] || {}; const o = S.outer ? S.outer(n, pg) : n;
    s += `<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" class="ov-sel" style="stroke-width:${1.5 / z}px"/>`;
    if (o !== n) s += `<rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" class="ov-sel2" style="stroke-width:${1 / z}px"/>`;
    if (nodes.length === 1 && !n.lock && !alt) {
      const hs = 8 / z; const hx = [n.x, n.x + n.w / 2, n.x + n.w], hy = [n.y, n.y + n.h / 2, n.y + n.h];
      const dirs = S.auto && !S.container ? ['w', 'e'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
      const P = { nw: [0, 0], n: [1, 0], ne: [2, 0], e: [2, 1], se: [2, 2], s: [1, 2], sw: [0, 2], w: [0, 1] };
      for (const d of dirs) { const [i, j] = P[d]; s += `<rect x="${hx[i] - hs / 2}" y="${hy[j] - hs / 2}" width="${hs}" height="${hs}" rx="${2 / z}" class="ov-h rs-${d}" data-h="rs:${d}:${esc(n.id)}" style="stroke-width:${1.2 / z}px"/>`; }
    }
  }
  // uchwyty łączenia na najechanym (lub jedynym zaznaczonym) węźle
  const hn = ED.drag && (ED.drag.k === 'conn' || ED.drag.k === 'ep') ? null : (KD.geo(KD.node(ED.hover)) || (nodes.length === 1 ? nodes[0] : null));
  if (hn && !alt && !hn.lock && !(KD.SH[hn.type] || {}).container) s += connHandles(hn, z);
  if (ED.drag && (ED.drag.k === 'conn' || ED.drag.k === 'ep')) {
    const d = ED.drag; if (d.target) s += `<rect x="${d.target.x - 4}" y="${d.target.y - 4}" width="${d.target.w + 8}" height="${d.target.h + 8}" rx="8" class="ov-tgt" style="stroke-width:${2.5 / z}px"/>`;
    s += `<path d="M${d.from.x} ${d.from.y}L${d.to.x} ${d.to.y}" class="ov-link" style="stroke-width:${2 / z}px"/>`;
  }
  if (ED.drag && ED.drag.k === 'rubber') { const r = ED.drag.rect; s += `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" class="ov-rub" style="stroke-width:${1 / z}px"/>`; }
  for (const g of ED.guides) s += `<line x1="${g.x1}" y1="${g.y1}" x2="${g.x2}" y2="${g.y2}" class="ov-guide" style="stroke-width:${1 / z}px"/>`;
  over.innerHTML = s;
}
function connHandles(n, z) {
  const S = KD.SH[n.type] || {}; const off = 15 / z, r = 7 / z; let s = '';
  for (const side of ['t', 'r', 'b', 'l']) {
    const p = KD.sidePoint(n, side); const u = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] }[side];
    let x = p.x + u[0] * off, y = p.y + u[1] * off;
    if (S.lifeline && (side === 't' || side === 'b')) continue;
    if (S.outer && side === 'b') y = S.outer(n, KD.page()).y + S.outer(n, KD.page()).h + off * 0.6;
    const rot = { t: -90, r: 0, b: 90, l: 180 }[side];
    s += `<g class="ov-cn" data-h="cn:${side}:${esc(n.id)}" transform="translate(${x},${y}) rotate(${rot}) scale(${1 / z})"><circle r="9" /><path d="M-3.5 -4.5L3 0L-3.5 4.5" /></g>`;
  }
  return s;
}

/* ---------- rysowanie ---------- */
let raf = 0;
KD.render = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; renderNow(); }); };
KD.renderSync = renderNow;
function renderNow() {
  if (!cv) return; const pg = KD.page(); const v = pg.view; ED.prune();
  const dark = document.body.classList.contains('dark');
  const paper = color(pg.opts.bg) || (dark ? '#eef2f7' : '#ffffff');
  const alt = KD.mod(pg).altView && KD.mod(pg).altView(pg);
  world.innerHTML = alt ? alt(pg) : KD.drawWorld(pg, { bg: paper });
  const tr = `translate(${v.x},${v.y}) scale(${v.z})`; world.setAttribute('transform', tr); over.setAttribute('transform', tr);
  stage.classList.toggle('card-always', pg.opts.card === 'always');
  const gs = 20 * v.z; const pat = $('#kdGrid'); pat.setAttribute('width', gs); pat.setAttribute('height', gs); pat.setAttribute('x', v.x % gs); pat.setAttribute('y', v.y % gs);
  $('#kdGrid circle').setAttribute('cx', gs / 2); $('#kdGrid circle').setAttribute('cy', gs / 2); $('#kdGrid circle').setAttribute('r', Math.max(0.7, Math.min(1.4, v.z)));
  gridR.style.display = pg.opts.grid ? '' : 'none'; cv.style.background = color(pg.opts.bg);
  for (const id of ED.sel) { const el = world.querySelector(`[data-id="${CSS.escape(id)}"]`); if (el) el.classList.add('sel'); }
  overlay(); KD.ui && KD.ui.status(); minimap();
  $('#banner').innerHTML = alt ? `👁 ${t('Podgląd w notacji Chena – edytujesz w kurzej stopce', 'Chen notation preview – edit in crow’s foot')} <button class="btn xs" data-act="crowView">${t('Wróć do edycji', 'Back to editing')}</button>` : '';
  $('#banner').style.display = alt ? '' : 'none';
  const zl = $('#zoomLbl'); if (zl) zl.textContent = Math.round(v.z * 100) + '%';
}
function minimap() {
  const m = $('#mini'); if (!m) return; const pg = KD.page(); const box = m.parentElement;
  const b = KD.pageBounds(pg); const r = cv.getBoundingClientRect(); const v = pg.view;
  const vr = { x: -v.x / v.z, y: -v.y / v.z, w: r.width / v.z, h: r.height / v.z };
  const inside = b.x >= vr.x && b.y >= vr.y && b.x + b.w <= vr.x + vr.w && b.y + b.h <= vr.y + vr.h;
  if (!pg.nodes.length || KD.prefs.mini === false || (inside && KD.prefs.mini !== true)) { box.style.display = 'none'; return; } box.style.display = '';
  const x1 = Math.min(b.x, vr.x), y1 = Math.min(b.y, vr.y), x2 = Math.max(b.x + b.w, vr.x + vr.w), y2 = Math.max(b.y + b.h, vr.y + vr.h);
  const W = 160, H = 100, sc = Math.min(W / (x2 - x1), H / (y2 - y1));
  m.dataset.t = JSON.stringify({ x1, y1, sc });
  m.innerHTML = pg.nodes.map(n => `<rect x="${(n.x - x1) * sc}" y="${(n.y - y1) * sc}" width="${Math.max(2, n.w * sc)}" height="${Math.max(2, n.h * sc)}" rx="1" fill="${(KD.SH[n.type] || {}).container ? 'none' : KD.mod(pg).color}" stroke="${KD.mod(pg).color}" stroke-width="0.6" opacity="0.7"/>`).join('') + `<rect x="${(vr.x - x1) * sc}" y="${(vr.y - y1) * sc}" width="${vr.w * sc}" height="${vr.h * sc}" class="mini-vp"/>`;
}

/* ---------- zmiany ---------- */
KD.change = (fn, opts = {}) => {
  KD.pushHist(); const r = fn(); KD.autosize(); KD.dirty(); KD.render(); if (!opts.keepSide) KD.ui.renderSide(); else KD.ui.renderPanel(); return r;
};
KD.dirty = () => { KD.P.modified = new Date().toISOString(); KD.app && KD.app.autosave(); };

/* ---------- tworzenie ---------- */
ED.addNode = (type, at, opts = {}) => {
  const pg = KD.page(); const S = KD.SH[type]; if (!S) return null;
  let p = at;
  if (!p) { const r = cv.getBoundingClientRect(); const v = V(); p = { x: (r.width / 2 - v.x) / v.z, y: (r.height / 2 - v.y) / v.z }; const sel = ED.selNodes()[0]; if (sel) p = { x: sel.x + sel.w / 2, y: sel.y + sel.h + 60 + S.h / 2 }; }
  let n;
  KD.change(() => {
    n = KD.newNode(type, 0, 0); n.x = round(p.x - n.w / 2, pg.opts.snap ? 10 : 1); n.y = round(p.y - n.h / 2, pg.opts.snap ? 10 : 1);
    // nie kładź na innym węźle
    for (let k = 0; k < 30 && pg.nodes.some(m => !(KD.SH[m.type] || {}).container && KD.rectsOverlap(m, n)); k++) n.y += 30;
    if (type === 'flow.term' && pg.nodes.some(m => m.type === 'flow.term')) { n.text = 'STOP'; n.st = { fill: '#fee2e2', stroke: '#dc2626' }; }
    pg.nodes.push(n); ED.sel.clear(); ED.sel.add(n.id);
  });
  if (!opts.noEdit && !(KD.SH[type].noText) && type !== 'g.image') setTimeout(() => ED.editText(n), 60);
  if (type === 'g.image') KD.ui.pickImage(n);
  return n;
};
function connect(A, B, side, drop, keepPorts) {
  const pg = KD.page(); const mod = KD.mod(pg); let e;
  KD.change(() => {
    const type = (mod.edgeFor && mod.edgeFor(A, B)) || mod.defEdge;
    e = KD.newEdge(type, A.id, B.id);
    const route = (KD.ET[type] || {}).route || mod.route;
    if (side && route === 'orth' && pg.module !== 'er') e.s.p = { t: [0.5, 0], b: [0.5, 1], l: [0, 0.5], r: [1, 0.5] }[side];
    if (mod.onConnect) mod.onConnect(e, pg, drop);
    pg.edges.push(e); ED.sel.clear(); ED.sel.add(e.id);
  });
  showQuickEdge(e);
  return e;
}
ED.connect = connect;

/* ---------- szybkie menu: wybór typu połączenia ---------- */
function showQuickEdge(e) {
  const pg = KD.page(); const mod = KD.mod(pg); let items = null;
  if (e.type === 'er.rel') items = [['1', '1', '1 : 1'], ['1', '0..N', '1 : N'], ['0..N', '1', 'N : 1'], ['0..N', '0..N', 'N : M']].map(([a, b, l]) => ({ html: `<b>${l}</b>`, title: `${KD.cardWord(a)} ↔ ${KD.cardWord(b)}`, on: () => { e.d.ca = a; e.d.cb = b; const A = KD.node(e.s.n), B = KD.node(e.t.n); if (!e.d.fk && pg.opts.autoFk !== false) KD.erAddFk(e, A, B); } }));
  else if (mod.quickEdge) { const L = mod.quickEdge(e, pg); if (L) items = L.map(ty => ({ html: edgeIcon(ty), title: KD.ET[ty].name(), on: () => { e.type = ty; const E = KD.ET[ty]; e.text = typeof E.text === 'function' ? E.text() : (E.text || (e.text && !/^«/.test(e.text) ? e.text : '')); } })); }
  if (!items) return;
  const r = KD.route(e, pg, KD.edgeCache(pg)); if (!r) return; const m = KD.polyAt(r.pts, 0.5); const sp = ED.toScreen(m);
  const box = $('#quick'); const sr = stage.getBoundingClientRect();
  box.innerHTML = `<span class="q-l">${e.type === 'er.rel' ? t('Liczebność:', 'Cardinality:') : t('Rodzaj:', 'Type:')}</span>` + items.map((it, i) => `<button data-q="${i}" title="${esc(it.title)}">${it.html}</button>`).join('') + `<button class="q-x" data-q="x" title="${t('zamknij', 'close')}">✕</button>`;
  box.style.left = Math.round(sp.x - sr.left) + 'px'; box.style.top = Math.round(sp.y - sr.top + 16) + 'px'; box.style.display = 'flex';
  ED.quick = { e, items };
}
function edgeIcon(ty) { const E = KD.ET[ty]; const ends = E.ends ? ['none', 'none'] : [E.s, E.e]; return `<svg width="46" height="18" viewBox="0 0 46 18"><path d="M4 9H42" stroke="currentColor" stroke-width="1.6"${E.dash ? ' stroke-dasharray="4 3"' : ''} fill="none"/>${KD.deco(ends[0], { x: 4, y: 9 }, { x: 1, y: 0 }, 'currentColor', 'var(--paper)', 1.4)}${KD.deco(ends[1], { x: 42, y: 9 }, { x: -1, y: 0 }, 'currentColor', 'var(--paper)', 1.4)}</svg>`; }
KD.edgeIcon = edgeIcon;
function hideQuick() { const b = $('#quick'); if (b) b.style.display = 'none'; ED.quick = null; }
ED.hideQuick = hideQuick;

/* ---------- menu szybkiego dodawania (klik na strzałce / upuszczenie w pustym miejscu) ---------- */
function quickAdd(src, side, at, screen) {
  const pg = KD.page(); const mod = KD.mod(pg); const list = mod.quick || [];
  KD.ui.menuAt(screen.x, screen.y, list.map(type => ({ icon: KD.ui.shapeIcon(type, 22), label: KD.SH[type].name(), on: () => {
    let n;
    KD.change(() => {
      n = KD.newNode(type, 0, 0);
      if (at) { n.x = round(at.x - n.w / 2, 10); n.y = round(at.y - n.h / 2, 10); }
      else {
        const gap = 56; const c = KD.center(src);
        if (side === 'b') { n.x = c.x - n.w / 2; n.y = src.y + src.h + gap; } if (side === 't') { n.x = c.x - n.w / 2; n.y = src.y - gap - n.h; }
        if (side === 'r') { n.x = src.x + src.w + gap + 20; n.y = c.y - n.h / 2; } if (side === 'l') { n.x = src.x - gap - 20 - n.w; n.y = c.y - n.h / 2; }
        const S = KD.SH[src.type] || {}; if (S.outer && side === 'b') n.y += 30;
        for (let k = 0; k < 20 && pg.nodes.some(m => m !== n && !(KD.SH[m.type] || {}).container && KD.rectsOverlap(m, n)); k++) { if (side === 'l' || side === 'r') n.y += 40; else n.x += 40; }
        n.x = Math.round(n.x); n.y = Math.round(n.y);
      }
      if (type === 'flow.term') { n.text = 'STOP'; n.st = { fill: '#fee2e2', stroke: '#dc2626' }; }
      pg.nodes.push(n);
    });
    const e = connect(src, n, side, at || KD.center(n));
    ED.sel.clear(); ED.sel.add(n.id); KD.render(); KD.ui.renderSide();
    if (!KD.SH[type].noText) setTimeout(() => ED.editText(n), 60);
    if (e && e.type === 'er.rel') setTimeout(() => showQuickEdge(e), 80);
  } })));
}

/* ---------- edycja tekstu w miejscu ---------- */
ED.editText = (item, part) => {
  const ta = $('#ted'); const pg = KD.page(); const z = V().z; const sr = stage.getBoundingClientRect();
  let box, val, st, commit;
  if (item.s) { // połączenie
    const r = KD.route(item, pg, KD.edgeCache(pg)); if (!r) return; const m = KD.polyAt(r.pts, 0.5);
    box = { x: m.x - 90, y: m.y - 16, w: 180, h: 32 }; val = item.text || ''; st = KD.estOf(item);
    commit = v => { item.text = v; };
  } else {
    const S = KD.SH[item.type] || {};
    if (part === 'attrs' || part === 'ops') { const L = item.d[part] || []; val = L.join('\n'); const y0 = item.y + (item.d.stereo ? 40 : 24) + (part === 'ops' && !item.d.hideA ? Math.max(1, (item.d.attrs || []).length) * 17 + 8 : 0); box = { x: item.x, y: y0, w: Math.max(item.w, 220), h: Math.max(60, (L.length + 1) * 17 + 10) }; st = { ...KD.stOf(item), fs: 12, align: 'l' }; commit = v => { item.d[part] = v.split('\n').map(s => s.replace(/\s+$/, '')).filter(s => s.trim()); item.w = 0; }; ta.classList.add('mono'); }
    else { const tb = KD.textBox(item); box = { x: item.x + tb.x, y: item.y + tb.y, w: Math.max(tb.w, 80), h: Math.max(tb.h, 26) }; val = item.text; st = KD.stOf(item); commit = v => { item.text = v; if (S.auto) item.w = 0; }; ta.classList.remove('mono'); }
  }
  const sp = ED.toScreen(box);
  Object.assign(ta.style, { display: 'block', left: (sp.x - sr.left) + 'px', top: (sp.y - sr.top) + 'px', width: Math.max(80, box.w * z) + 'px', height: Math.max(28, box.h * z) + 'px', fontSize: Math.max(11, (st.fs || 13) * z) + 'px', textAlign: st.align === 'l' ? 'left' : st.align === 'r' ? 'right' : 'center', fontWeight: st.bold ? '700' : '400' });
  ta.value = val; ta.focus(); ta.select();
  ED.editing = { item, commit, orig: val };
};
ED.commitEdit = (cancel) => {
  const ta = $('#ted'); const E = ED.editing; if (!E) return; ED.editing = null; ta.style.display = 'none'; ta.classList.remove('mono');
  if (cancel || ta.value === E.orig) { KD.render(); return; }
  KD.change(() => E.commit(ta.value));
};

/* ---------- schowek ---------- */
KD.clip = null;
ED.copy = (cut) => {
  const pg = KD.page(); const nodes = ED.selNodes(); if (!nodes.length) return;
  const ids = new Set(nodes.map(n => n.id)); const edges = pg.edges.filter(e => ids.has(e.s.n) && ids.has(e.t.n));
  KD.clip = { module: pg.module, nodes: KD.deep(nodes), edges: KD.deep(edges) };
  try { localStorage.setItem('kapidiagram.clip', JSON.stringify(KD.clip)); } catch (e) { }
  if (cut) KD.change(() => removeIds(ids));
};
ED.paste = (offset = 24) => {
  let C = KD.clip; try { C = C || KD.cleanPage(JSON.parse(localStorage.getItem('kapidiagram.clip'))); } catch (e) { }
  if (!C || !C.nodes.length) return;
  const pg = KD.page(); const map = {};
  KD.change(() => {
    ED.sel.clear();
    for (const n of C.nodes) { if (!KD.SH[n.type]) continue; const m = KD.deep(n); m.id = KD.uid('n'); map[n.id] = m.id; m.x += offset; m.y += offset; pg.nodes.push(m); ED.sel.add(m.id); }
    for (const e of C.edges) { if (!map[e.s.n] || !map[e.t.n]) continue; const f = KD.deep(e); f.id = KD.uid('e'); f.s.n = map[e.s.n]; f.t.n = map[e.t.n]; if (!KD.ET[f.type]) f.type = KD.mod(pg).defEdge; pg.edges.push(f); }
    C.nodes.forEach(n => { n.x += offset; n.y += offset; });
  });
};
ED.duplicate = () => { ED.copy(); ED.paste(30); };
function removeIds(ids) { const pg = KD.page(); pg.nodes = pg.nodes.filter(n => !ids.has(n.id)); pg.edges = pg.edges.filter(e => !ids.has(e.id) && !ids.has(e.s.n) && !ids.has(e.t.n)); ED.sel.clear(); }
ED.remove = () => { if (!ED.sel.size) return; const ids = new Set(ED.sel); KD.change(() => removeIds(ids)); };
ED.selectAll = () => { ED.select(KD.page().nodes.map(n => n.id).concat(KD.page().edges.map(e => e.id))); };
ED.nudge = (dx, dy) => { const ns = ED.selNodes().filter(n => !n.lock); if (!ns.length) return; KD.change(() => ns.forEach(n => { n.x += dx; n.y += dy; }), { keepSide: true }); };
ED.order = (front) => { const pg = KD.page(); const ns = ED.selNodes(); if (!ns.length) return; KD.change(() => { pg.nodes = front ? pg.nodes.filter(n => !ns.includes(n)).concat(ns) : ns.concat(pg.nodes.filter(n => !ns.includes(n))); }); };

/* ---------- wskaźnik ---------- */
function down(ev) {
  if (ED.editing) ED.commitEdit();
  hideQuick(); KD.ui.closeMenus();
  const pg = KD.page(); const p = ED.toWorld(ev); const alt = KD.mod(pg).altView && KD.mod(pg).altView(pg);
  stage.focus({ preventScroll: true });
  if (ev.button === 1 || ED.space || ED.tool === 'hand' || (ev.button === 0 && ev.pointerType === 'touch' && !ev.target.closest('.kd-n,.kd-e,[data-h]'))) { startPan(ev); return; }
  if (ev.button === 2) return;
  const h = ev.target.closest('[data-h]');
  if (h && !alt) {
    const [, k, a, id] = /^(\w+):(\w+):([^]*)$/.exec(h.dataset.h);
    if (k === 'rs') { const n = KD.node(id); ED.drag = { k: 'rs', dir: a, n, o: { x: n.x, y: n.y, w: n.w, h: n.h }, p0: p, pushed: false }; capture(ev); return; }
    if (k === 'cn') { const n = KD.node(id); const sp = KD.sidePoint(n, a); ED.drag = { k: 'conn', n, side: a, from: sp, to: p, p0: p, target: null, moved: false }; capture(ev); KD.render(); return; }
    if (k === 'sg') { const e = KD.edge(id); const r = KD.route(e, pg, KD.edgeCache(pg)); if (r) { const p1 = r.pts[+a], p2 = r.pts[+a + 1]; const hz = Math.abs(p1.y - p2.y) < 0.5; if (ev.detail === 2) { KD.change(() => { delete e.mid; }); return; } ED.drag = { k: 'seg', e, ax: hz ? 'y' : 'x', v0: hz ? p1.y : p1.x, p0: p, pushed: false }; capture(ev); return; } }
    if (k === 'ep') { const e = KD.edge(id); const r = KD.route(e, pg, KD.edgeCache(pg)); const fixed = a === 's' ? r.pts[r.pts.length - 1] : r.pts[0]; ED.drag = { k: 'ep', e, end: a, from: fixed, to: p, target: null }; capture(ev); return; }
  }
  const tog = ev.target.closest('.kd-tog'); if (tog && !alt) { const n = KD.node(tog.dataset.tog); if (n) KD.change(() => { n.d.open = n.d.open === false; }, { keepSide: true }); return; }
  const nEl = ev.target.closest('.kd-n'), eEl = ev.target.closest('.kd-e');
  if (nEl && !(alt && false)) {
    let n = KD.node(nEl.dataset.id); if (!n) return;
    // kontener: zaznaczamy go tylko klikając jego ramkę/tytuł; w środku – zaznaczanie obszarem
    if ((KD.SH[n.type] || {}).container && !ev.shiftKey) { const tb = KD.textBox(n); const inTitle = p.y < n.y + Math.max(30, tb.y + tb.h + 4); const nearEdge = p.x < n.x + 8 || p.x > n.x + n.w - 8 || p.y > n.y + n.h - 8; if (!inTitle && !nearEdge && !ED.sel.has(n.id)) { startRubber(ev, p); return; } }
    if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { if (ED.sel.has(n.id)) ED.sel.delete(n.id); else ED.sel.add(n.id); KD.render(); KD.ui.renderSide(); return; }
    if (!ED.sel.has(n.id)) { ED.sel.clear(); ED.sel.add(n.id); KD.ui.renderSide(); }
    if (alt) { KD.render(); return; }
    const moving = ED.selNodes().filter(m => !m.lock);
    const extra = new Set(); for (const m of moving) if ((KD.SH[m.type] || {}).container) childrenOf(m, pg).forEach(c => { if (!c.lock) extra.add(c); });
    const all = [...new Set(moving.concat([...extra]))];
    ED.drag = { k: 'move', lead: n, items: all.map(m => ({ m, x: m.x, y: m.y })), p0: p, pushed: false };
    capture(ev); KD.render(); return;
  }
  if (eEl) {
    const e = KD.edge(eEl.dataset.id); if (!e) return;
    if (ev.shiftKey || ev.ctrlKey) { if (ED.sel.has(e.id)) ED.sel.delete(e.id); else ED.sel.add(e.id); } else { ED.sel.clear(); ED.sel.add(e.id); }
    KD.ui.renderSide(); KD.render();
    if (KD.mod(pg).edgeDrag && !alt) { ED.drag = { k: 'edge', e, p0: p, last: p, pushed: false }; capture(ev); return; }
    if (!alt) { const r = KD.route(e, pg, KD.edgeCache(pg)); if (r && r.mode === 'orth' && r.pts.length > 1) { let bi = -1, bd = Infinity; for (let i = 0; i < r.pts.length - 1; i++) { const d = KD.segDist(p, r.pts[i], r.pts[i + 1]); if (d < bd) { bd = d; bi = i; } } if (bi >= 0 && bd < 10 / V().z) { const p1 = r.pts[bi], p2 = r.pts[bi + 1]; const hz = Math.abs(p1.y - p2.y) < 0.5; ED.drag = { k: 'seg', e, ax: hz ? 'y' : 'x', v0: hz ? p1.y : p1.x, p0: p, pushed: false }; capture(ev); } } }
    return;
  }
  startRubber(ev, p);
}
function startRubber(ev, p) { if (!ev.shiftKey) { ED.sel.clear(); KD.ui.renderSide(); } ED.drag = { k: 'rubber', p0: p, rect: { x: p.x, y: p.y, w: 0, h: 0 }, add: ev.shiftKey }; capture(ev); KD.render(); }
function startPan(ev) { ED.drag = { k: 'pan', sx: ev.clientX, sy: ev.clientY, vx: V().x, vy: V().y }; stage.classList.add('panning'); capture(ev); }
function capture(ev) { try { cv.setPointerCapture(ev.pointerId); } catch (e) { } }
function snapV(v) { return KD.page().opts.snap ? Math.round(v / 10) * 10 : Math.round(v); }
function move(ev) {
  const d = ED.drag; const pg = KD.page(); const p = ED.toWorld(ev); const z = V().z;
  if (!d) {
    const nEl = ev.target.closest('.kd-n'); const hEl = ev.target.closest('.ov-cn');
    const id = hEl ? hEl.dataset.h.replace(/^\w+:\w+:/, '') : nEl ? nEl.dataset.id : (ED.hover && KD.node(ED.hover) && rectHit(KD.node(ED.hover), p, 26 / z) ? ED.hover : null);
    if (id !== ED.hover) { ED.hover = id; overlay(); }
    tip(ev); return;
  }
  hideTip();
  if (d.k === 'pan') { const v = V(); v.x = d.vx + ev.clientX - d.sx; v.y = d.vy + ev.clientY - d.sy; KD.render(); return; }
  if (d.k === 'move') {
    let dx = p.x - d.p0.x, dy = p.y - d.p0.y;
    if (!d.pushed) { if (Math.abs(dx) < 3 / z && Math.abs(dy) < 3 / z) return; KD.pushHist(); d.pushed = true; }
    const L = d.items.find(i => i.m === d.lead) || d.items[0];
    // przyciąganie: prowadnice do innych węzłów, w przeciwnym razie siatka
    ED.guides = [];
    if (!ev.altKey) {
      let nx = L.x + dx, ny = L.y + dy; const w = L.m.w, h = L.m.h; const tol = 6 / z; let gx = null, gy = null;
      const moving = new Set(d.items.map(i => i.m));
      for (const o of pg.nodes) {
        if (moving.has(o) || (KD.SH[o.type] || {}).container) continue;
        for (const [a, b] of [[nx, o.x], [nx + w / 2, o.x + o.w / 2], [nx + w, o.x + o.w], [nx, o.x + o.w], [nx + w, o.x]]) if (gx == null && Math.abs(a - b) < tol) { gx = b - a; ED.guides.push({ x1: b, y1: Math.min(ny, o.y) - 10, x2: b, y2: Math.max(ny + h, o.y + o.h) + 10 }); }
        for (const [a, b] of [[ny, o.y], [ny + h / 2, o.y + o.h / 2], [ny + h, o.y + o.h], [ny, o.y + o.h], [ny + h, o.y]]) if (gy == null && Math.abs(a - b) < tol) { gy = b - a; ED.guides.push({ x1: Math.min(nx, o.x) - 10, y1: b, x2: Math.max(nx + w, o.x + o.w) + 10, y2: b }); }
      }
      dx += gx != null ? gx : (pg.opts.snap ? snapV(nx) - nx : 0); dy += gy != null ? gy : (pg.opts.snap ? snapV(ny) - ny : 0);
    }
    for (const it of d.items) { it.m.x = Math.round(it.x + dx); it.m.y = Math.round(it.y + dy); }
    KD.render(); return;
  }
  if (d.k === 'rs') {
    if (!d.pushed) { KD.pushHist(); d.pushed = true; }
    const n = d.n, o = d.o, S = KD.SH[n.type] || {}; let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
    const px = ev.altKey ? p.x : snapV(p.x), py = ev.altKey ? p.y : snapV(p.y);
    if (d.dir.includes('w')) x1 = Math.min(px, x2 - 12); if (d.dir.includes('e')) x2 = Math.max(px, x1 + 12);
    if (d.dir.includes('n')) y1 = Math.min(py, y2 - 4); if (d.dir.includes('s')) y2 = Math.max(py, y1 + 4);
    let w = x2 - x1, h = y2 - y1;
    if ((S.keepRatio || ev.shiftKey) && d.dir.length === 2) { const k = Math.max(w / o.w, h / o.h); w = o.w * k; h = o.h * k; if (d.dir.includes('w')) x1 = x2 - w; if (d.dir.includes('n')) y1 = y2 - h; }
    n.x = Math.round(x1); n.y = Math.round(y1); n.w = Math.round(Math.max(S.minW || 16, w)); n.h = Math.round(Math.max(S.minH || 12, h));
    if (S.auto) { const ww = n.w; S.auto(n); n.w = Math.max(n.w, ww); }
    KD.render(); return;
  }
  if (d.k === 'conn' || d.k === 'ep') {
    d.to = p; d.moved = d.moved || Math.hypot(p.x - (d.p0 || p).x, p.y - (d.p0 || p).y) > 6 / z;
    const tn = nodeAt(p, d.k === 'conn' ? null : null);
    d.target = tn && (tn !== d.n || ev.altKey) ? tn : (tn === d.n && d.k === 'conn' ? null : tn);
    if (d.k === 'conn' && d.target === d.n && !ev.altKey) d.target = null;
    overlay(); return;
  }
  if (d.k === 'rubber') { const a = d.p0; d.rect = { x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) }; overlay(); return; }
  if (d.k === 'seg') { const dv = d.ax === 'y' ? p.y - d.p0.y : p.x - d.p0.x; if (!d.pushed && Math.abs(dv) < 4 / z) return; if (!d.pushed) { KD.pushHist(); d.pushed = true; } let v = ev.altKey ? Math.round(d.v0 + dv) : snapV(d.v0 + dv); d.e.mid = { ax: d.ax, v }; KD.render(); return; }
  if (d.k === 'edge') { const dy = p.y - d.last.y; if (Math.abs(p.y - d.p0.y) < 3 / z && !d.pushed) return; if (!d.pushed) { KD.pushHist(); d.pushed = true; } if (KD.mod(pg).edgeDrag(d.e, dy)) { d.last = p; KD.render(); } }
}
function up(ev) {
  const d = ED.drag; ED.drag = null; ED.guides = []; stage.classList.remove('panning'); const pg = KD.page();
  if (!d) return;
  if (d.k === 'move' || d.k === 'rs' || d.k === 'edge' || d.k === 'seg') { if (d.pushed) { KD.autosize(); KD.dirty(); KD.ui.renderSide(); } KD.render(); return; }
  if (d.k === 'pan') { KD.app.saveView(); return; }
  if (d.k === 'rubber') {
    const r = d.rect; if (r.w > 3 || r.h > 3) { for (const n of pg.nodes) if (n.x >= r.x && n.y >= r.y && n.x + n.w <= r.x + r.w && n.y + n.h <= r.y + r.h) ED.sel.add(n.id); for (const e of pg.edges) if (ED.sel.has(e.s.n) && ED.sel.has(e.t.n)) ED.sel.add(e.id); }
    KD.ui.renderSide(); KD.render(); return;
  }
  if (d.k === 'conn') {
    if (d.target) { connect(d.n, d.target, d.side, d.to); return; }
    const sr = stage.getBoundingClientRect();
    if (d.moved) quickAdd(d.n, d.side, d.to, { x: ev.clientX, y: ev.clientY });
    else { const hp = ED.toScreen(KD.sidePoint(d.n, d.side)); quickAdd(d.n, d.side, null, { x: hp.x + 14, y: hp.y + 10 }); }
    KD.render(); return;
  }
  if (d.k === 'ep') {
    if (d.target) KD.change(() => { const end = d.e[d.end]; end.n = d.target.id; end.p = null; });
    KD.render();
  }
}

/* ---------- dymki ---------- */
function tip(ev) {
  const el = ev.target.closest('.kd-e'); const box = $('#tip');
  if (!el) { hideTip(); return; }
  const pg = KD.page(); const e = KD.edge(el.dataset.id); const mod = KD.mod(pg);
  const html = e && mod.tip ? mod.tip(e, pg) : '';
  if (!html) { hideTip(); return; }
  const sr = stage.getBoundingClientRect(); box.innerHTML = html; box.style.display = 'block';
  box.style.left = Math.min(sr.width - box.offsetWidth - 8, ev.clientX - sr.left + 14) + 'px'; box.style.top = (ev.clientY - sr.top + 16) + 'px';
}
function hideTip() { const b = $('#tip'); if (b) b.style.display = 'none'; }

/* ---------- dwuklik, menu kontekstowe, kółko ---------- */
function dbl(ev) {
  const pg = KD.page(); const p = ED.toWorld(ev); if (KD.mod(pg).altView && KD.mod(pg).altView(pg)) return;
  const nEl = ev.target.closest('.kd-n'), eEl = ev.target.closest('.kd-e');
  if (nEl) {
    const n = KD.node(nEl.dataset.id); const S = KD.SH[n.type];
    if (n.type === 'er.entity') { if (p.y < n.y + 32) ED.editText(n); else { const i = Math.floor((p.y - n.y - 36) / 22); KD.ui.renderSide(); setTimeout(() => { const inp = document.querySelector(`.attr-t tr[data-i="${i}"] input[data-attr="n"]`); if (inp) { inp.focus(); inp.select(); } }, 30); } return; }
    if (['uml.class', 'uml.abstract', 'uml.interface', 'uml.enum', 'uml.object'].includes(n.type)) { const head = (n.d.stereo ? 16 : 0) + 24; if (p.y < n.y + head) ED.editText(n); else { const hA = n.d.hideA ? 0 : Math.max(1, (n.d.attrs || []).length) * 17 + 8; ED.editText(n, p.y < n.y + head + hA && !n.d.hideA ? 'attrs' : (n.d.hideO ? 'attrs' : 'ops')); } return; }
    if (n.type === 'g.image') { KD.ui.pickImage(n); return; }
    if (!S.noText) ED.editText(n); return;
  }
  if (eEl) { const e = KD.edge(eEl.dataset.id); if (e) ED.editText(e); return; }
  quickAddFree(p, ev);
}
function quickAddFree(p, ev) {
  const pg = KD.page(); const mod = KD.mod(pg);
  KD.ui.menuAt(ev.clientX, ev.clientY, (mod.quick || []).map(type => ({ icon: KD.ui.shapeIcon(type, 22), label: KD.SH[type].name(), on: () => ED.addNode(type, p) })));
}
function ctx(ev) {
  ev.preventDefault(); const pg = KD.page(); const nEl = ev.target.closest('.kd-n'), eEl = ev.target.closest('.kd-e'); const p = ED.toWorld(ev);
  const id = nEl ? nEl.dataset.id : eEl ? eEl.dataset.id : null; if (id && !ED.sel.has(id)) { ED.select([id]); }
  const has = ED.sel.size > 0, nodes = ED.selNodes();
  const items = [];
  if (has) {
    if (nodes.length === 1 && !KD.SH[nodes[0].type].noText) items.push({ icon: '✏️', label: t('Edytuj tekst', 'Edit text'), key: 'F2', on: () => ED.editText(nodes[0]) });
    if (!nodes.length && ED.selEdges().length === 1) items.push({ icon: '✏️', label: t('Edytuj etykietę', 'Edit label'), key: 'F2', on: () => ED.editText(ED.selEdges()[0]) });
    items.push({ icon: '✂️', label: t('Wytnij', 'Cut'), key: 'Ctrl+X', on: () => ED.copy(true) }, { icon: '📄', label: t('Kopiuj', 'Copy'), key: 'Ctrl+C', on: () => ED.copy() }, { icon: '⧉', label: t('Duplikuj', 'Duplicate'), key: 'Ctrl+D', on: ED.duplicate });
    if (nodes.length) items.push('-', { icon: '⬆️', label: t('Na wierzch', 'Bring to front'), on: () => ED.order(true) }, { icon: '⬇️', label: t('Na spód', 'Send to back'), on: () => ED.order(false) }, { icon: nodes.every(n => n.lock) ? '🔓' : '🔒', label: nodes.every(n => n.lock) ? t('Odblokuj', 'Unlock') : t('Zablokuj położenie', 'Lock position'), on: () => KD.change(() => { const v = !nodes.every(n => n.lock); nodes.forEach(n => { n.lock = v; }); }) });
    if (nodes.length > 1) items.push('-', { icon: '⫷', label: t('Wyrównaj do lewej', 'Align left'), on: () => KD.change(() => KD.align(nodes, 'l')) }, { icon: '⫼', label: t('Wyśrodkuj w pionie', 'Center horizontally'), on: () => KD.change(() => KD.align(nodes, 'c')) }, { icon: '⫠', label: t('Wyrównaj do góry', 'Align top'), on: () => KD.change(() => KD.align(nodes, 't')) });
    items.push('-', { icon: '🗑', label: t('Usuń', 'Delete'), key: 'Del', danger: true, on: ED.remove });
  } else {
    items.push({ icon: '📋', label: t('Wklej', 'Paste'), key: 'Ctrl+V', on: () => ED.paste(0) }, { icon: '＋', label: t('Dodaj element…', 'Add element…'), on: () => quickAddFree(p, ev) }, '-', { icon: '🪄', label: t('Ułóż automatycznie', 'Auto layout'), on: () => KD.ui.autoLayout() }, { icon: '🔍', label: t('Dopasuj widok', 'Fit to screen'), key: 'Ctrl+0', on: () => ED.fit() }, { icon: '☑️', label: t('Zaznacz wszystko', 'Select all'), key: 'Ctrl+A', on: ED.selectAll });
  }
  KD.ui.menuAt(ev.clientX, ev.clientY, items);
}
function wheel(ev) {
  ev.preventDefault(); const r = cv.getBoundingClientRect();
  if (ev.ctrlKey || ev.metaKey) { const k = Math.exp(-ev.deltaY * (ev.deltaMode ? 0.05 : 0.0018)); ED.zoomAt(V().z * k, ev.clientX - r.left, ev.clientY - r.top); }
  else { const v = V(); const m = ev.deltaMode ? 30 : 1; v.x -= (ev.shiftKey ? ev.deltaY : ev.deltaX) * m; v.y -= (ev.shiftKey ? 0 : ev.deltaY) * m; KD.render(); KD.app.saveView(); }
}

/* ---------- klawiatura ---------- */
function key(ev) {
  const tg = ev.target; const typing = tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable);
  const c = ev.ctrlKey || ev.metaKey; const k = ev.key.toLowerCase();
  if (ED.editing && tg.id === 'ted') { if (ev.key === 'Escape') { ED.commitEdit(true); ev.preventDefault(); } else if ((ev.key === 'Enter' && (c || !ev.shiftKey && !String(ED.editing.orig).includes('\n') && !ED.editing.item.s && KD.mod().id !== 'flow' && KD.SH[ED.editing.item.type] && !['uml.class', 'uml.abstract', 'uml.interface', 'uml.enum', 'uml.object', 'g.note', 'flow.proc'].includes(ED.editing.item.type))) || ev.key === 'Tab') { ED.commitEdit(); ev.preventDefault(); } return; }
  if (c && k === 's') { ev.preventDefault(); KD.app.save(ev.shiftKey); return; }
  if (c && k === 'o') { ev.preventDefault(); KD.app.open(); return; }
  if (c && k === 'e') { ev.preventDefault(); KD.ui.exportDlg(); return; }
  if (c && k === 'p') { ev.preventDefault(); KD.ui.printDlg(); return; }
  if (typing) return;
  if (c && k === 'z' && !ev.shiftKey) { ev.preventDefault(); KD.ui.undo(); return; }
  if ((c && k === 'y') || (c && k === 'z' && ev.shiftKey)) { ev.preventDefault(); KD.ui.redo(); return; }
  if (c && k === 'c') { ED.copy(); return; }
  if (c && k === 'x') { ED.copy(true); return; }
  if (c && k === 'v') { return; } // obsługa w zdarzeniu paste
  if (c && k === 'd') { ev.preventDefault(); ED.duplicate(); return; }
  if (c && k === 'a') { ev.preventDefault(); ED.selectAll(); return; }
  if (c && (k === '0')) { ev.preventDefault(); ED.fit(); return; }
  if (c && (k === '=' || k === '+')) { ev.preventDefault(); ED.zoomAt(V().z * 1.2); return; }
  if (c && k === '-') { ev.preventDefault(); ED.zoomAt(V().z / 1.2); return; }
  if (k === 'delete' || k === 'backspace') { ev.preventDefault(); ED.remove(); return; }
  if (k === 'escape') { KD.ui.closeMenus(); hideQuick(); ED.clear(); return; }
  if (k === 'f2' || (k === 'enter' && ED.sel.size === 1)) { ev.preventDefault(); const it = KD.item([...ED.sel][0]); if (it && (it.s || !KD.SH[it.type].noText)) ED.editText(it); return; }
  if (k === ' ') { ED.space = true; stage.classList.add('grab'); ev.preventDefault(); return; }
  const arrows = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] };
  if (arrows[k]) { ev.preventDefault(); const s = ev.shiftKey ? 10 : 1; ED.nudge(arrows[k][0] * s, arrows[k][1] * s); return; }
  if (!c && !ev.altKey && /^[a-z]$/.test(k) && KD.ui.shortcut(k)) ev.preventDefault();
}
function keyup(ev) { if (ev.key === ' ') { ED.space = false; stage.classList.remove('grab'); } }

/* ---------- wklejanie z systemu (obraz, Mermaid, PlantUML, SQL, tekst) ---------- */
async function paste(ev) {
  const tg = ev.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return;
  const dt = ev.clipboardData; if (!dt) return; ev.preventDefault();
  const img = [...dt.items].find(i => i.type.startsWith('image/'));
  if (img) { const url = await KD.readFileAs(img.getAsFile(), 'url'); KD.io.insertImage(url); return; }
  const txt = dt.getData('text/plain') || '';
  let own = null; try { own = JSON.parse(localStorage.getItem('kapidiagram.clip')); } catch (e) { }
  if (own && (!txt.trim() || txt.trim() === (localStorage.getItem('kapidiagram.cliptxt') || '').trim())) { ED.paste(); return; }
  if (txt.trim() && KD.io.pasteText(txt)) return;
  ED.paste();
}

/* ---------- start ---------- */
ED.init = () => {
  cv = $('#cv'); world = $('#world'); over = $('#over'); gridR = $('#gridR'); stage = $('#stage');
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('pointerleave', () => { if (!ED.drag && ED.hover) { ED.hover = null; overlay(); } hideTip(); });
  cv.addEventListener('dblclick', dbl); cv.addEventListener('contextmenu', ctx); cv.addEventListener('wheel', wheel, { passive: false });
  document.addEventListener('keydown', key); document.addEventListener('keyup', keyup); document.addEventListener('paste', paste);
  document.addEventListener('copy', ev => { const tg = ev.target; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA')) return; if (ED.selNodes().length) { ED.copy(); const txt = ED.selNodes().map(n => n.text).join('\n'); try { localStorage.setItem('kapidiagram.cliptxt', txt); } catch (e) { } ev.clipboardData.setData('text/plain', txt); ev.preventDefault(); } });
  $('#ted').addEventListener('blur', () => setTimeout(() => { if (ED.editing && document.activeElement !== $('#ted')) ED.commitEdit(); }, 80));
  $('#quick').addEventListener('click', ev => { const b = ev.target.closest('[data-q]'); if (!b || !ED.quick) return; if (b.dataset.q === 'x') { hideQuick(); return; } const it = ED.quick.items[+b.dataset.q]; const e = ED.quick.e; KD.change(() => it.on()); ED.select([e.id]); });
  // upuszczanie z palety i plików
  stage.addEventListener('dragover', ev => { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; stage.classList.add('dropping'); });
  stage.addEventListener('dragleave', () => stage.classList.remove('dropping'));
  stage.addEventListener('drop', ev => {
    ev.preventDefault(); stage.classList.remove('dropping'); const p = ED.toWorld(ev);
    const type = ev.dataTransfer.getData('text/kd-shape'); if (type) { ED.addNode(type, p); return; }
    const f = ev.dataTransfer.files && ev.dataTransfer.files[0]; if (f) KD.io.openFile(f, p);
  });
  const mm = $('#mini'); const miniGo = ev => { const T = JSON.parse(mm.dataset.t || '{}'); if (!T.sc) return; const r = mm.getBoundingClientRect(); const wx = (ev.clientX - r.left) / T.sc + T.x1, wy = (ev.clientY - r.top) / T.sc + T.y1; const cr = cv.getBoundingClientRect(); const v = V(); v.x = cr.width / 2 - wx * v.z; v.y = cr.height / 2 - wy * v.z; KD.render(); };
  mm.addEventListener('pointerdown', ev => { miniGo(ev); mm.setPointerCapture(ev.pointerId); mm.onpointermove = miniGo; });
  mm.addEventListener('pointerup', () => { mm.onpointermove = null; KD.app.saveView(); });
  window.addEventListener('resize', () => KD.render());
};
})();
