/* CappyDiagram · moduł sieci komputerowych: urządzenia, interfejsy, adresacja IPv4, sprawdzanie i tabela adresacji */
'use strict';
(function () {
const { t, esc, own, one, md, measure, FONT, MONO } = KD;
const N = (pl, en) => () => t(pl, en);

/* ---------- IPv4 ---------- */
const ipToInt = s => { const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(s).trim()); if (!m) return null; const p = m.slice(1).map(Number); if (p.some(x => x > 255)) return null; return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]; };
const intToIp = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
function maskToPrefix(m) { m = String(m || '').trim().replace(/^\//, ''); if (/^\d{1,2}$/.test(m)) { const p = +m; return p >= 0 && p <= 32 ? p : null; } const v = ipToInt(m); if (v == null) return null; const inv = (~v) >>> 0; if ((inv & (inv + 1)) !== 0) return null; let p = 0; for (let i = 31; i >= 0; i--) if (v & (1 << i)) p++; return p; }
const prefixToMask = p => intToIp(p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0);
/** „192.168.1.10/24” albo osobno ip + maska */
function parseAddr(ip, mask) {
  let s = String(ip || '').trim(); if (!s) return null; let pfx = null;
  if (s.includes('/')) { const [a, b] = s.split('/'); s = a.trim(); pfx = maskToPrefix(b); } else if (mask) pfx = maskToPrefix(mask);
  const v = ipToInt(s); if (v == null) return { err: t('zły adres IP', 'invalid IP address') };
  if (pfx == null) return { ip: v, err: mask || String(ip).includes('/') ? t('zła maska', 'invalid mask') : t('brak maski', 'no mask') };
  const m = pfx === 0 ? 0 : (0xffffffff << (32 - pfx)) >>> 0; const net = (v & m) >>> 0, bc = (net | (~m >>> 0)) >>> 0;
  return { ip: v, pfx, mask: m, net, bc, first: pfx >= 31 ? net : net + 1, last: pfx >= 31 ? bc : bc - 1, hosts: pfx >= 31 ? (pfx === 32 ? 1 : 2) : Math.pow(2, 32 - pfx) - 2 };
}
KD.ipv4 = { ipToInt, intToIp, maskToPrefix, prefixToMask, parseAddr };

/* ---------- ikony urządzeń ---------- */
const ICON = {
  router: c => `<ellipse cx="32" cy="40" rx="26" ry="10" fill="${c.dark}"/><rect x="6" y="24" width="52" height="16" fill="${c.main}"/><ellipse cx="32" cy="24" rx="26" ry="10" fill="${c.light}" stroke="${c.main}" stroke-width="1.5"/><path d="M20 21l6 3-6 3M44 21l-6 3 6 3M30 17l2-4 2 4M34 31l-2 4-2-4" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  switch: c => `<path d="M4 28L14 18H60L50 28Z" fill="${c.light}" stroke="${c.main}" stroke-width="1.4"/><rect x="4" y="28" width="46" height="16" fill="${c.main}"/><path d="M50 28L60 18V34L50 44Z" fill="${c.dark}"/><path d="M14 33h14l-3-2.5M40 39H26l3 2.5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  hub: c => `<rect x="6" y="24" width="52" height="16" rx="3" fill="${c.main}"/><g fill="#fff">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${11 + i * 7.5}" y="30" width="4" height="4"/>`).join('')}</g>`,
  pc: c => `<rect x="10" y="8" width="44" height="32" rx="3" fill="${c.dark}"/><rect x="14" y="12" width="36" height="24" fill="${c.light}"/><path d="M27 40h10l2 8H25Z" fill="${c.main}"/><rect x="18" y="48" width="28" height="5" rx="2" fill="${c.dark}"/>`,
  laptop: c => `<rect x="14" y="12" width="36" height="26" rx="2" fill="${c.dark}"/><rect x="17" y="15" width="30" height="20" fill="${c.light}"/><path d="M8 42H56L52 48H12Z" fill="${c.main}"/>`,
  server: c => `<rect x="18" y="4" width="28" height="54" rx="3" fill="${c.main}"/>${[0, 1, 2].map(i => `<rect x="22" y="${10 + i * 14}" width="20" height="8" rx="1.5" fill="${c.dark}"/><circle cx="38" cy="${14 + i * 14}" r="1.6" fill="#4ade80"/>`).join('')}`,
  ap: c => `<rect x="10" y="38" width="44" height="12" rx="5" fill="${c.main}"/><circle cx="20" cy="44" r="1.8" fill="#4ade80"/><path d="M32 36V26" stroke="${c.dark}" stroke-width="3"/><path d="M22 20a14 14 0 0 1 20 0M17 14a21 21 0 0 1 30 0" stroke="${c.main}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  cloud: c => `<path d="M16 46C6 46 6 32 15 32C14 20 30 16 34 26C38 16 54 20 50 32C60 32 60 46 50 46Z" fill="${c.light}" stroke="${c.main}" stroke-width="2"/><text x="32" y="42" text-anchor="middle" font-size="10" font-weight="700" fill="${c.dark}" font-family="${esc(FONT)}">WAN</text>`,
  firewall: c => `<rect x="8" y="14" width="48" height="36" fill="#f97316"/>${[0, 1, 2, 3].map(r => `<path d="M8 ${23 + r * 9}H56" stroke="#fff" stroke-width="1.6"/>`).join('')}${[0, 1, 2, 3].map(r => [0, 1, 2].map(k => `<path d="M${(r % 2 ? 16 : 24) + k * 16} ${14 + r * 9}V${23 + r * 9}" stroke="#fff" stroke-width="1.6"/>`).join('')).join('')}<path d="M32 4c6 6 2 10 0 10s-6-4 0-10z" fill="#ef4444"/>`,
  printer: c => `<rect x="18" y="8" width="28" height="14" fill="#fff" stroke="${c.dark}" stroke-width="1.6"/><rect x="8" y="22" width="48" height="20" rx="4" fill="${c.main}"/><rect x="18" y="36" width="28" height="18" fill="#fff" stroke="${c.dark}" stroke-width="1.6"/><path d="M22 42h20M22 47h14" stroke="${c.dark}" stroke-width="1.4"/>`,
  phone: c => `<rect x="20" y="6" width="24" height="48" rx="5" fill="${c.dark}"/><rect x="23" y="12" width="18" height="34" fill="${c.light}"/><circle cx="32" cy="50" r="2" fill="#fff"/>`,
  modem: c => `<rect x="8" y="30" width="48" height="16" rx="4" fill="${c.main}"/>${[0, 1, 2, 3].map(i => `<circle cx="${18 + i * 6}" cy="38" r="1.8" fill="#4ade80"/>`).join('')}<path d="M20 30L16 12M44 30L48 12" stroke="${c.dark}" stroke-width="2.5" stroke-linecap="round"/>`,
};
const COL = { blue: { main: '#0284c7', dark: '#075985', light: '#bae6fd' }, teal: { main: '#0d9488', dark: '#115e59', light: '#99f6e4' }, slate: { main: '#475569', dark: '#1e293b', light: '#cbd5e1' }, violet: { main: '#7c3aed', dark: '#4c1d95', light: '#ddd6fe' }, green: { main: '#16a34a', dark: '#14532d', light: '#bbf7d0' } };
const DEV = {
  'net.router': ['router', N('Router', 'Router'), 'R1', 'blue', true],
  'net.switch': ['switch', N('Przełącznik (switch)', 'Switch'), 'SW1', 'teal', false, 'l2'],
  'net.hub': ['hub', N('Koncentrator (hub)', 'Hub'), 'HUB1', 'slate', false, 'l2'],
  'net.ap': ['ap', N('Punkt dostępowy (AP)', 'Access point'), 'AP1', 'teal', false, 'l2'],
  'net.pc': ['pc', N('Komputer', 'PC'), 'PC1', 'slate'],
  'net.laptop': ['laptop', N('Laptop', 'Laptop'), 'Laptop1', 'slate'],
  'net.server': ['server', N('Serwer', 'Server'), 'SRV1', 'violet'],
  'net.printer': ['printer', N('Drukarka sieciowa', 'Network printer'), 'PRN1', 'slate'],
  'net.phone': ['phone', N('Smartfon', 'Smartphone'), 'Tel1', 'slate'],
  'net.firewall': ['firewall', N('Zapora (firewall)', 'Firewall'), 'FW1', 'blue', true],
  'net.modem': ['modem', N('Modem / ONT', 'Modem / ONT'), 'Modem', 'green', false, 'l2'],
  'net.cloud': ['cloud', N('Internet (chmura)', 'Internet (cloud)'), 'Internet', 'blue', false, 'wan'],
};
const isL2 = type => (DEV[type] || [])[5] === 'l2';
const isRouter = type => !!(DEV[type] || [])[4];
const defIfaces = type => isRouter(type) ? [{ n: 'Gi0/0', ip: '' }, { n: 'Gi0/1', ip: '' }] : isL2(type) || type === 'net.cloud' ? [] : [{ n: 'eth0', ip: '' }];
/* ---------- ramka informacyjna pod urządzeniem (rozwijana) ---------- */
function boxLines(n, type) {
  const L = [];
  for (const i of n.d.ifaces || []) if (i.ip) L.push([isRouter(type) || (n.d.ifaces || []).length > 1 ? i.n : 'IP', i.ip + (i.vlan ? '  VLAN ' + i.vlan : '')]);
  if (n.d.gw && !isRouter(type)) L.push([t('Brama', 'GW'), n.d.gw]);
  if (n.d.vlan && isL2(type)) L.push(['VLAN', n.d.vlan]);
  return L;
}
function boxGeom(n, type, pg) {
  const L = boxLines(n, type); const open = L.length && n.d.open !== false && (!pg || pg.opts.netLabels !== false);
  const side = pg && pg.opts.netBox === 'r';
  const kw = Math.max(0, ...L.map(l => KD.measure(l[0], 10.5, true, false, true))), vw = Math.max(0, ...L.map(l => KD.measure(l[1], 10.5, false, false, true)));
  const head = KD.measure(n.text, 12, true) + (L.length ? 34 : 14);
  const w = Math.ceil(Math.max(head, open ? kw + vw + 26 : 0, 40)); const h = 22 + (open ? L.length * 15 + 6 : 0);
  return side ? { x: n.w + 8, y: Math.max(0, n.h / 2 - 11), w, h, open, L, side } : { x: n.w / 2 - w / 2, y: n.h + 4, w, h, open, L, side };
}
function infoBox(n, type, pg, c, st) {
  const B = boxGeom(n, type, pg);
  let s = `<g class="net-box"><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="7" fill="#ffffff" fill-opacity="0.96" stroke="${c.main}" stroke-opacity="0.55" stroke-width="1.2"/>`;
  s += `<path d="M${B.x + 7} ${B.y}H${B.x + B.w - 7}Q${B.x + B.w} ${B.y} ${B.x + B.w} ${B.y + 7}V${B.y + 21}H${B.x}V${B.y + 7}Q${B.x} ${B.y} ${B.x + 7} ${B.y}Z" fill="${c.main}" fill-opacity="${B.open ? 0.14 : 0.08}"/>`;
  s += `<text x="${B.x + 8}" y="${B.y + 15}" font-size="12" font-weight="700" fill="${st.color}" font-family="${esc(FONT)}">${esc(n.text)}</text>`;
  if (B.L.length) s += `<g class="kd-tog" data-tog="${esc(n.id)}" style="cursor:pointer"><rect x="${B.x + B.w - 24}" y="${B.y + 3}" width="18" height="16" rx="4" fill="${c.main}" fill-opacity="0.18"/><text x="${B.x + B.w - 15}" y="${B.y + 15}" text-anchor="middle" font-size="10" fill="${c.dark}" font-family="${esc(FONT)}">${B.open ? '▾' : '▸'}</text></g>`;
  if (B.open) B.L.forEach(([k, v], i) => { const y = B.y + 34 + i * 15; s += `<text x="${B.x + 8}" y="${y}" font-size="10.5" font-weight="700" fill="${c.dark}" font-family="${esc(MONO)}">${esc(k)}</text><text x="${B.x + B.w - 8}" y="${y}" text-anchor="end" font-size="10.5" fill="#334155" font-family="${esc(MONO)}">${esc(v)}</text>`; });
  return s + '</g>';
}
for (const [type, [icon, name, label, col]] of Object.entries(DEV)) {
  KD.shape(type, {
    mod: 'net', name, w: 64, h: 64, keepRatio: true, text: label, anchorGeo: 'rect', gloss: false,
    data: () => ({ ifaces: defIfaces(type), gw: '', vlan: '' }),
    st: { fill: 'none', stroke: 'none', shadow: false, fs: 12, bold: true, color: '#0f172a' },
    draw(n, st, o) {
      const sc = Math.min(n.w, n.h) / 64; const c = COL[own(COL, n.st.tint) ? n.st.tint : col];
      let s = `<g transform="translate(${(n.w - 64 * sc) / 2},${(n.h - 64 * sc) / 2}) scale(${sc})"${o.flat ? '' : ' filter="url(#kdSh)"'}>${ICON[icon](c)}</g>`;
      s += `<rect x="0" y="0" width="${n.w}" height="${n.h}" fill="transparent"/>`;
      const pg = o.page || (KD.P && KD.page());
      s += infoBox(n, type, pg, c, st);
      return s;
    },
    textBox: n => { n = KD.geo(n); const B = boxGeom(n, type, KD.P && KD.page()); return { x: B.x + 4, y: B.y + 2, w: B.w - 30, h: 18 }; },
    outer: (n, pg) => { n = KD.geo(n); const B = boxGeom(n, type, pg); const x1 = Math.min(n.x, n.x + B.x), y1 = n.y, x2 = Math.max(n.x + n.w, n.x + B.x + B.w), y2 = Math.max(n.y + n.h, n.y + B.y + B.h); return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }; },
  });
}
const LINKS = { eth: [N('Kabel miedziany (Ethernet)', 'Copper cable (Ethernet)'), '#334155', ''], fiber: [N('Światłowód', 'Fiber optic'), '#ea580c', ''], wifi: [N('Połączenie bezprzewodowe', 'Wireless link'), '#0284c7', '3 5'], serial: [N('Łącze szeregowe / WAN', 'Serial / WAN link'), '#dc2626', ''], cross: [N('Kabel krosowany', 'Crossover cable'), '#334155', '10 4 2 4'] };
for (const [k, [name, color, dash]] of Object.entries(LINKS)) {
  KD.edgeType('net.' + k, {
    mod: 'net', name, s: 'none', e: 'none', st: { stroke: color, sw: 2.2, dash }, route: 'straight', cardLabels: true,
    endLabels: e => [e.d.pa || '', e.d.pb || ''],
    extra: (e, r) => k === 'serial' ? (() => { const m = KD.polyAt(r.pts, 0.5); const nx = -m.dy, ny = m.dx; return `<path d="M${m.x - m.dx * 10 + nx * 6} ${m.y - m.dy * 10 + ny * 6}L${m.x + nx * -6} ${m.y + ny * -6}L${m.x + nx * 6} ${m.y + ny * 6}L${m.x + m.dx * 10 - nx * 6} ${m.y + m.dy * 10 - ny * 6}" fill="none" stroke="${color}" stroke-width="2.2"/>`; })() : '',
  });
}

/* ---------- połączenia: automatyczne porty ---------- */
function freePort(n, pg, exceptEdge) {
  const used = new Set(pg.edges.filter(e => e !== exceptEdge).flatMap(e => [e.s.n === n.id ? e.d.pa : null, e.t.n === n.id ? e.d.pb : null]).filter(Boolean));
  if (isL2(n.type)) { for (let i = 1; i < 49; i++) { const p = n.type === 'net.ap' ? (i === 1 ? 'Gi0/1' : 'wlan' + (i - 1)) : n.type === 'net.modem' ? 'LAN' + i : 'Fa0/' + i; if (!used.has(p)) return p; } return ''; }
  const f = (n.d.ifaces || []).find(i => !used.has(i.n)); if (f) return f.n;
  if (isRouter(n.type)) { const k = (n.d.ifaces || []).length; const nm = `Gi0/${k}`; n.d.ifaces.push({ n: nm, ip: '' }); return nm; }
  return (n.d.ifaces || [])[0] ? n.d.ifaces[0].n : (n.type === 'net.cloud' ? 'WAN' : '');
}
function onConnect(e, pg) {
  const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg); if (!A || !B || !e.type.startsWith('net.')) return;
  e.d.pa = freePort(A, pg, e); e.d.pb = freePort(B, pg, e);
  if ((A.type === 'net.ap' && !isL2(B.type)) || (B.type === 'net.ap' && !isL2(A.type)) || A.type === 'net.phone' || B.type === 'net.phone' || A.type === 'net.laptop' && B.type === 'net.ap') e.type = 'net.wifi';
  if (A.type === 'net.cloud' || B.type === 'net.cloud') e.type = 'net.serial';
}

/* ---------- analiza sieci ---------- */
function segments(pg) {
  const parent = Object.create(null); const find = x => (parent[x] === x ? x : (parent[x] = find(parent[x] === undefined ? (parent[x] = x) : parent[x])));
  const union = (a, b) => { find(a); find(b); parent[find(a)] = find(b); };
  const key = (n, port) => (isL2(n.type) ? 'D:' + n.id : `I:${n.id}:${port || ((n.d.ifaces || [])[0] || {}).n || ''}`);
  const nodes = pg.nodes.filter(n => DEV[n.type]);
  for (const n of nodes) if (!isL2(n.type)) for (const i of n.d.ifaces || []) find(`I:${n.id}:${i.n}`);
  for (const e of pg.edges) { if (!e.type.startsWith('net.')) continue; const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg); if (!A || !B || !DEV[A.type] || !DEV[B.type]) continue; union(key(A, e.d.pa), key(B, e.d.pb)); }
  const segs = Object.create(null);
  for (const n of nodes) { if (isL2(n.type)) continue; for (const i of n.d.ifaces || []) { const r = find(`I:${n.id}:${i.n}`); (segs[r] = segs[r] || []).push({ n, i }); } }
  return Object.values(segs);
}
function check(pg) {
  const P = []; const add = (lvl, msg, id) => P.push({ lvl, msg, id });
  const nodes = pg.nodes.filter(n => DEV[n.type]); if (!nodes.length) { add('info', t('Przeciągnij urządzenia z palety i połącz je kablami.', 'Drag devices from the palette and connect them.')); return P; }
  const seen = {};
  for (const n of nodes) {
    for (const i of n.d.ifaces || []) {
      if (!i.ip) { if (!isRouter(n.type) && n.type !== 'net.cloud') add('warn', t(`${n.text}: brak adresu IP.`, `${n.text}: no IP address.`), n.id); continue; }
      const a = parseAddr(i.ip, i.mask); if (a.err) { add('err', `${n.text} ${i.n}: ${a.err} (${i.ip})`, n.id); continue; }
      if (a.pfx < 31 && a.ip === a.net) add('err', t(`${n.text}: ${intToIp(a.ip)} to adres sieci – nie można go przypisać urządzeniu.`, `${n.text}: ${intToIp(a.ip)} is the network address – it can’t be assigned.`), n.id);
      if (a.pfx < 31 && a.ip === a.bc) add('err', t(`${n.text}: ${intToIp(a.ip)} to adres rozgłoszeniowy.`, `${n.text}: ${intToIp(a.ip)} is the broadcast address.`), n.id);
      const k = intToIp(a.ip); if (seen[k]) add('err', t(`Konflikt adresów: ${k} mają ${seen[k]} i ${n.text}.`, `Address conflict: ${k} on ${seen[k]} and ${n.text}.`), n.id); else seen[k] = n.text;
    }
    if (n.d.gw) { const g = ipToInt(n.d.gw); const own = (n.d.ifaces || [])[0]; const a = own && parseAddr(own.ip, own.mask); if (g == null) add('err', t(`${n.text}: zła brama ${n.d.gw}.`, `${n.text}: invalid gateway ${n.d.gw}.`), n.id); else if (a && !a.err && ((g & a.mask) >>> 0) !== a.net) add('err', t(`${n.text}: brama ${n.d.gw} jest poza siecią ${intToIp(a.net)}/${a.pfx}.`, `${n.text}: gateway ${n.d.gw} is outside ${intToIp(a.net)}/${a.pfx}.`), n.id); }
    if (!pg.edges.some(e => e.s.n === n.id || e.t.n === n.id)) add('warn', t(`${n.text} nie jest podłączony.`, `${n.text} is not connected.`), n.id);
  }
  for (const seg of segments(pg)) {
    const withIp = seg.map(x => ({ ...x, a: x.i.ip ? parseAddr(x.i.ip, x.i.mask) : null })).filter(x => x.a && !x.a.err);
    if (withIp.length < 2) continue;
    const nets = new Set(withIp.map(x => `${intToIp(x.a.net)}/${x.a.pfx}`));
    if (nets.size > 1) add('err', t(`Urządzenia w jednym segmencie mają różne sieci: ${[...nets].join(', ')} (${withIp.map(x => x.n.text).join(', ')}).`, `Devices in one segment use different networks: ${[...nets].join(', ')} (${withIp.map(x => x.n.text).join(', ')}).`), withIp[0].n.id);
    const routers = withIp.filter(x => isRouter(x.n.type));
    for (const h of withIp.filter(x => !isRouter(x.n.type))) {
      if (!h.n.d.gw && routers.length) add('warn', t(`${h.n.text}: brak bramy domyślnej (może być ${intToIp(routers[0].a.ip)}).`, `${h.n.text}: no default gateway (could be ${intToIp(routers[0].a.ip)}).`), h.n.id);
      if (h.n.d.gw && routers.length && !routers.some(r => intToIp(r.a.ip) === h.n.d.gw.trim())) add('warn', t(`${h.n.text}: brama ${h.n.d.gw} nie jest adresem routera w tym segmencie.`, `${h.n.text}: gateway ${h.n.d.gw} is not a router address in this segment.`), h.n.id);
    }
  }
  for (const n of nodes.filter(n => isRouter(n.type))) { const nets = (n.d.ifaces || []).map(i => parseAddr(i.ip, i.mask)).filter(a => a && !a.err).map(a => a.net + '/' + a.pfx); if (new Set(nets).size < nets.length) add('err', t(`${n.text}: dwa interfejsy w tej samej sieci.`, `${n.text}: two interfaces in the same network.`), n.id); }
  if (!P.length) add('ok', t('Adresacja wygląda poprawnie.', 'Addressing looks correct.'));
  return P;
}
KD.netCheck = check;
function table(pg) {
  const rows = [];
  for (const n of pg.nodes.filter(n => DEV[n.type]).sort((a, b) => a.text.localeCompare(b.text, 'pl', { numeric: true }))) {
    const ifs = n.d.ifaces || [];
    if (!ifs.length) { rows.push([n.text, DEV[n.type][1](), '', '', '', '', n.d.vlan || '']); continue; }
    for (const i of ifs) { const a = i.ip ? parseAddr(i.ip, i.mask) : null; rows.push([n.text, DEV[n.type][1](), i.n, a && !a.err ? intToIp(a.ip) : i.ip || '', a && !a.err ? prefixToMask(a.pfx) + ` (/${a.pfx})` : '', isRouter(n.type) ? '' : n.d.gw || '', i.vlan || n.d.vlan || '']); }
  }
  return rows;
}
const HEAD = () => [t('Urządzenie', 'Device'), t('Typ', 'Type'), t('Interfejs', 'Interface'), t('Adres IP', 'IP address'), t('Maska', 'Mask'), t('Brama', 'Gateway'), 'VLAN'];
const toCsv = pg => [HEAD(), ...table(pg)].map(r => r.map(c => /[;"\n]/.test(c) ? `"${String(c).replace(/"/g, '""')}"` : c).join(';')).join('\r\n') + '\r\n';
const toMd = pg => { const R = [HEAD(), ...table(pg)]; return `# ${md(KD.P.title)} – ${t('tabela adresacji', 'addressing table')}\n\n| ${R[0].join(' | ')} |\n|${R[0].map(() => '---').join('|')}|\n${R.slice(1).map(r => `| ${r.map(md).join(' | ')} |`).join('\n')}\n`; };

/* ---------- inspektor ---------- */
function inspNode(n) {
  if (!DEV[n.type]) return '';
  const tints = Object.keys(COL);
  let s = `<div class="ins-sec"><div class="ins-h">🌐 ${DEV[n.type][1]()}</div><label class="fld">${t('Nazwa', 'Name')}<input data-k="text" value="${esc(n.text)}" spellcheck="false"></label><div class="swatches">${tints.map(c => `<button class="sw${(n.st.tint || DEV[n.type][3]) === c ? ' on' : ''}" style="background:${COL[c].main}" data-act="net.tint" data-v="${c}"></button>`).join('')}</div>`;
  if (isL2(n.type)) s += `<label class="fld">VLAN<input data-k="d.vlan" value="${esc(n.d.vlan || '')}" placeholder="${t('np. 10', 'e.g. 10')}"></label>`;
  else if (n.type !== 'net.cloud') {
    s += `<div class="ins-h">${t('Interfejsy', 'Interfaces')}</div><table class="attr-t net-t"><thead><tr><th>${t('nazwa', 'name')}</th><th>${t('IP / prefiks', 'IP / prefix')}</th><th>VLAN</th><th></th></tr></thead><tbody>${(n.d.ifaces || []).map((i, k) => `<tr data-i="${k}"><td><input data-if="n" value="${esc(i.n)}" spellcheck="false"></td><td><input data-if="ip" value="${esc(i.ip || '')}" placeholder="192.168.1.10/24" spellcheck="false" class="mono"></td><td><input data-if="vlan" value="${esc(i.vlan || '')}" style="width:42px"></td><td><button class="x" data-act="net.delIf" data-i="${k}">✕</button></td></tr>`).join('')}</tbody></table>`;
    s += `<div class="row"><button class="btn sm" data-act="net.addIf">＋ ${t('Interfejs', 'Interface')}</button>${isRouter(n.type) ? '' : `<button class="btn sm" data-act="net.auto">✨ ${t('Dobierz adres', 'Suggest address')}</button>`}</div>`;
    if (!isRouter(n.type)) s += `<label class="fld">${t('Brama domyślna', 'Default gateway')}<input data-k="d.gw" value="${esc(n.d.gw || '')}" placeholder="192.168.1.1" class="mono" spellcheck="false"></label><label class="fld">DNS<input data-k="d.dns" value="${esc(n.d.dns || '')}" placeholder="8.8.8.8" class="mono"></label>`;
    const a = (n.d.ifaces || [])[0] && parseAddr(n.d.ifaces[0].ip, n.d.ifaces[0].mask);
    if (a && !a.err) s += `<div class="tipbox mono">${t('Sieć', 'Network')}: ${intToIp(a.net)}/${a.pfx}<br>${t('Maska', 'Mask')}: ${prefixToMask(a.pfx)}<br>${t('Rozgłoszeniowy', 'Broadcast')}: ${intToIp(a.bc)}<br>${t('Hosty', 'Hosts')}: ${intToIp(a.first)} – ${intToIp(a.last)} (${a.hosts})</div>`;
  }
  return s + '</div>';
}
function inspEdge(e, pg) {
  if (!e.type.startsWith('net.')) return '';
  const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg);
  const opts = (n, v) => { const list = isL2(n.type) ? [] : (n.d.ifaces || []).map(i => i.n); return `<input data-k="${n === A ? 'd.pa' : 'd.pb'}" list="kd-ports-${esc(n.id)}" value="${esc(v || '')}" spellcheck="false"><datalist id="kd-ports-${esc(n.id)}">${list.map(x => `<option value="${esc(x)}">`).join('')}</datalist>`; };
  return `<div class="ins-sec"><div class="ins-h">🔌 ${t('Połączenie', 'Link')}</div><div class="row2"><label class="fld">${t('Port', 'Port')} ${esc(A.text)}${opts(A, e.d.pa)}</label><label class="fld">${t('Port', 'Port')} ${esc(B.text)}${opts(B, e.d.pb)}</label></div><label class="fld">${t('Opis (np. przepustowość)', 'Label (e.g. bandwidth)')}<input data-k="text" value="${esc(e.text || '')}" placeholder="1 Gb/s"></label></div>`;
}
function inspPage(pg) { return `<div class="ins-sec"><div class="ins-h">🌐 ${t('Sieć', 'Network')}</div><label class="chk"><input type="checkbox" data-pk="netLabels"${pg.opts.netLabels !== false ? ' checked' : ''}> ${t('Pokazuj ramki z adresami IP', 'Show IP address boxes')}</label><label class="fld">${t('Położenie ramek', 'Box position')}<select data-pk="netBox"><option value="b"${pg.opts.netBox !== 'r' ? ' selected' : ''}>${t('pod urządzeniem', 'below the device')}</option><option value="r"${pg.opts.netBox === 'r' ? ' selected' : ''}>${t('obok urządzenia', 'next to the device')}</option></select></label><div class="row"><button class="btn xs" data-act="net.openAll">▾ ${t('Rozwiń wszystkie', 'Expand all')}</button><button class="btn xs" data-act="net.closeAll">▸ ${t('Zwiń wszystkie', 'Collapse all')}</button></div><label class="chk"><input type="checkbox" data-pk="card" data-on="always" data-off="hover"${pg.opts.card === 'always' ? ' checked' : ''}> ${t('Zawsze pokazuj nazwy portów (inaczej po najechaniu)', 'Always show port names (otherwise on hover)')}</label></div>`; }
function input(el, sel) {
  const n = sel[0]; if (!n || !DEV[n.type] || !el.dataset.if) return false;
  const i = n.d.ifaces[+el.closest('tr').dataset.i]; const old = i.n; i[el.dataset.if] = el.value.trim();
  if (el.dataset.if === 'n') KD.page().edges.forEach(e => { if (e.s.n === n.id && e.d.pa === old) e.d.pa = i.n; if (e.t.n === n.id && e.d.pb === old) e.d.pb = i.n; });
  return true;
}
function act(name, el, sel, pg) {
  const n = sel[0];
  if (name === 'net.openAll' || name === 'net.closeAll') { pg.nodes.forEach(m => { if (DEV[m.type]) m.d.open = name === 'net.openAll'; }); return 'all'; }
  if (name === 'net.tint') { n.st.tint = el.dataset.v; return 'all'; }
  if (name === 'net.addIf') { const k = n.d.ifaces.length; n.d.ifaces.push({ n: isRouter(n.type) ? `Gi0/${k}` : `eth${k}`, ip: '' }); return 'all'; }
  if (name === 'net.delIf') { n.d.ifaces.splice(+el.dataset.i, 1); return 'all'; }
  if (name === 'net.auto') {
    const seg = segments(pg).find(s => s.some(x => x.n === n)); const r = seg && seg.map(x => ({ ...x, a: x.i.ip ? parseAddr(x.i.ip, x.i.mask) : null })).find(x => x.a && !x.a.err && isRouter(x.n.type)) || seg && seg.map(x => ({ ...x, a: x.i.ip ? parseAddr(x.i.ip, x.i.mask) : null })).find(x => x.a && !x.a.err && x.n !== n);
    const base = r ? r.a : parseAddr('192.168.1.1/24');
    const used = new Set(pg.nodes.flatMap(m => (m.d.ifaces || []).map(i => { const a = i.ip && parseAddr(i.ip, i.mask); return a && !a.err ? a.ip : -1; })));
    let ip = base.first + (r ? 9 : 9); while (used.has(ip) && ip < base.last) ip++;
    n.d.ifaces[0].ip = `${intToIp(ip)}/${base.pfx}`; if (r && isRouter(r.n.type)) n.d.gw = intToIp(r.a.ip); return 'all';
  }
}

/* ---------- kalkulator podsieci ---------- */
function calcHtml(v) {
  const a = parseAddr(v || '192.168.1.10/24');
  if (!a || a.err) return `<div class="iss err">⛔ ${esc(a ? a.err : '')}</div>`;
  const bin = x => intToIp(x).split('.').map(o => (+o).toString(2).padStart(8, '0')).join('.');
  const cls = a.ip >>> 28 === 14 ? 'D' : (a.ip >>> 24) < 128 ? 'A' : (a.ip >>> 24) < 192 ? 'B' : (a.ip >>> 24) < 224 ? 'C' : 'E';
  const priv = ((a.ip >>> 24) === 10) || ((a.ip >>> 20) === 0xac1) || ((a.ip >>> 16) === 0xc0a8);
  return `<table class="vars calc"><tr><td>${t('Adres sieci', 'Network')}</td><td>${intToIp(a.net)}/${a.pfx}</td></tr><tr><td>${t('Maska', 'Mask')}</td><td>${prefixToMask(a.pfx)}</td></tr><tr><td>${t('Rozgłoszeniowy', 'Broadcast')}</td><td>${intToIp(a.bc)}</td></tr><tr><td>${t('Pierwszy host', 'First host')}</td><td>${intToIp(a.first)}</td></tr><tr><td>${t('Ostatni host', 'Last host')}</td><td>${intToIp(a.last)}</td></tr><tr><td>${t('Liczba hostów', 'Hosts')}</td><td>${a.hosts}</td></tr><tr><td>${t('Klasa', 'Class')}</td><td>${cls} · ${priv ? t('prywatny', 'private') : t('publiczny', 'public')}</td></tr><tr><td>${t('Binarnie IP', 'IP binary')}</td><td class="mono sm">${bin(a.ip)}</td></tr><tr><td>${t('Binarnie maska', 'Mask binary')}</td><td class="mono sm">${bin(a.mask)}</td></tr></table>`;
}

/* ---------- szablony ---------- */
const en = () => KD.lang === 'en';
function dev(pg, type, text, x, y, ip, gw) { const n = KD.newNode(type, x, y, { text }); if (ip) { if (Array.isArray(ip)) n.d.ifaces = ip.map(([nm, a]) => ({ n: nm, ip: a })); else n.d.ifaces[0].ip = ip; } if (gw) n.d.gw = gw; pg.nodes.push(n); return n; }
function link(pg, a, b, type = 'net.eth', pa, pb) { const e = KD.newEdge(type, a.id, b.id); pg.edges.push(e); onConnect(e, pg); if (type) e.type = type; if (pa) e.d.pa = pa; if (pb) e.d.pb = pb; return e; }
const TEMPLATES = [
  { id: 'lan', name: () => t('Sieć domowa / pracownia', 'Home / classroom LAN'), make() {
    const pg = KD.newPage('net', t('Sieć LAN', 'LAN'));
    const net = dev(pg, 'net.cloud', 'Internet', 330, 20); const r = dev(pg, 'net.router', 'R1', 346, 150, [['Gi0/0', '203.0.113.2/30'], ['Gi0/1', '192.168.1.1/24']]);
    const sw = dev(pg, 'net.switch', 'SW1', 346, 290); const ap = dev(pg, 'net.ap', 'AP1', 640, 290);
    const p1 = dev(pg, 'net.pc', 'PC1', 90, 450, '192.168.1.10/24', '192.168.1.1'), p2 = dev(pg, 'net.pc', 'PC2', 280, 450, '192.168.1.11/24', '192.168.1.1'), s = dev(pg, 'net.server', 'SRV1', 470, 450, '192.168.1.5/24', '192.168.1.1'), pr = dev(pg, 'net.printer', 'PRN1', 90, 290, '192.168.1.20/24', '192.168.1.1'), l = dev(pg, 'net.laptop', 'Laptop1', 680, 450, '192.168.1.50/24', '192.168.1.1');
    link(pg, net, r, 'net.serial', 'WAN', 'Gi0/0'); link(pg, r, sw, 'net.eth', 'Gi0/1', 'Fa0/1'); link(pg, sw, p1); link(pg, sw, p2); link(pg, sw, s); link(pg, sw, pr); link(pg, sw, ap, 'net.eth'); link(pg, ap, l, 'net.wifi');
    return pg;
  } },
  { id: 'two', name: () => t('Dwie sieci połączone routerem', 'Two networks and a router'), make() {
    const pg = KD.newPage('net', t('Dwie podsieci', 'Two subnets'));
    const r = dev(pg, 'net.router', 'R1', 340, 40, [['Gi0/0', '10.0.10.1/24'], ['Gi0/1', '10.0.20.1/24']]);
    const s1 = dev(pg, 'net.switch', 'SW1', 160, 180), s2 = dev(pg, 'net.switch', 'SW2', 520, 180);
    const a = [dev(pg, 'net.pc', 'PC1', 40, 340, '10.0.10.11/24', '10.0.10.1'), dev(pg, 'net.pc', 'PC2', 230, 340, '10.0.10.12/24', '10.0.10.1')], b = [dev(pg, 'net.pc', 'PC3', 450, 340, '10.0.20.11/24', '10.0.20.1'), dev(pg, 'net.server', 'SRV1', 640, 340, '10.0.20.5/24', '10.0.20.1')];
    link(pg, r, s1, 'net.eth', 'Gi0/0', 'Fa0/24'); link(pg, r, s2, 'net.eth', 'Gi0/1', 'Fa0/24'); a.forEach(x => link(pg, s1, x)); b.forEach(x => link(pg, s2, x));
    return pg;
  } },
];

KD.MOD.net = {
  id: 'net', icon: '🌐', color: '#0284c7', order: 4,
  name: () => t('Sieci komputerowe', 'Computer networks'), desc: () => t('Routery, przełączniki i komputery. Adresacja IP, sprawdzanie i kalkulator podsieci.', 'Routers, switches and computers. IP addressing, checks and a subnet calculator.'),
  pageName: () => t('Sieć', 'Network'), route: 'straight', defEdge: 'net.eth', quick: ['net.pc', 'net.switch', 'net.router', 'net.server', 'net.ap', 'net.laptop'],
  pageOpts: { netLabels: true },
  palette: () => [{ name: t('Urządzenia sieciowe', 'Network devices'), items: ['net.router', 'net.switch', 'net.ap', 'net.firewall', 'net.modem', 'net.hub', 'net.cloud'] }, { name: t('Urządzenia końcowe', 'End devices'), items: ['net.pc', 'net.laptop', 'net.server', 'net.printer', 'net.phone'] }],
  edgeTypes: ['net.eth', 'net.fiber', 'net.wifi', 'net.serial', 'net.cross', 'g.dashed'],
  edgeFor: (A, B) => (DEV[A.type] && DEV[B.type] ? 'net.eth' : 'g.dashed'),
  quickEdge: e => (e.type.startsWith('net.') ? ['net.eth', 'net.fiber', 'net.wifi', 'net.serial', 'net.cross'] : null),
  onConnect, inspector: { node: inspNode, edge: inspEdge, page: inspPage }, act, input,
  panels: [
    { id: 'addr', icon: '📋', name: () => t('Adresacja', 'Addressing'), render: el => {
      const pg = KD.page(); const P = check(pg); const ic = { err: '⛔', warn: '⚠️', ok: '✅', info: 'ℹ️' }; const R = table(pg);
      el.innerHTML = `<div class="issues">${P.map(p => `<div class="iss ${p.lvl}"${p.id ? ` data-act="goto" data-id="${esc(p.id)}"` : ''}>${ic[p.lvl]} ${esc(p.msg)}</div>`).join('')}</div><div class="pan-h"><button class="btn sm" data-act="net.csv">💾 CSV</button><button class="btn sm" data-act="net.md">💾 Markdown</button><button class="btn sm" data-act="net.copy">📋 ${t('Kopiuj', 'Copy')}</button></div><div class="tblwrap"><table class="vars addr"><tr>${HEAD().map(h => `<th>${h}</th>`).join('')}</tr>${R.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>`;
    } },
    { id: 'calc', icon: '🧮', name: () => t('Podsieci', 'Subnets'), render: el => {
      const v = KD.prefs.netCalc || '192.168.1.10/24';
      el.innerHTML = `<label class="fld">${t('Adres IP z prefiksem lub maską', 'IP address with prefix or mask')}<input data-pref="netCalc" value="${esc(v)}" class="mono" placeholder="172.16.5.20/20"></label><div id="calcOut">${calcHtml(v)}</div><div class="hint">${t('Możesz wpisać np. 10.1.2.3 255.255.240.0 albo 10.1.2.3/20.', 'Type e.g. 10.1.2.3 255.255.240.0 or 10.1.2.3/20.')}</div>`;
    }, live: (el, v) => { const o = el.querySelector('#calcOut'); if (o) { const [ip, m] = String(v).trim().split(/\s+/); o.innerHTML = calcHtml(m ? ip + '/' + (maskToPrefix(m) ?? m) : ip); } } },
  ],
  panelAct(name, el) {
    const pg = KD.page();
    if (name === 'goto') { KD.ed.select([el.dataset.id]); KD.ed.reveal(el.dataset.id); return true; }
    if (name === 'net.csv') { KD.download(KD.safeName(KD.P.title) + '-adresacja.csv', '\ufeff' + toCsv(pg), 'text/csv'); return true; }
    if (name === 'net.md') { KD.download(KD.safeName(KD.P.title) + '-adresacja.md', toMd(pg), 'text/markdown'); return true; }
    if (name === 'net.copy') { KD.ui.copy(toMd(pg)); return true; }
  },
  templates: TEMPLATES,
  exports: [
    { id: 'net-csv', name: t('Tabela adresacji · CSV (Excel)', 'Addressing table · CSV (Excel)'), ext: '.csv', mime: 'text/csv', run: pg => '\ufeff' + toCsv(pg) },
    { id: 'net-md', name: t('Tabela adresacji · Markdown', 'Addressing table · Markdown'), ext: '.md', mime: 'text/markdown', run: toMd },
  ],
  stats: pg => `${pg.nodes.filter(n => DEV[n.type]).length} ${t('urządzeń', 'devices')} · ${pg.edges.length} ${t('połączeń', 'links')}`,
};
})();
