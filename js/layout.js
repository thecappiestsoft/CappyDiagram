/* CappyDiagram · automatyczne układanie (warstwowe, w stylu Sugiyamy) oraz wyrównywanie */
'use strict';
(function () {
/** układa węzły strony warstwami: dir 'TB' (z góry na dół) albo 'LR' (od lewej) */
KD.autoLayout = (pg, o = {}) => {
  const dir = o.dir || 'TB', gx = o.gapX || 60, gy = o.gapY || 60;
  const nodes = pg.nodes.filter(n => !(KD.SH[n.type] || {}).container && !o.skip?.(n));
  if (!nodes.length) return;
  const id2 = Object.fromEntries(nodes.map(n => [n.id, n]));
  const out = {}, inc = {}; nodes.forEach(n => { out[n.id] = []; inc[n.id] = []; });
  const E = pg.edges.filter(e => id2[e.s.n] && id2[e.t.n] && e.s.n !== e.t.n).map(e => [e.s.n, e.t.n]);
  // usunięcie cykli: krawędzie wsteczne odwracamy
  const st = {}; const acyc = [];
  const adj = {}; E.forEach(([a, b]) => (adj[a] = adj[a] || []).push(b));
  const roots = nodes.filter(n => !E.some(([, b]) => b === n.id));
  const order = (roots.length ? roots : [nodes[0]]).concat(nodes);
  const dfs = v => { st[v] = 1; for (const w of adj[v] || []) { if (st[w] === 1) acyc.push([w, v, true]); else { acyc.push([v, w]); if (!st[w]) dfs(w); } } st[v] = 2; };
  for (const n of order) if (!st[n.id]) dfs(n.id);
  const seen = new Set(); const AE = acyc.filter(([a, b]) => { const k = a + '>' + b; if (seen.has(k)) return false; seen.add(k); return true; });
  AE.forEach(([a, b]) => { out[a].push(b); inc[b].push(a); });
  // warstwy: najdłuższa ścieżka
  const rank = {}; const R = v => { if (rank[v] !== undefined) return rank[v]; rank[v] = -1; let r = 0; for (const u of inc[v]) r = Math.max(r, R(u) + 1); return (rank[v] = r); };
  nodes.forEach(n => R(n.id));
  // decyzje schematu: gałąź „NIE” w tej samej warstwie co dalsza część nie jest potrzebna – zostawiamy
  const layers = []; nodes.forEach(n => (layers[rank[n.id]] = layers[rank[n.id]] || []).push(n.id));
  for (let i = 0; i < layers.length; i++) layers[i] = layers[i] || [];
  // kolejność: barycentrum (kilka przejść w dół i w górę)
  const pos = {}; const setPos = () => layers.forEach(L => L.forEach((v, i) => { pos[v] = i; }));
  setPos();
  for (let it = 0; it < 6; it++) {
    const down = it % 2 === 0; const seq = down ? layers.map((_, i) => i) : layers.map((_, i) => layers.length - 1 - i);
    for (const li of seq) {
      const L = layers[li]; const bc = v => { const nb = down ? inc[v] : out[v]; if (!nb.length) return pos[v]; return nb.reduce((s, u) => s + pos[u], 0) / nb.length; };
      L.sort((a, b) => bc(a) - bc(b)); L.forEach((v, i) => { pos[v] = i; });
    }
  }
  // współrzędne
  const size = n => (dir === 'TB' ? { a: n.w, b: n.h } : { a: n.h, b: n.w });
  const along = {}; let cur = 0; const across = {};
  layers.forEach(L => { const maxB = Math.max(0, ...L.map(v => size(id2[v]).b)); L.forEach(v => { along[v] = cur + (maxB - size(id2[v]).b) / 2; }); cur += maxB + gy; });
  layers.forEach(L => { let x = 0; L.forEach(v => { across[v] = x; x += size(id2[v]).a + gx; }); const w = x - gx; L.forEach(v => { across[v] -= w / 2; }); });
  // dociąganie do środka rodziców (z zachowaniem kolejności i odstępów)
  for (let it = 0; it < 4; it++) {
    for (let li = 1; li < layers.length; li++) {
      const L = layers[li];
      const want = L.map(v => { const p = inc[v]; if (!p.length) return across[v]; const c = p.reduce((s, u) => s + across[u] + size(id2[u]).a / 2, 0) / p.length; return c - size(id2[v]).a / 2; });
      for (let i = 0; i < L.length; i++) { let x = want[i]; if (i > 0) x = Math.max(x, across[L[i - 1]] + size(id2[L[i - 1]]).a + gx); across[L[i]] = x; }
      for (let i = L.length - 2; i >= 0; i--) { const lim = across[L[i + 1]] - gx - size(id2[L[i]]).a; if (across[L[i]] > lim) across[L[i]] = lim; }
    }
  }
  const minA = Math.min(...nodes.map(n => across[n.id])); const x0 = o.x0 || 40, y0 = o.y0 || 40;
  for (const n of nodes) {
    const a = across[n.id] - minA, b = along[n.id];
    if (dir === 'TB') { n.x = Math.round(x0 + a); n.y = Math.round(y0 + b); } else { n.x = Math.round(x0 + b); n.y = Math.round(y0 + a); }
  }
  // kontenery obejmują swoją zawartość tylko gdy były puste – zostawiamy bez zmian
};

/* ---------- wyrównywanie i rozkładanie ---------- */
KD.align = (nodes, how) => {
  if (nodes.length < 2) return;
  const b = KD.bboxOf(nodes);
  for (const n of nodes) {
    if (how === 'l') n.x = b.x; if (how === 'r') n.x = b.x + b.w - n.w; if (how === 'c') n.x = b.x + b.w / 2 - n.w / 2;
    if (how === 't') n.y = b.y; if (how === 'b') n.y = b.y + b.h - n.h; if (how === 'm') n.y = b.y + b.h / 2 - n.h / 2;
  }
};
KD.distribute = (nodes, axis) => {
  if (nodes.length < 3) return;
  const k = axis === 'h' ? 'x' : 'y', s = axis === 'h' ? 'w' : 'h';
  const L = nodes.slice().sort((a, b) => a[k] - b[k]); const total = L.reduce((q, n) => q + n[s], 0);
  const span = L[L.length - 1][k] + L[L.length - 1][s] - L[0][k]; const gap = (span - total) / (L.length - 1);
  let p = L[0][k]; for (const n of L) { n[k] = Math.round(p); p += n[s] + gap; }
};
KD.sameSize = (nodes, which) => { if (nodes.length < 2) return; const r = nodes[0]; for (const n of nodes) { if (which !== 'h') n.w = r.w; if (which !== 'w') n.h = r.h; const S = KD.SH[n.type]; if (S.auto) S.auto(n); } };
})();
