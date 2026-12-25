/* CappyDiagram · rysowanie: kształty, prowadzenie połączeń, zakończenia linii, cała strona jako SVG */
'use strict';
(function () {
const { esc, num, color, wrap, measure, FONT, MONO, polyAt, clamp, dist } = KD;

/* ---------- geometria kształtów (współrzędne względne 0..w, 0..h) ---------- */
const GEO = {
  rect: (w, h) => `M0 0H${w}V${h}H0Z`,
  round: (w, h, r) => { r = Math.min(r || 8, w / 2, h / 2); return `M${r} 0H${w - r}Q${w} 0 ${w} ${r}V${h - r}Q${w} ${h} ${w - r} ${h}H${r}Q0 ${h} 0 ${h - r}V${r}Q0 0 ${r} 0Z`; },
  ellipse: (w, h) => `M0 ${h / 2}A${w / 2} ${h / 2} 0 1 0 ${w} ${h / 2}A${w / 2} ${h / 2} 0 1 0 0 ${h / 2}Z`,
  diamond: (w, h) => `M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}L0 ${h / 2}Z`,
  para: (w, h) => { const k = Math.min(h * 0.35, w * 0.2); return `M${k} 0H${w}L${w - k} ${h}H0Z`; },
  hex: (w, h) => { const k = Math.min(h * 0.4, w * 0.2); return `M${k} 0H${w - k}L${w} ${h / 2}L${w - k} ${h}H${k}L0 ${h / 2}Z`; },
  stadium: (w, h) => { const r = Math.min(h / 2, w / 2); return `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 ${r} 0Z`; },
  cyl: (w, h) => { const ry = Math.min(12, h * 0.18); return `M0 ${ry}A${w / 2} ${ry} 0 0 1 ${w} ${ry}V${h - ry}A${w / 2} ${ry} 0 0 1 0 ${h - ry}Z`; },
  doc: (w, h) => { const a = Math.min(10, h * 0.15); return `M0 0H${w}V${h - a}C${w * 0.75} ${h - 3 * a} ${w * 0.25} ${h + a} 0 ${h - a}Z`; },
  note: (w, h) => { const f = Math.min(16, w / 4, h / 4); return `M0 0H${w - f}L${w} ${f}V${h}H0Z`; },
  tri: (w, h) => `M${w / 2} 0L${w} ${h}H0Z`,
  pentR: (w, h) => { const k = Math.min(h / 2, w * 0.25); return `M0 0H${w - k}L${w} ${h / 2}L${w - k} ${h}H0Z`; },
  notchL: (w, h) => { const k = Math.min(h / 2, w * 0.25); return `M0 0H${w}V${h}H0L${k} ${h / 2}Z`; },
  folder: (w, h) => { const tw = Math.min(w * 0.45, 90), th = 14; return `M0 ${th}V0H${tw}V${th}H${w}V${h}H0Z`; },
  cube: (w, h) => { const d = Math.min(14, w / 5, h / 5); return `M0 ${d}L${d} 0H${w}V${h - d}L${w - d} ${h}H0Z`; },
  cloud: (w, h) => `M${w * 0.25} ${h * 0.8}C${w * -0.05} ${h * 0.8} ${w * -0.02} ${h * 0.38} ${w * 0.2} ${h * 0.4}C${w * 0.18} ${h * 0.08} ${w * 0.52} ${h * 0.02} ${w * 0.58} ${h * 0.25}C${w * 0.7} ${h * 0.05} ${w * 0.98} ${h * 0.18} ${w * 0.88} ${h * 0.45}C${w * 1.06} ${h * 0.55} ${w * 1.0} ${h * 0.86} ${w * 0.78} ${h * 0.82}C${w * 0.7} ${h * 1.0} ${w * 0.38} ${h * 0.98} ${w * 0.25} ${h * 0.8}Z`,
  none: () => '',
};
KD.GEO = GEO;
/** dodatkowe linie wybranych kształtów */
const GEO_EXTRA = {
  cyl: (w, h) => { const ry = Math.min(12, h * 0.18); return `M0 ${ry}A${w / 2} ${ry} 0 0 0 ${w} ${ry}`; },
  note: (w, h) => { const f = Math.min(16, w / 4, h / 4); return `M${w - f} 0V${f}H${w}`; },
  cube: (w, h) => { const d = Math.min(14, w / 5, h / 5); return `M0 ${d}H${w - d}V${h}M${w - d} ${d}L${w} 0`; },
};
KD.GEO_EXTRA = GEO_EXTRA;
/** obszar tekstu w kształcie */
const TEXTBOX = {
  diamond: (w, h) => ({ x: w * 0.2, y: h * 0.2, w: w * 0.6, h: h * 0.6 }),
  para: (w, h) => { const k = Math.min(h * 0.35, w * 0.2); return { x: k, y: 4, w: w - 2 * k, h: h - 8 }; },
  hex: (w, h) => { const k = Math.min(h * 0.4, w * 0.2); return { x: k, y: 4, w: w - 2 * k, h: h - 8 }; },
  ellipse: (w, h) => ({ x: w * 0.13, y: h * 0.13, w: w * 0.74, h: h * 0.74 }),
  cyl: (w, h) => { const ry = Math.min(12, h * 0.18); return { x: 6, y: ry * 2, w: w - 12, h: h - ry * 3 }; },
  folder: (w, h) => ({ x: 8, y: 16, w: w - 16, h: h - 20 }),
  cube: (w, h) => { const d = Math.min(14, w / 5, h / 5); return { x: 6, y: d + 4, w: w - d - 12, h: h - d - 8 }; },
  stadium: (w, h) => ({ x: Math.min(h / 2, w / 2) * 0.6, y: 2, w: w - Math.min(h / 2, w / 2) * 1.2, h: h - 4 }),
  tri: (w, h) => ({ x: w * 0.25, y: h * 0.45, w: w * 0.5, h: h * 0.5 }),
  cloud: (w, h) => ({ x: w * 0.18, y: h * 0.25, w: w * 0.64, h: h * 0.5 }),
};
KD.textBox = n => { n = KD.geo(n); const S = KD.SH[n.type] || {}; if (S.textBox) return S.textBox(n); const f = TEXTBOX[S.geo]; return f ? f(n.w, n.h) : { x: 6, y: 4, w: n.w - 12, h: n.h - 8 }; };

/** tekst w prostokącie (z łamaniem) */
function textBlock(text, box, st, opts = {}) {
  const fs = st.fs || 13; const lh = fs * 1.25;
  const lines = wrap(text, Math.max(10, box.w), fs, st.bold, st.italic);
  const total = lines.length * lh;
  let y0 = st.valign === 't' ? box.y + fs : st.valign === 'b' ? box.y + box.h - total + fs : box.y + (box.h - total) / 2 + fs * 0.92;
  const anchor = st.align === 'l' ? 'start' : st.align === 'r' ? 'end' : 'middle';
  const x = st.align === 'l' ? box.x : st.align === 'r' ? box.x + box.w : box.x + box.w / 2;
  const deco = opts.underline ? ' text-decoration="underline"' : '';
  return `<text x="${x}" y="${y0}" font-size="${fs}" fill="${st.color}" text-anchor="${anchor}"${st.bold ? ' font-weight="700"' : ''}${st.italic ? ' font-style="italic"' : ''}${deco} font-family="${esc(opts.mono ? MONO : FONT)}">${lines.map((l, i) => `<tspan x="${x}" dy="${i ? lh : 0}">${esc(l) || ' '}</tspan>`).join('')}</text>`;
}
KD.textBlock = textBlock;

/** rysunek węzła (bez transformacji – w <g transform=translate>) */
function drawNodeInner(n, o = {}) {
  n = KD.geo(n);
  const S = KD.SH[n.type]; const st = KD.stOf(n);
  if (S.draw) return S.draw(n, st, o);
  const d = GEO[S.geo] ? GEO[S.geo](n.w, n.h, st.r) : GEO.rect(n.w, n.h);
  let s = `<path d="${d}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.sw}"${st.dash ? ` stroke-dasharray="${st.dash}"` : ''}${st.shadow && !o.flat ? ' filter="url(#kdSh)"' : ''}/>`;
  if (!o.flat && st.fill !== 'none' && st.fill !== 'transparent' && S.gloss !== false) s += `<path d="${d}" fill="url(#kdGl)" stroke="none" pointer-events="none"/>`;
  if (GEO_EXTRA[S.geo]) s += `<path d="${GEO_EXTRA[S.geo](n.w, n.h)}" fill="none" stroke="${st.stroke}" stroke-width="${st.sw}"/>`;
  if (S.extra) s += S.extra(n, st);
  if (n.text && !S.noText) s += textBlock(n.text, KD.textBox(n), st);
  return s;
}
KD.drawNodeInner = drawNodeInner;
KD.drawNode = (n, o = {}) => { n = KD.geo(n); const st = KD.stOf(n); return `<g class="kd-n${(KD.SH[n.type] || {}).container ? ' kd-cont' : ''}" data-id="${esc(n.id)}" transform="translate(${n.x},${n.y})"${st.op < 1 ? ` opacity="${st.op}"` : ''}>${drawNodeInner(n, o)}</g>`; };

/* ---------- punkty zaczepienia ---------- */
function boundary(n, tx, ty) {
  const S = KD.SH[n.type] || {}; const geo = S.anchorGeo || S.geo;
  const cx = n.x + n.w / 2, cy = n.y + n.h / 2, hw = n.w / 2, hh = n.h / 2;
  let dx = tx - cx, dy = ty - cy; if (!dx && !dy) dx = 1;
  if (geo === 'ellipse' || geo === 'circle') { const k = 1 / Math.sqrt((dx * dx) / (hw * hw) + (dy * dy) / (hh * hh)); return { x: cx + dx * k, y: cy + dy * k }; }
  if (geo === 'diamond') { const k = 1 / (Math.abs(dx) / hw + Math.abs(dy) / hh); return { x: cx + dx * k, y: cy + dy * k }; }
  const sx = hw / Math.abs(dx || 1e-9), sy = hh / Math.abs(dy || 1e-9); const k = Math.min(sx, sy);
  return { x: cx + dx * k, y: cy + dy * k };
}
KD.boundary = boundary;
const SIDES = { t: [0, -1], b: [0, 1], l: [-1, 0], r: [1, 0] };
/** punkt na boku (frac 0..1 wzdłuż boku) z uwzględnieniem kształtu */
function sidePoint(n, side, frac = 0.5) {
  const S = KD.SH[n.type] || {}; const geo = S.anchorGeo || S.geo;
  if (S.port) { const p = S.port(n, side, frac); if (p) return p; }
  const round = geo === 'diamond' || geo === 'ellipse' || geo === 'circle';
  if (side === 't' || side === 'b') {
    const x = n.x + n.w * frac, y = side === 't' ? n.y : n.y + n.h;
    return round ? boundary(n, x, y) : { x, y };
  }
  const y = n.y + n.h * frac; let x = side === 'l' ? n.x : n.x + n.w;
  if (round) return boundary(n, x, y);
  if (geo === 'para') { const k = Math.min(n.h * 0.35, n.w * 0.2); x = side === 'l' ? n.x + k * (1 - frac) : n.x + n.w - k * frac; }
  if (geo === 'hex') { const k = Math.min(n.h * 0.4, n.w * 0.2); x += (side === 'l' ? 1 : -1) * k * Math.abs(frac - 0.5) * 2; }
  return { x, y };
}
KD.sidePoint = sidePoint;
function sideOfPort(p) { const [fx, fy] = p; const d = { l: fx, r: 1 - fx, t: fy, b: 1 - fy }; return Object.keys(d).sort((a, b) => d[a] - d[b])[0]; }
KD.sideOfPort = sideOfPort;
function portPoint(n, p) { const side = sideOfPort(p); const frac = side === 't' || side === 'b' ? p[0] : p[1]; return { ...sidePoint(n, side, frac), side }; }

/* ---------- prowadzenie połączeń ---------- */
function segHitsRect(a, b, r, pad = 2) {
  const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y);
  if (Math.abs(a.y - b.y) < 0.5) return a.y > r.y + pad && a.y < r.y + r.h - pad && x2 > r.x + pad && x1 < r.x + r.w - pad;
  if (Math.abs(a.x - b.x) < 0.5) return a.x > r.x + pad && a.x < r.x + r.w - pad && y2 > r.y + pad && y1 < r.y + r.h - pad;
  return false;
}
function simplify(pts) {
  const o = [];
  for (const p of pts) { const q = { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }; if (o.length && Math.abs(o[o.length - 1].x - q.x) < 0.5 && Math.abs(o[o.length - 1].y - q.y) < 0.5) continue; o.push(q); }
  for (let i = o.length - 2; i > 0; i--) { const a = o[i - 1], b = o[i], c = o[i + 1]; const vx = Math.abs(a.x - b.x) < 0.5 && Math.abs(b.x - c.x) < 0.5 && Math.sign(b.y - a.y) === Math.sign(c.y - b.y), hy = Math.abs(a.y - b.y) < 0.5 && Math.abs(b.y - c.y) < 0.5 && Math.sign(b.x - a.x) === Math.sign(c.x - b.x); if (vx || hy) o.splice(i, 1); }
  return o;
}
const STUB = 18;
function orthCandidates(pa, sa, pb, sb, A, B) {
  const na = SIDES[sa], nb = SIDES[sb];
  const a1 = { x: pa.x + na[0] * STUB, y: pa.y + na[1] * STUB }, b1 = { x: pb.x + nb[0] * STUB, y: pb.y + nb[1] * STUB };
  const mx = (a1.x + b1.x) / 2, my = (a1.y + b1.y) / 2;
  const R = Math.max(A.x + A.w, B.x + B.w) + 26, Lx = Math.min(A.x, B.x) - 26, Bm = Math.max(A.y + A.h, B.y + B.h) + 26, Tp = Math.min(A.y, B.y) - 26;
  const mids = [
    [{ x: b1.x, y: a1.y }], [{ x: a1.x, y: b1.y }],
    [{ x: mx, y: a1.y }, { x: mx, y: b1.y }], [{ x: a1.x, y: my }, { x: b1.x, y: my }],
    [{ x: R, y: a1.y }, { x: R, y: b1.y }], [{ x: Lx, y: a1.y }, { x: Lx, y: b1.y }],
    [{ x: a1.x, y: Bm }, { x: b1.x, y: Bm }], [{ x: a1.x, y: Tp }, { x: b1.x, y: Tp }],
  ];
  const out = [];
  // elementy na wprost siebie: prosta linia albo jedno „przejście” w połowie odległości (także przy małym odstępie)
  if (OPP[sa] === sb) { const v = sa === 't' || sa === 'b'; const dir = v ? Math.sign(pb.y - pa.y) : Math.sign(pb.x - pa.x); if (dir === (v ? na[1] : na[0])) { if (v ? Math.abs(pa.x - pb.x) < 0.5 : Math.abs(pa.y - pb.y) < 0.5) out.push([pa, pb]); else { const m = v ? (pa.y + pb.y) / 2 : (pa.x + pb.x) / 2; out.push(simplify(v ? [pa, { x: pa.x, y: m }, { x: pb.x, y: m }, pb] : [pa, { x: m, y: pa.y }, { x: m, y: pb.y }, pb])); } } }
  return out.concat(mids.map(m => {
    // każdy odcinek środkowy musi być pionowy lub poziomy – dokładamy punkty łączące
    const pts = [pa, a1]; let cur = a1;
    for (const q of m.concat([b1])) { if (Math.abs(cur.x - q.x) > 0.5 && Math.abs(cur.y - q.y) > 0.5) pts.push({ x: q.x, y: cur.y }); pts.push(q); cur = q; }
    pts.push(pb); return simplify(pts);
  }));
}
function scoreRoute(pts, A, B, obstacles) {
  let s = 0, bends = pts.length - 2;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]; s += Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (Math.abs(a.x - b.x) > 0.5 && Math.abs(a.y - b.y) > 0.5) s += 5000;
    if (i > 1 && i < pts.length - 1) { if (segHitsRect(a, b, A, 1) || segHitsRect(a, b, B, 1)) s += 3000; }
    else { const other = i === 1 ? B : A; if (segHitsRect(a, b, other, 1)) s += 3000; }
    for (const r of obstacles) if (segHitsRect(a, b, r, 0)) s += 600;
    // zawracanie
    if (i >= 2) { const p = pts[i - 2]; const d1x = Math.sign(a.x - p.x), d1y = Math.sign(a.y - p.y), d2x = Math.sign(b.x - a.x), d2y = Math.sign(b.y - a.y); if (d1x && d2x && d1x === -d2x) s += 800; if (d1y && d2y && d1y === -d2y) s += 800; }
  }
  return s + bends * 22;
}
function facing(A, B) {
  const ca = KD.center(A), cb = KD.center(B); const dx = cb.x - ca.x, dy = cb.y - ca.y;
  const h = dx >= 0 ? 'r' : 'l', v = dy >= 0 ? 'b' : 't';
  return Math.abs(dx) > Math.abs(dy) ? [h, v, dx >= 0 ? 'l' : 'r', dy >= 0 ? 't' : 'b'] : [v, h, dy >= 0 ? 't' : 'b', dx >= 0 ? 'l' : 'r'];
}
const OPP = { t: 'b', b: 't', l: 'r', r: 'l' };
/** kształty o prostych bokach – na nich można rozsuwać końce połączeń */
const boxy = n => { const S = KD.SH[n.type] || {}; const g = S.anchorGeo || S.geo || 'rect'; return !S.port && ['rect', 'round', 'folder', 'note', 'doc', 'frame', 'cyl', 'stadium', 'cube'].includes(g); };
/** trasa połączenia: tablica punktów */
function route(e, pg, cache) {
  const A = KD.geo(KD.node(e.s.n, pg)), B = e.s.n === e.t.n ? A : KD.geo(KD.node(e.t.n, pg)); if (!A || !B) return null;
  const ET = KD.ET[e.type] || {}; const st = KD.estOf(e);
  const mode = st.route || ET.route || (KD.MOD[pg.module] || {}).route || 'orth';
  const off = (cache && cache.off[e.id]) || 0;
  if (ET.custom) { const r = ET.custom(e, A, B, pg, off); if (r) return r; }
  if (A === B) { // pętla
    const p1 = { x: A.x + A.w, y: A.y + A.h * 0.3 }, p2 = { x: A.x + A.w * 0.7, y: A.y }; const k = 28 + Math.abs(off);
    return { pts: [p1, { x: p1.x + k, y: p1.y }, { x: p1.x + k, y: p2.y - k }, { x: p2.x, y: p2.y - k }, p2], mode: 'orth' };
  }
  const SA = KD.SH[A.type] || {}, SB = KD.SH[B.type] || {};
  if (SA.route) { const r = SA.route(e, A, B, pg, off, 's'); if (r) return r; }
  if (SB.route) { const r = SB.route(e, A, B, pg, off, 't'); if (r) return r; }
  if (mode === 'straight' || mode === 'curve') {
    const ca = KD.center(A), cb = KD.center(B);
    let pa = e.s.p ? portPoint(A, e.s.p) : null, pb = e.t.p ? portPoint(B, e.t.p) : null;
    if (off && !pa && !pb) { const L = dist(ca, cb) || 1; const nx = -(cb.y - ca.y) / L * off, ny = (cb.x - ca.x) / L * off; pa = boundary(A, cb.x + nx, cb.y + ny); pb = boundary(B, ca.x + nx, ca.y + ny); const da = boundary(A, ca.x + nx + (cb.x - ca.x), ca.y + ny + (cb.y - ca.y)); pa = { x: (pa.x + da.x) / 2, y: (pa.y + da.y) / 2 }; }
    pa = pa || boundary(A, (pb || cb).x, (pb || cb).y); pb = pb || boundary(B, pa.x, pa.y);
    if (mode === 'curve') {
      const sa = pa.side || closestSide(A, pa), sb = pb.side || closestSide(B, pb); const L = Math.max(40, dist(pa, pb) * 0.4);
      const c1 = { x: pa.x + SIDES[sa][0] * L, y: pa.y + SIDES[sa][1] * L }, c2 = { x: pb.x + SIDES[sb][0] * L, y: pb.y + SIDES[sb][1] * L };
      return { pts: [pa, pb], c: [c1, c2], mode: 'curve' };
    }
    return { pts: [pa, pb], mode: 'straight' };
  }
  // ortogonalne
  let sides = [];
  const slot = cache && cache.slot && cache.slot[e.id];
  const fa = e.s.p ? [sideOfPort(e.s.p)] : slot ? [slot.sa] : facing(A, B).slice(0, 3), fb = e.t.p ? [sideOfPort(e.t.p)] : slot ? [slot.sb] : facing(B, A).slice(0, 3);
  for (const sa of fa) for (const sb of fb) sides.push([sa, sb]);
  const obstacles = pg.nodes.filter(n => n !== A && n !== B && !(KD.SH[n.type] || {}).container && n.w * n.h < 400000).slice(0, 80);
  let best = null, bestS = Infinity;
  for (const [sa, sb] of sides) {
    const fra = e.s.p ? (sa === 't' || sa === 'b' ? e.s.p[0] : e.s.p[1]) : slot ? slot.fa : 0.5 + (off / ((sa === 't' || sa === 'b') ? A.w : A.h));
    const frb = e.t.p ? (sb === 't' || sb === 'b' ? e.t.p[0] : e.t.p[1]) : slot ? slot.fb : 0.5 + (off / ((sb === 't' || sb === 'b') ? B.w : B.h));
    let pa = sidePoint(A, sa, clamp(fra, 0.1, 0.9)), pb = sidePoint(B, sb, clamp(frb, 0.1, 0.9));
    // prawie na wprost – wyrównaj końce, żeby linia była prosta (bez drobnego schodka)
    if (!e.mid && OPP[sa] === sb) {
      const vert = sa === 't' || sa === 'b'; const k = vert ? 'x' : 'y'; const d = pb[k] - pa[k];
      if (Math.abs(d) > 0.5 && Math.abs(d) < 16) {
        const inA = v => (vert ? v > A.x + 6 && v < A.x + A.w - 6 : v > A.y + 6 && v < A.y + A.h - 6), inB = v => (vert ? v > B.x + 6 && v < B.x + B.w - 6 : v > B.y + 6 && v < B.y + B.h - 6);
        if (!e.s.p && inA(pb[k]) && boxy(A)) pa = { ...pa, [k]: pb[k] }; else if (!e.t.p && inB(pa[k]) && boxy(B)) pb = { ...pb, [k]: pa[k] };
      }
    }
    const cands = e.mid ? [midCandidate(pa, sa, pb, sb, e.mid)] : orthCandidates(pa, sa, pb, sb, A, B);
    for (const c of cands) {
      let s = scoreRoute(c, A, B, obstacles);
      if (!e.s.p && fa.indexOf(sa) > 0) s += 40 * fa.indexOf(sa); if (!e.t.p && fb.indexOf(sb) > 0) s += 40 * fb.indexOf(sb);
      if (s < bestS) { bestS = s; best = c; best.sa = sa; best.sb = sb; }
    }
  }
  return { pts: e.mid ? best : dejog(best), mode: 'orth', sa: best.sa, sb: best.sb };
}
/** trasa z ręcznie przesuniętym odcinkiem: mid = { ax: 'x' | 'y', v } – pionowy odcinek na x = v albo poziomy na y = v */
function midCandidate(pa, sa, pb, sb, mid) {
  const na = SIDES[sa], nb = SIDES[sb];
  const a1 = { x: pa.x + na[0] * STUB, y: pa.y + na[1] * STUB }, b1 = { x: pb.x + nb[0] * STUB, y: pb.y + nb[1] * STUB };
  const m = mid.ax === 'y' ? [{ x: a1.x, y: mid.v }, { x: b1.x, y: mid.v }] : [{ x: mid.v, y: a1.y }, { x: mid.v, y: b1.y }];
  const pts = [pa, a1]; let cur = a1;
  for (const q of m.concat([b1])) { if (Math.abs(cur.x - q.x) > 0.5 && Math.abs(cur.y - q.y) > 0.5) pts.push({ x: q.x, y: cur.y }); pts.push(q); cur = q; }
  pts.push(pb); const o = simplify(pts); o.sa = sa; o.sb = sb; return o;
}
/** usuwa drobne „schodki” (< 4 px) przesuwając dalszą część trasy */
function dejog(p) {
  if (!p) return p; p = p.map(q => ({ ...q }));
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1]; const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) < 4 && (Math.abs(dx) < 0.5 || Math.abs(dy) < 0.5)) { for (let k = i + 1; k < p.length; k++) { p[k].x -= dx; p[k].y -= dy; } }
  }
  return simplify(p);
}
function closestSide(n, p) { const d = { l: Math.abs(p.x - n.x), r: Math.abs(p.x - n.x - n.w), t: Math.abs(p.y - n.y), b: Math.abs(p.y - n.y - n.h) }; return Object.keys(d).sort((a, b) => d[a] - d[b])[0]; }
KD.route = route;
/** przesunięcia równoległych połączeń między tą samą parą */
let _ecSig = '', _ecVal = null, _ecPg = null;
function edgeCache(pg) {
  const sig = pg.nodes.map(n => n.id + ',' + n.x + ',' + n.y + ',' + n.w + ',' + n.h + ',' + n.type).join(';') + '|' + pg.edges.map(e => e.id + e.s.n + e.t.n + JSON.stringify(e.s.p || '') + JSON.stringify(e.t.p || '') + JSON.stringify(e.mid || '') + e.type + JSON.stringify(e.st || '')).join(';') + '|' + pg.module;
  if (pg === _ecPg && sig === _ecSig) return _ecVal;
  const groups = {}; const off = {};
  for (const e of pg.edges) { const k = [e.s.n, e.t.n].sort().join('|'); (groups[k] = groups[k] || []).push(e); }
  for (const g of Object.values(groups)) { if (g.length < 2) continue; g.forEach((e, i) => { off[e.id] = (i - (g.length - 1) / 2) * 18 * (e.s.n < e.t.n ? 1 : -1); }); }
  // rozkład końców: połączenia na tym samym boku elementu nie mogą trafiać w ten sam punkt
  const slot = {}; const ends = {};
  for (const e of pg.edges) {
    if (e.s.n === e.t.n) continue; const r = route(e, pg, { off }); if (!r || r.mode !== 'orth' || !r.sa) continue;
    const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg);
    if (!e.s.p && boxy(A)) (ends[e.s.n + ':' + r.sa] = ends[e.s.n + ':' + r.sa] || []).push({ e, end: 's', side: r.sa, other: KD.center(B), n: A });
    if (!e.t.p && boxy(B)) (ends[e.t.n + ':' + r.sb] = ends[e.t.n + ':' + r.sb] || []).push({ e, end: 't', side: r.sb, other: KD.center(A), n: B });
    slot[e.id] = { sa: r.sa, sb: r.sb, fa: 0.5, fb: 0.5 };
  }
  for (const L of Object.values(ends)) {
    if (L.length < 2) continue; const v = L[0].side === 't' || L[0].side === 'b'; const n = L[0].n; const k = L.length;
    const lo = (v ? n.x : n.y) + 12, hi = (v ? n.x + n.w : n.y + n.h) - 12, size = v ? n.w : n.h;
    // pozycja „na wprost” drugiego końca, potem rozsunięcie na co najmniej 18 px
    const want = it => Math.max(lo, Math.min(hi, v ? it.other.x : it.other.y));
    L.sort((a, b) => want(a) - want(b) || (v ? a.other.x - b.other.x : a.other.y - b.other.y) || (a.e.id < b.e.id ? -1 : 1));
    const gap = Math.min(18, (hi - lo) / (k - 1)); const xs = L.map(want);
    for (let i = 1; i < k; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap);
    xs[k - 1] = Math.min(xs[k - 1], hi); for (let i = k - 2; i >= 0; i--) xs[i] = Math.min(xs[i], xs[i + 1] - gap);
    L.forEach((it, i) => { const c = Math.max(lo, xs[i]); slot[it.e.id][it.end === 's' ? 'fa' : 'fb'] = (c - (v ? n.x : n.y)) / size; });
  }
  _ecPg = pg; _ecSig = sig; _ecVal = { off, slot };
  return _ecVal;
}
KD.edgeCache = edgeCache;

/* ---------- zakończenia linii ---------- */
/** p – punkt końcowy (na węźle), u – wektor jednostkowy od węzła na zewnątrz */
function deco(kind, p, u, stroke, bg, sw = 1.6) {
  if (!kind || kind === 'none') return '';
  const n = { x: -u.y, y: u.x };
  const P = (a, b) => `${fmt(p.x + u.x * a + n.x * b)},${fmt(p.y + u.y * a + n.y * b)}`;
  const L = (a1, b1, a2, b2) => `<line x1="${fmt(p.x + u.x * a1 + n.x * b1)}" y1="${fmt(p.y + u.y * a1 + n.y * b1)}" x2="${fmt(p.x + u.x * a2 + n.x * b2)}" y2="${fmt(p.y + u.y * a2 + n.y * b2)}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const C = (a, r, fill) => `<circle cx="${fmt(p.x + u.x * a)}" cy="${fmt(p.y + u.y * a)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
  const crow = () => L(14, 0, 0, 8) + L(14, 0, 0, -8) + L(14, 0, 0, 0);
  switch (kind) {
    case 'arrow': return `<path d="M${P(0, 0)}L${P(12, 5.5)}L${P(9, 0)}L${P(12, -5.5)}Z" fill="${stroke}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>`;
    case 'arrowS': return `<path d="M${P(0, 0)}L${P(11, 5)}L${P(11, -5)}Z" fill="${stroke}" stroke="${stroke}" stroke-width="1"/>`;
    case 'open': return `<path d="M${P(12, 6)}L${P(0, 0)}L${P(12, -6)}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    case 'tri': return `<path d="M${P(0, 0)}L${P(15, 8)}L${P(15, -8)}Z" fill="${bg}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    case 'dia': return `<path d="M${P(0, 0)}L${P(10, 6)}L${P(20, 0)}L${P(10, -6)}Z" fill="${bg}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'diaF': return `<path d="M${P(0, 0)}L${P(10, 6)}L${P(20, 0)}L${P(10, -6)}Z" fill="${stroke}" stroke="${stroke}" stroke-width="${sw}"/>`;
    case 'circ': return C(5, 4.5, bg);
    case 'dot': return C(4, 3.5, stroke);
    case 'cross': return L(6, 6, 14, -6) + L(6, -6, 14, 6);
    case 'one': return L(8, 7, 8, -7) + L(14, 7, 14, -7);
    case 'zeroOne': return L(8, 7, 8, -7) + C(20, 5, bg);
    case 'oneMany': return crow() + L(20, 7, 20, -7);
    case 'zeroMany': return crow() + C(22, 5, bg);
    case 'many': return crow();
    default: return '';
  }
}
const fmt = v => Math.round(v * 10) / 10;
KD.deco = deco;
/** liczebność → symbol kurzej stopki */
KD.crowKind = c => { c = String(c || '').toUpperCase().replace(/\s/g, ''); if (c === '1' || c === '1..1') return 'one'; if (c === '0..1') return 'zeroOne'; if (/^0\.\.(N|M|\*)$/.test(c) || c === '*') return 'zeroMany'; if (/^(1\.\.)?(N|M|\*)$/.test(c) || c === '1..N') return 'oneMany'; return 'one'; };

/* ---------- rysowanie połączenia ---------- */
function pathD(r) {
  const p = r.pts; if (r.mode === 'curve') return `M${fmt(p[0].x)} ${fmt(p[0].y)}C${fmt(r.c[0].x)} ${fmt(r.c[0].y)} ${fmt(r.c[1].x)} ${fmt(r.c[1].y)} ${fmt(p[1].x)} ${fmt(p[1].y)}`;
  if (r.mode === 'orth' && p.length > 2) { // zaokrąglone narożniki
    let d = `M${fmt(p[0].x)} ${fmt(p[0].y)}`;
    for (let i = 1; i < p.length - 1; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1]; const r1 = Math.min(6, dist(a, b) / 2, dist(b, c) / 2);
      const u1 = { x: Math.sign(b.x - a.x), y: Math.sign(b.y - a.y) }, u2 = { x: Math.sign(c.x - b.x), y: Math.sign(c.y - b.y) };
      d += `L${fmt(b.x - u1.x * r1)} ${fmt(b.y - u1.y * r1)}Q${fmt(b.x)} ${fmt(b.y)} ${fmt(b.x + u2.x * r1)} ${fmt(b.y + u2.y * r1)}`;
    }
    return d + `L${fmt(p[p.length - 1].x)} ${fmt(p[p.length - 1].y)}`;
  }
  return 'M' + p.map(q => `${fmt(q.x)} ${fmt(q.y)}`).join('L');
}
KD.pathD = pathD;
function endDir(r, which) {
  const p = r.pts;
  if (r.mode === 'curve') { const a = which === 's' ? p[0] : p[1], c = which === 's' ? r.c[0] : r.c[1]; const L = dist(a, c) || 1; return { x: (c.x - a.x) / L, y: (c.y - a.y) / L }; }
  const a = which === 's' ? p[0] : p[p.length - 1], b = which === 's' ? p[1] : p[p.length - 2]; const L = dist(a, b) || 1; return { x: (b.x - a.x) / L, y: (b.y - a.y) / L };
}
KD.endDir = endDir;
function labelBox(text, x, y, st, bg, cls = 'kd-lbl') {
  if (!text) return '';
  const fs = st.fs || 12; const lines = String(text).split('\n'); const w = Math.max(...lines.map(l => measure(l, fs))) + 8, h = lines.length * fs * 1.2 + 4;
  return `<g class="${cls}"><rect x="${fmt(x - w / 2)}" y="${fmt(y - h / 2)}" width="${fmt(w)}" height="${fmt(h)}" rx="4" fill="${bg}" opacity="0.92"/><text x="${fmt(x)}" y="${fmt(y - h / 2 + fs + 1)}" font-size="${fs}" fill="${st.color}" text-anchor="middle" font-family="${esc(FONT)}">${lines.map((l, i) => `<tspan x="${fmt(x)}" dy="${i ? fs * 1.2 : 0}">${esc(l)}</tspan>`).join('')}</text></g>`;
}
KD.labelBox = labelBox;
function drawEdge(e, pg, o = {}) {
  const r = route(e, pg, o.cache); if (!r || !r.pts) return '';
  const ET = KD.ET[e.type] || {}; const st = KD.estOf(e); const bg = color(o.bg, '#ffffff');
  const d = pathD(r); const us = endDir(r, 's'), ut = endDir(r, 't');
  const dash = st.dash || (ET.dash ? '7 5' : '');
  let ends = ET.ends ? ET.ends(e) : [e.d.se || ET.s, e.d.ee || ET.e];
  let s = `<g class="kd-e" data-id="${esc(e.id)}"><path d="${d}" class="kd-hit" fill="none" stroke="transparent" stroke-width="14"/>`;
  s += `<path d="${d}" fill="none" stroke="${st.stroke}" stroke-width="${st.sw}"${dash ? ` stroke-dasharray="${dash}"` : ''} stroke-linejoin="round"/>`;
  s += deco(ends[0], r.pts[0], us, st.stroke, bg, st.sw) + deco(ends[1], r.pts[r.pts.length - 1], ut, st.stroke, bg, st.sw);
  let mid = r.mode === 'curve' ? bez(r, 0.5) : polyAt(r.pts, 0.5);
  if (r.mode === 'orth' && r.pts.length > 3) { let bi = 1, bl = 0; for (let i = 1; i < r.pts.length; i++) { const L = dist(r.pts[i - 1], r.pts[i]); if (L > bl) { bl = L; bi = i; } } mid = { x: (r.pts[bi - 1].x + r.pts[bi].x) / 2, y: (r.pts[bi - 1].y + r.pts[bi].y) / 2 }; }
  if (e.text) s += labelBox(e.text, mid.x, mid.y, st, bg);
  const endLbl = (txt, p, u, cls) => { if (!txt) return ''; const nx = -u.y, ny = u.x; const side = (Math.abs(u.x) > Math.abs(u.y)) ? -1 : 1; return labelBox(txt, p.x + u.x * 22 + nx * 12 * side, p.y + u.y * 22 + ny * 12 * side, st, bg, cls); };
  const cardCls = ET.cardLabels ? `kd-card${pg.opts.card === 'always' || o.showCard ? ' on' : ''}` : 'kd-lbl';
  const sl = ET.endLabels ? ET.endLabels(e)[0] : e.sl, tl = ET.endLabels ? ET.endLabels(e)[1] : e.tl;
  s += endLbl(sl, r.pts[0], us, cardCls) + endLbl(tl, r.pts[r.pts.length - 1], ut, cardCls);
  if (ET.extra) s += ET.extra(e, r, st, bg);
  return s + '</g>';
}
function bez(r, k) { const [p0, p3] = r.pts, [p1, p2] = r.c; const m = 1 - k; return { x: m * m * m * p0.x + 3 * m * m * k * p1.x + 3 * m * k * k * p2.x + k * k * k * p3.x, y: m * m * m * p0.y + 3 * m * m * k * p1.y + 3 * m * k * k * p2.y + k * k * k * p3.y }; }
KD.drawEdge = drawEdge;

/* ---------- cała strona ---------- */
KD.defs = (dark) => `<defs><filter id="kdSh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="${dark ? '#000' : '#0f172a'}" flood-opacity="${dark ? 0.5 : 0.16}"/></filter><linearGradient id="kdGl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.55"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`;
/** wnętrze świata: kontenery, połączenia, węzły */
KD.drawWorld = (pg, o = {}) => {
  o = Object.assign({ page: pg }, o);
  const cache = edgeCache(pg); const order = KD.drawOrder(pg);
  const conts = order.filter(n => (KD.SH[n.type] || {}).container), rest = order.filter(n => !(KD.SH[n.type] || {}).container);
  return conts.map(n => KD.drawNode(n, o)).join('') + `<g class="kd-edges">${pg.edges.map(e => drawEdge(e, pg, { ...o, cache })).join('')}</g>` + rest.map(n => KD.drawNode(n, o)).join('');
};
/** granice treści strony (z marginesem na etykiety) */
KD.pageBounds = pg => {
  const b = KD.bboxOf(pg.nodes.map(n => { n = KD.geo(n); const S = KD.SH[n.type] || {}; return S.outer ? S.outer(n, pg) : n; })); if (!pg.nodes.length) return { x: 0, y: 0, w: 400, h: 300 };
  let x1 = b.x, y1 = b.y, x2 = b.x + b.w, y2 = b.y + b.h; const cache = edgeCache(pg);
  for (const e of pg.edges) { const r = route(e, pg, cache); if (!r) continue; for (const p of r.pts.concat(r.c || [])) { x1 = Math.min(x1, p.x - 30); y1 = Math.min(y1, p.y - 20); x2 = Math.max(x2, p.x + 30); y2 = Math.max(y2, p.y + 20); } }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
};
/** samodzielny plik SVG strony */
/* ---------- druk oszczędzający tusz: czarne linie i teksty, białe wypełnienia, nagłówki w ramkach ---------- */
function colLum(c) {
  c = String(c || '').trim().toLowerCase(); if (c === 'white') return 1; if (c === 'black') return 0;
  let r, g, b, m;
  if ((m = /^#([0-9a-f]{3})$/.exec(c))) [r, g, b] = [...m[1]].map(h => parseInt(h + h, 16));
  else if ((m = /^#([0-9a-f]{6})/.exec(c))) [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16));
  else if ((m = /^rgba?\(([^)]+)\)/.exec(c))) [r, g, b] = m[1].split(',').map(parseFloat);
  else return null;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}
const NOPAINT = v => v == null || v === '' || v === 'none' || v === 'transparent';
KD.inkSave = svg => {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml'); const root = doc.documentElement;
  if (root.querySelector('parsererror')) return svg;
  root.querySelectorAll('.kd-tog').forEach(e => e.remove());
  const all = [...root.querySelectorAll('*')].filter(e => !e.closest('defs'));
  for (const el of all) {
    const tag = el.localName;
    const sty = el.getAttribute('style');
    if (sty) { const rest = []; sty.split(';').forEach(p => { const i = p.indexOf(':'); if (i < 0) return; const k = p.slice(0, i).trim(), v = p.slice(i + 1).trim(); if (['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'filter'].includes(k)) el.setAttribute(k, v); else rest.push(p); }); el.setAttribute('style', rest.join(';')); }
    el.removeAttribute('filter'); el.removeAttribute('fill-opacity'); el.removeAttribute('stroke-opacity');
    const f = el.getAttribute('fill'), st = el.getAttribute('stroke');
    if (f && /url\(#kdGl\)/.test(f)) { el.remove(); continue; }
    if (tag === 'image') { el.setAttribute('style', (el.getAttribute('style') || '') + ';filter:grayscale(1)'); continue; }
    if (tag === 'text' || tag === 'tspan') {
      if (!NOPAINT(f)) { const l = colLum(f); el.setAttribute('fill', l != null && l > 0.35 && l < 0.85 ? '#444444' : '#000000'); }
      if (!NOPAINT(st)) el.setAttribute('stroke', '#000000');
      continue;
    }
    if (tag === 'g') { if (!NOPAINT(f)) el.setAttribute('fill', '#000000'); if (!NOPAINT(st)) el.setAttribute('stroke', '#000000'); continue; }
    const hasStroke = !NOPAINT(st);
    if (hasStroke) { const l = colLum(st); el.setAttribute('stroke', l != null && l > 0.8 && l < 0.98 ? '#bbbbbb' : '#000000'); }
    if (NOPAINT(f)) continue;
    if (/^url\(/.test(f)) { el.setAttribute('fill', '#ffffff'); continue; }
    if (hasStroke && f.toLowerCase() === st.toLowerCase()) { el.setAttribute('fill', '#000000'); continue; }
    const l = colLum(f);
    el.setAttribute('fill', '#ffffff');
    if (!hasStroke && l != null && l < 0.85) { el.setAttribute('stroke', '#000000'); el.setAttribute('stroke-width', '1'); }
  }
  return new XMLSerializer().serializeToString(root);
};
KD.pageSVG = (pg, o = {}) => {
  if (o.mono) { const { mono, ...rest } = o; return KD.inkSave(KD.pageSVG(pg, rest)); }
  const pad = o.pad == null ? 24 : o.pad; const b = KD.pageBounds(pg); const titleH = o.title ? 40 : 0;
  const W = Math.ceil(b.w + pad * 2), H = Math.ceil(b.h + pad * 2 + titleH); const bg = o.bg === undefined ? '#ffffff' : color(o.bg);
  const sc = o.scale || 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * sc}" height="${H * sc}" viewBox="0 0 ${W} ${H}" font-family="${esc(FONT)}">${KD.defs(false)}${bg ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : ''}${o.title ? `<text x="${pad}" y="${pad + 14}" font-size="18" font-weight="700" fill="#1e293b">${esc(o.title)}</text>` : ''}<g transform="translate(${fmt(pad - b.x)},${fmt(pad - b.y + titleH)})">${KD.drawWorld(pg, { bg: bg || '#ffffff', showCard: o.showCard, flat: o.flat })}</g></svg>`;
};
})();
