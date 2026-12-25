/* CappyDiagram · moduł UML: klasy, przypadki użycia, sekwencja, aktywność, stany, komponenty i wdrożenie */
'use strict';
(function () {
const { t, esc, own, one, xesc, num, measure, FONT, MONO, uid } = KD;
const N = (pl, en) => () => t(pl, en);
const LH = 17;

/* ---------- klasa / interfejs / wyliczenie / obiekt ---------- */
function memberText(l) { return String(l).replace(/\{(static|abstract)\}\s*/gi, ''); }
function classLayout(n) {
  const stereo = n.d.stereo ? `«${n.d.stereo}»` : '';
  const head = (stereo ? 16 : 0) + 24;
  const A = n.d.attrs || [], O = n.d.ops || [];
  const showA = n.d.hideA ? false : true, showO = n.d.hideO ? false : true;
  const hA = showA ? Math.max(1, A.length) * LH + 8 : 0, hO = showO ? Math.max(1, O.length) * LH + 8 : 0;
  return { stereo, head, hA, hO, showA, showO };
}
function classShape(type, def) {
  KD.shape(type, Object.assign({
    mod: 'uml', w: 180, h: 100, geo: 'rect', noText: true,
    st: { fill: '#f5f3ff', stroke: '#7c3aed', r: 4 },
    auto(n) {
      const L = classLayout(n); let w = Math.max(140, measure(n.text, 13.5, true) + 30, measure(L.stereo, 11) + 24);
      for (const l of (n.d.attrs || []).concat(n.d.ops || [])) w = Math.max(w, measure(memberText(l), 12, false, false, true) + 20);
      n.w = Math.max(n.w || 0, Math.ceil(w)); n.h = L.head + L.hA + L.hO + 2;
    },
    draw(n, st, o) {
      const L = classLayout(n); const obj = n.type === 'uml.object';
      let s = `<rect width="${n.w}" height="${n.h}" rx="${st.r}" fill="#ffffff" stroke="${st.stroke}" stroke-width="${st.sw}"${st.shadow && !o.flat ? ' filter="url(#kdSh)"' : ''}/>`;
      s += `<path d="M0 ${st.r}Q0 0 ${st.r} 0H${n.w - st.r}Q${n.w} 0 ${n.w} ${st.r}V${L.head}H0Z" fill="${st.fill}"/>`;
      if (!o.flat) s += `<path d="M0 ${st.r}Q0 0 ${st.r} 0H${n.w - st.r}Q${n.w} 0 ${n.w} ${st.r}V${L.head}H0Z" fill="url(#kdGl)"/>`;
      let y = 0;
      if (L.stereo) { s += `<text x="${n.w / 2}" y="14" text-anchor="middle" font-size="11" fill="#6d28d9" font-family="${esc(FONT)}">${esc(L.stereo)}</text>`; y = 14; }
      s += `<text x="${n.w / 2}" y="${y + 17}" text-anchor="middle" font-size="13.5" font-weight="700" fill="${st.color}"${n.d.abstract ? ' font-style="italic"' : ''}${obj ? ' text-decoration="underline"' : ''} font-family="${esc(FONT)}">${esc(n.text)}</text>`;
      y = L.head;
      const comp = (lines, h) => {
        s += `<line x1="0" y1="${y}" x2="${n.w}" y2="${y}" stroke="${st.stroke}" stroke-width="1"/>`;
        lines.forEach((l, i) => {
          const isS = /\{static\}/i.test(l), isA = /\{abstract\}/i.test(l);
          s += `<text x="8" y="${y + 4 + (i + 1) * LH - 4}" font-size="12" fill="#1e293b" font-family="${esc(MONO)}"${isS ? ' text-decoration="underline"' : ''}${isA ? ' font-style="italic"' : ''}>${esc(memberText(l))}</text>`;
        });
        y += h;
      };
      if (L.showA) comp(n.d.attrs || [], L.hA);
      if (L.showO) comp(n.d.ops || [], L.hO);
      return s;
    },
    textBox: n => ({ x: 6, y: classLayout(n).stereo ? 16 : 2, w: n.w - 12, h: 22 }),
  }, def));
}
classShape('uml.class', { name: N('Klasa', 'Class'), text: 'Klasa', data: () => ({ stereo: '', abstract: false, attrs: ['- id: int', '- nazwa: string'], ops: ['+ getNazwa(): string'] }), text: N('Klasa', 'Class') });
classShape('uml.abstract', { name: N('Klasa abstrakcyjna', 'Abstract class'), text: N('Figura', 'Shape'), data: () => ({ stereo: '', abstract: true, attrs: ['# nazwa: string'], ops: ['+ pole(): double {abstract}'] }) });
classShape('uml.interface', { name: N('Interfejs', 'Interface'), text: N('IRysowalny', 'IDrawable'), st: { fill: '#ecfeff', stroke: '#0891b2', r: 4 }, data: () => ({ stereo: 'interface', attrs: [], ops: ['+ rysuj(): void'], hideA: true }) });
classShape('uml.enum', { name: N('Wyliczenie (enum)', 'Enumeration'), text: N('Kolor', 'Color'), st: { fill: '#fef3c7', stroke: '#d97706', r: 4 }, data: () => ({ stereo: 'enumeration', attrs: ['CZERWONY', 'ZIELONY', 'NIEBIESKI'], ops: [], hideO: true }) });
classShape('uml.object', { name: N('Obiekt', 'Object'), text: 'k1 : Klasa', st: { fill: '#f0fdf4', stroke: '#16a34a', r: 4 }, data: () => ({ stereo: '', attrs: ['id = 1', 'nazwa = "Kapi"'], ops: [], hideO: true }) });
KD.shape('uml.package', {
  mod: 'uml', name: N('Pakiet', 'Package'), container: true, w: 300, h: 200, geo: 'folder', text: N('pakiet', 'package'),
  st: { fill: '#faf5ff', stroke: '#a78bfa', shadow: false, align: 'l', valign: 't', bold: true, fs: 12 }, gloss: false,
  textBox: n => ({ x: 8, y: 1, w: Math.min(n.w * 0.45, 90) - 10, h: 13 }),
});

/* ---------- przypadki użycia ---------- */
function stick(cx, top, h, st) {
  const r = h * 0.11, neck = top + 2 * r, hip = top + h * 0.55, arm = top + h * 0.32, leg = top + h * 0.85, half = h * 0.22;
  return `<circle cx="${cx}" cy="${top + r}" r="${r}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.sw}"/><path d="M${cx} ${neck}V${hip}M${cx - half} ${arm}H${cx + half}M${cx} ${hip}L${cx - half * 0.8} ${leg}M${cx} ${hip}L${cx + half * 0.8} ${leg}" stroke="${st.stroke}" stroke-width="${st.sw + 0.4}" fill="none" stroke-linecap="round"/>`;
}
KD.shape('uml.actor', {
  mod: 'uml', name: N('Aktor', 'Actor'), w: 70, h: 100, text: N('Użytkownik', 'User'), gloss: false,
  st: { fill: '#fff', stroke: '#334155', shadow: false, fs: 12 },
  draw: (n, st) => stick(n.w / 2, 0, n.h * 0.78, st) + KD.textBlock(n.text, { x: -30, y: n.h * 0.8, w: n.w + 60, h: n.h * 0.2 }, st),
  textBox: n => ({ x: -30, y: n.h * 0.8, w: n.w + 60, h: n.h * 0.2 }),
});
KD.shape('uml.usecase', { mod: 'uml', name: N('Przypadek użycia', 'Use case'), geo: 'ellipse', w: 160, h: 70, text: N('Zaloguj się', 'Log in'), st: { fill: '#eef2ff', stroke: '#4f46e5' } });
KD.shape('uml.system', {
  mod: 'uml', name: N('Granica systemu', 'System boundary'), container: true, w: 340, h: 300, geo: 'rect', text: N('System', 'System'),
  st: { fill: '#f8fafc', stroke: '#64748b', shadow: false, valign: 't', bold: true }, gloss: false, textBox: n => ({ x: 8, y: 6, w: n.w - 16, h: 22 }),
});

/* ---------- sekwencja ---------- */
const MSG = ['uml.msg', 'uml.async', 'uml.reply', 'uml.create'];
KD.shape('uml.lifeline', {
  mod: 'uml', name: N('Linia życia', 'Lifeline'), w: 120, h: 340, text: N('obiekt : Klasa', 'object : Class'),
  st: { fill: '#f5f3ff', stroke: '#7c3aed', r: 6 },
  draw(n, st, o) { return `<line x1="${n.w / 2}" y1="40" x2="${n.w / 2}" y2="${n.h}" stroke="${st.stroke}" stroke-width="1.4" stroke-dasharray="6 5"/><rect width="${n.w}" height="40" rx="${st.r}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.sw}"${st.shadow && !o.flat ? ' filter="url(#kdSh)"' : ''}/>${o.flat ? '' : `<rect width="${n.w}" height="40" rx="${st.r}" fill="url(#kdGl)"/>`}` + KD.textBlock(n.text, { x: 4, y: 2, w: n.w - 8, h: 36 }, st); },
  textBox: n => ({ x: 4, y: 2, w: n.w - 8, h: 36 }), lifeline: true,
});
KD.shape('uml.actorline', {
  mod: 'uml', name: N('Aktor z linią życia', 'Actor lifeline'), w: 90, h: 340, text: N('Klient', 'Client'),
  st: { fill: '#fff', stroke: '#334155', fs: 12, shadow: false }, gloss: false, lifeline: true,
  draw(n, st) { return `<line x1="${n.w / 2}" y1="72" x2="${n.w / 2}" y2="${n.h}" stroke="${st.stroke}" stroke-width="1.4" stroke-dasharray="6 5"/>` + stick(n.w / 2, 0, 52, st) + KD.textBlock(n.text, { x: -10, y: 52, w: n.w + 20, h: 18 }, st); },
  textBox: n => ({ x: -10, y: 52, w: n.w + 20, h: 18 }),
});
KD.shape('uml.activation', { mod: 'uml', name: N('Aktywacja', 'Activation'), w: 14, h: 70, geo: 'rect', noText: true, st: { fill: '#ddd6fe', stroke: '#7c3aed', shadow: false } });
KD.shape('uml.fragment', {
  mod: 'uml', name: N('Fragment (alt, loop, opt)', 'Fragment (alt, loop, opt)'), container: true, w: 320, h: 160, text: '[x > 0]', data: () => ({ kind: 'alt', els: '[else]', split: 0.55 }),
  st: { fill: 'none', stroke: '#475569', shadow: false, fs: 12 }, gloss: false,
  draw(n, st) {
    const k = n.d.kind || 'alt'; const kw = Math.max(40, measure(k, 12, true) + 20);
    let s = `<rect width="${n.w}" height="${n.h}" fill="rgba(241,245,249,0.35)" stroke="${st.stroke}" stroke-width="1.4"/><path d="M0 0H${kw}V14L${kw - 8} 22H0Z" fill="#e2e8f0" stroke="${st.stroke}" stroke-width="1.2"/><text x="6" y="15" font-size="12" font-weight="700" fill="#1e293b" font-family="${esc(FONT)}">${esc(k)}</text>`;
    s += `<text x="${kw + 8}" y="15" font-size="12" fill="#334155" font-family="${esc(FONT)}">${esc(n.text)}</text>`;
    if (k === 'alt' || k === 'par') { const y = n.h * (n.d.split || 0.55); s += `<line x1="0" y1="${y}" x2="${n.w}" y2="${y}" stroke="${st.stroke}" stroke-dasharray="6 4"/><text x="8" y="${y + 15}" font-size="12" fill="#334155" font-family="${esc(FONT)}">${esc(n.d.els || '')}</text>`; }
    return s;
  },
  textBox: n => ({ x: Math.max(40, measure(n.d.kind || 'alt', 12, true) + 20) + 6, y: 2, w: n.w - 80, h: 18 }),
});

/* ---------- aktywność i stany ---------- */
KD.shape('uml.start', { mod: 'uml', name: N('Początek', 'Initial'), geo: 'ellipse', w: 30, h: 30, noText: true, keepRatio: true, gloss: false, st: { fill: '#1e293b', stroke: '#1e293b', shadow: false } });
KD.shape('uml.end', { mod: 'uml', name: N('Koniec', 'Final'), geo: 'ellipse', w: 34, h: 34, noText: true, keepRatio: true, gloss: false, st: { fill: '#fff', stroke: '#1e293b', sw: 2, shadow: false },
  extra: (n, st) => `<ellipse cx="${n.w / 2}" cy="${n.h / 2}" rx="${n.w / 2 - 6}" ry="${n.h / 2 - 6}" fill="#1e293b"/>` });
KD.shape('uml.flowfinal', { mod: 'uml', name: N('Koniec przepływu', 'Flow final'), geo: 'ellipse', w: 30, h: 30, noText: true, keepRatio: true, gloss: false, st: { fill: '#fff', stroke: '#1e293b', sw: 1.8, shadow: false },
  extra: n => { const k = n.w * 0.15; return `<path d="M${k * 1.4} ${k * 1.4}L${n.w - k * 1.4} ${n.h - k * 1.4}M${n.w - k * 1.4} ${k * 1.4}L${k * 1.4} ${n.h - k * 1.4}" stroke="#1e293b" stroke-width="1.8"/>`; } });
KD.shape('uml.action', { mod: 'uml', name: N('Akcja', 'Action'), geo: 'round', w: 150, h: 54, text: N('Akcja', 'Action'), st: { fill: '#eff6ff', stroke: '#2563eb', r: 16 } });
KD.shape('uml.decision', { mod: 'uml', name: N('Decyzja / scalenie', 'Decision / merge'), geo: 'diamond', w: 44, h: 44, noText: true, keepRatio: true, st: { fill: '#fef3c7', stroke: '#d97706' } });
KD.shape('uml.fork', { mod: 'uml', name: N('Rozwidlenie / złączenie', 'Fork / join'), geo: 'rect', w: 140, h: 8, noText: true, gloss: false, minH: 4, st: { fill: '#1e293b', stroke: '#1e293b', shadow: false } });
KD.shape('uml.send', { mod: 'uml', name: N('Wysłanie sygnału', 'Send signal'), geo: 'pentR', w: 140, h: 50, text: N('Wyślij', 'Send'), st: { fill: '#fdf2f8', stroke: '#db2777' } });
KD.shape('uml.recv', { mod: 'uml', name: N('Odbiór sygnału', 'Accept signal'), geo: 'notchL', w: 140, h: 50, text: N('Odbierz', 'Accept'), st: { fill: '#fdf2f8', stroke: '#db2777' } });
KD.shape('uml.objnode', { mod: 'uml', name: N('Węzeł obiektu', 'Object node'), geo: 'rect', w: 120, h: 44, text: N('Zamówienie', 'Order'), st: { fill: '#fff', stroke: '#475569' } });
KD.shape('uml.lane', {
  mod: 'uml', name: N('Tor (swimlane)', 'Swimlane'), container: true, w: 240, h: 420, geo: 'rect', text: N('Klient', 'Customer'),
  st: { fill: '#f8fafc', stroke: '#94a3b8', shadow: false, bold: true, valign: 't' }, gloss: false,
  extra: (n, st) => `<path d="M0 30H${n.w}" stroke="${st.stroke}" stroke-width="1.2"/><rect x="0.6" y="0.6" width="${n.w - 1.2}" height="29.4" fill="#e2e8f0" opacity="0.7"/>`,
  textBox: n => ({ x: 6, y: 5, w: n.w - 12, h: 22 }),
});
KD.shape('uml.state', {
  mod: 'uml', name: N('Stan', 'State'), geo: 'round', w: 150, h: 70, text: N('Oczekuje', 'Waiting'), data: () => ({ body: '' }),
  st: { fill: '#ecfdf5', stroke: '#059669', r: 14, valign: 't', bold: true },
  extra: (n, st) => n.d.body ? `<line x1="0" y1="28" x2="${n.w}" y2="28" stroke="${st.stroke}"/>` + KD.textBlock(n.d.body, { x: 8, y: 32, w: n.w - 16, h: n.h - 36 }, { ...st, bold: false, align: 'l', valign: 't', fs: 11.5 }) : '',
  textBox: n => (n.d.body ? { x: 6, y: 5, w: n.w - 12, h: 20 } : { x: 6, y: 4, w: n.w - 12, h: n.h - 8 }),
});
KD.shape('uml.choice', { mod: 'uml', name: N('Wybór', 'Choice'), geo: 'diamond', w: 36, h: 36, noText: true, keepRatio: true, st: { fill: '#fff', stroke: '#059669' } });
KD.shape('uml.composite', {
  mod: 'uml', name: N('Stan złożony', 'Composite state'), container: true, geo: 'round', w: 320, h: 220, text: N('Stan złożony', 'Composite'),
  st: { fill: '#f0fdf4', stroke: '#059669', r: 16, shadow: false, valign: 't', bold: true }, gloss: false,
  extra: (n, st) => `<line x1="0" y1="28" x2="${n.w}" y2="28" stroke="${st.stroke}"/>`, textBox: n => ({ x: 8, y: 5, w: n.w - 16, h: 20 }),
});

/* ---------- komponenty i wdrożenie ---------- */
KD.shape('uml.component', {
  mod: 'uml', name: N('Komponent', 'Component'), geo: 'rect', w: 170, h: 70, text: N('«component»\nSerwis', '«component»\nService'), st: { fill: '#eff6ff', stroke: '#1d4ed8', r: 4 },
  extra: (n, st) => `<g transform="translate(${n.w - 26},8)"><rect width="16" height="20" fill="#fff" stroke="${st.stroke}"/><rect x="-4" y="4" width="8" height="4" fill="#fff" stroke="${st.stroke}"/><rect x="-4" y="12" width="8" height="4" fill="#fff" stroke="${st.stroke}"/></g>`,
});
KD.shape('uml.iface', { mod: 'uml', name: N('Interfejs (lizak)', 'Interface (lollipop)'), geo: 'ellipse', w: 22, h: 22, keepRatio: true, text: 'IApi', gloss: false, st: { fill: '#fff', stroke: '#1d4ed8', fs: 11 },
  textBox: n => ({ x: -40, y: n.h + 2, w: n.w + 80, h: 16 }), outer: n => ({ x: n.x - 30, y: n.y, w: n.w + 60, h: n.h + 20 }) });
KD.shape('uml.node', { mod: 'uml', name: N('Węzeł (urządzenie)', 'Node (device)'), geo: 'cube', w: 170, h: 90, text: N('«device»\nSerwer', '«device»\nServer'), st: { fill: '#f1f5f9', stroke: '#334155' } });
KD.shape('uml.artifact', { mod: 'uml', name: N('Artefakt', 'Artifact'), geo: 'note', w: 140, h: 60, text: N('«artifact»\napp.jar', '«artifact»\napp.jar'), st: { fill: '#fff', stroke: '#475569' } });
KD.shape('uml.db', { mod: 'uml', name: N('Baza danych', 'Database'), geo: 'cyl', w: 90, h: 90, text: N('Baza', 'DB'), st: { fill: '#f1f5f9', stroke: '#475569' } });

/* ---------- połączenia ---------- */
const UM = (pl, en) => () => t(pl, en);
KD.edgeType('uml.assoc', { mod: 'uml', name: UM('Asocjacja', 'Association'), s: 'none', e: 'none' });
KD.edgeType('uml.dirassoc', { mod: 'uml', name: UM('Asocjacja skierowana', 'Directed association'), s: 'none', e: 'open' });
KD.edgeType('uml.inherit', { mod: 'uml', name: UM('Dziedziczenie (generalizacja)', 'Inheritance (generalization)'), s: 'none', e: 'tri' });
KD.edgeType('uml.realize', { mod: 'uml', name: UM('Realizacja (implementuje)', 'Realization (implements)'), s: 'none', e: 'tri', dash: true });
KD.edgeType('uml.depend', { mod: 'uml', name: UM('Zależność', 'Dependency'), s: 'none', e: 'open', dash: true });
KD.edgeType('uml.aggr', { mod: 'uml', name: UM('Agregacja (całość ◇ część)', 'Aggregation (whole ◇ part)'), s: 'dia', e: 'none' });
KD.edgeType('uml.comp', { mod: 'uml', name: UM('Kompozycja (całość ◆ część)', 'Composition (whole ◆ part)'), s: 'diaF', e: 'none' });
KD.edgeType('uml.include', { mod: 'uml', name: UM('«include»', '«include»'), s: 'none', e: 'open', dash: true, text: '«include»' });
KD.edgeType('uml.extend', { mod: 'uml', name: UM('«extend»', '«extend»'), s: 'none', e: 'open', dash: true, text: '«extend»' });
KD.edgeType('uml.flow', { mod: 'uml', name: UM('Przepływ / przejście', 'Flow / transition'), s: 'none', e: 'arrow' });
KD.edgeType('uml.anchor', { mod: 'uml', name: UM('Dowiązanie notatki', 'Note anchor'), s: 'none', e: 'none', dash: true, st: { stroke: '#94a3b8' } });
function msgRoute(e, A, B) {
  const SA = KD.SH[A.type] || {}, SB = KD.SH[B.type] || {}; if (!SA.lifeline && !SB.lifeline && A.type !== 'uml.activation' && B.type !== 'uml.activation') return null;
  const y = A.y + num(e.d.y, 70);
  const cx = n => n.type === 'uml.activation' ? (n.x + n.w / 2) : n.x + n.w / 2;
  if (A === B) { const x = cx(A) + (A.type === 'uml.activation' ? A.w / 2 : 0); return { pts: [{ x, y }, { x: x + 40, y }, { x: x + 40, y: y + 24 }, { x, y: y + 24 }], mode: 'orth' }; }
  let xa = cx(A), xb = cx(B); const dir = Math.sign(xb - xa) || 1;
  if (A.type === 'uml.activation') xa += dir * A.w / 2; if (B.type === 'uml.activation') xb -= dir * B.w / 2;
  if (e.type === 'uml.create' && !SB.lifeline === false) xb = dir > 0 ? B.x : B.x + B.w;
  return { pts: [{ x: xa, y }, { x: xb, y }], mode: 'straight' };
}
KD.edgeType('uml.msg', { mod: 'uml', name: UM('Komunikat synchroniczny', 'Synchronous message'), s: 'none', e: 'arrowS', custom: msgRoute, seq: true, text: N('wywołanie()', 'call()') });
KD.edgeType('uml.async', { mod: 'uml', name: UM('Komunikat asynchroniczny', 'Asynchronous message'), s: 'none', e: 'open', custom: msgRoute, seq: true, text: N('sygnał', 'signal') });
KD.edgeType('uml.reply', { mod: 'uml', name: UM('Odpowiedź (return)', 'Reply (return)'), s: 'none', e: 'open', dash: true, custom: msgRoute, seq: true, text: N('wynik', 'result') });
KD.edgeType('uml.create', { mod: 'uml', name: UM('Utworzenie «create»', 'Create «create»'), s: 'none', e: 'open', dash: true, custom: msgRoute, seq: true, text: '«create»' });
const CLASSY = ['uml.class', 'uml.abstract', 'uml.interface', 'uml.enum', 'uml.object'];
function edgeFor(A, B) {
  const a = A.type, b = B.type;
  if (a === 'g.note' || b === 'g.note') return 'uml.anchor';
  if ((KD.SH[a] || {}).lifeline || (KD.SH[b] || {}).lifeline || a === 'uml.activation' || b === 'uml.activation') return 'uml.msg';
  if (CLASSY.includes(a) && CLASSY.includes(b)) return b === 'uml.interface' && a !== 'uml.interface' ? 'uml.realize' : 'uml.assoc';
  if (a === 'uml.actor' || b === 'uml.actor') return a === 'uml.actor' && b === 'uml.actor' ? 'uml.inherit' : 'uml.assoc';
  if (a === 'uml.usecase' && b === 'uml.usecase') return 'uml.include';
  if (['uml.component', 'uml.node', 'uml.artifact', 'uml.db', 'uml.iface'].includes(a)) return 'uml.depend';
  return 'uml.flow';
}
function onConnect(e, pg, drop) {
  if (KD.ET[e.type] && KD.ET[e.type].seq) { const A = KD.node(e.s.n, pg); e.d.y = Math.max(52, Math.round(((drop && drop.y != null ? drop.y : A.y + 80) - A.y) / 10) * 10); e.s.p = null; e.t.p = null; }
  if (e.type === 'uml.flow') { const A = KD.node(e.s.n, pg); if (A && (A.type === 'uml.decision' || A.type === 'uml.choice')) { const k = pg.edges.filter(x => x.s.n === A.id && x !== e).length; e.text = k === 0 ? '[tak]' : k === 1 ? '[nie]' : ''; if (KD.lang === 'en') e.text = k === 0 ? '[yes]' : k === 1 ? '[no]' : ''; } }
}
function quickEdge(e, pg) {
  const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg); if (!A || !B) return null;
  if (CLASSY.includes(A.type) && CLASSY.includes(B.type)) return ['uml.assoc', 'uml.dirassoc', 'uml.inherit', 'uml.realize', 'uml.depend', 'uml.aggr', 'uml.comp'];
  if (KD.ET[e.type] && KD.ET[e.type].seq) return MSG;
  if (A.type === 'uml.usecase' && B.type === 'uml.usecase') return ['uml.include', 'uml.extend', 'uml.inherit'];
  if (A.type === 'uml.actor' || B.type === 'uml.actor') return ['uml.assoc', 'uml.dirassoc', 'uml.inherit'];
  return null;
}

/* ---------- parsowanie składowych ---------- */
const VIS = { '+': 'public', '-': 'private', '#': 'protected', '~': 'internal' };
function parseMember(l, isOp) {
  let s = String(l).trim(); const st = /\{static\}/i.test(s), ab = /\{abstract\}/i.test(s); s = s.replace(/\{(static|abstract)\}/gi, '').trim();
  let vis = 'public'; if (VIS[s[0]]) { vis = VIS[s[0]]; s = s.slice(1).trim(); }
  if (isOp || /\(/.test(s)) {
    const m = /^([\w$]+)\s*\(([^)]*)\)\s*(?::\s*(.+))?$/.exec(s); if (!m) return { kind: 'op', vis, name: s.replace(/\W+/g, '_') || 'metoda', params: [], ret: 'void', st, ab };
    const params = m[2].split(',').map(p => p.trim()).filter(Boolean).map(p => { const q = /^(?:(in|out|inout)\s+)?([\w$]+)\s*(?::\s*(.+))?$/.exec(p); return q ? { name: q[2], type: (q[3] || 'int').trim() } : { name: p.replace(/\W/g, ''), type: 'int' }; });
    return { kind: 'op', vis, name: m[1], params, ret: (m[3] || 'void').trim(), st, ab };
  }
  const m = /^([\w$]+)\s*(?::\s*([^=]+))?(?:=\s*(.+))?$/.exec(s);
  return { kind: 'attr', vis, name: m ? m[1] : s.replace(/\W+/g, '_'), type: m && m[2] ? m[2].trim() : 'int', def: m && m[3] ? m[3].trim() : '', st, ab };
}
KD.umlParseMember = parseMember;
/** model klas ze strony */
function classModel(pg) {
  const cls = pg.nodes.filter(n => CLASSY.includes(n.type) && n.type !== 'uml.object').map(n => ({
    id: n.id, name: String(n.text).replace(/\s+/g, ''), kind: n.type === 'uml.interface' || /interface/i.test(n.d.stereo) ? 'interface' : n.type === 'uml.enum' || /enum/i.test(n.d.stereo) ? 'enum' : 'class',
    abstract: !!n.d.abstract, attrs: (n.d.attrs || []).filter(Boolean).map(l => parseMember(l, false)), ops: (n.d.ops || []).filter(Boolean).map(l => parseMember(l, true)), lits: n.type === 'uml.enum' || /enum/i.test(n.d.stereo) ? (n.d.attrs || []).map(l => String(l).trim()).filter(Boolean) : [],
    ext: [], impl: [], assoc: [],
  }));
  const by = id => cls.find(c => c.id === id);
  for (const e of pg.edges) {
    const A = by(e.s.n), B = by(e.t.n); if (!A || !B) continue;
    if (e.type === 'uml.inherit') (B.kind === 'interface' && A.kind !== 'interface' ? A.impl : A.ext).push(B.name);
    if (e.type === 'uml.realize') A.impl.push(B.name);
    if (['uml.dirassoc', 'uml.aggr', 'uml.comp'].includes(e.type)) { const many = /\*|n|\.\.[2-9]|\.\.\*/i.test(e.tl || ''); A.assoc.push({ name: (e.text || B.name).replace(/\W/g, '') , type: B.name, many }); }
  }
  for (const c of cls) if (c.kind === 'enum') { c.attrs = []; }
  // najpierw klasy bazowe i interfejsy (ważne w Pythonie, C++ i PHP)
  const out = [], seen = new Set(); const visit = c => { if (seen.has(c.name)) return; seen.add(c.name); for (const b of c.ext.concat(c.impl)) { const d = cls.find(x => x.name === b); if (d) visit(d); } out.push(c); };
  cls.forEach(visit); return out;
}
KD.umlClassModel = classModel;

/* ---------- generowanie kodu ---------- */
const TYPEMAP = {
  cs: { string: 'string', int: 'int', bool: 'bool', boolean: 'bool', double: 'double', float: 'float', void: 'void', date: 'DateTime', char: 'char', long: 'long' },
  java: { string: 'String', int: 'int', bool: 'boolean', boolean: 'boolean', double: 'double', float: 'float', void: 'void', date: 'LocalDate', char: 'char', long: 'long' },
  py: { string: 'str', int: 'int', bool: 'bool', boolean: 'bool', double: 'float', float: 'float', void: 'None', date: 'date', char: 'str', long: 'int' },
  cpp: { string: 'std::string', int: 'int', bool: 'bool', boolean: 'bool', double: 'double', float: 'float', void: 'void', date: 'std::string', char: 'char', long: 'long' },
  ts: { string: 'string', int: 'number', bool: 'boolean', boolean: 'boolean', double: 'number', float: 'number', void: 'void', date: 'Date', char: 'string', long: 'number' },
  php: { string: 'string', int: 'int', bool: 'bool', boolean: 'bool', double: 'float', float: 'float', void: 'void', date: '\\DateTime', char: 'string', long: 'int' },
};
const mapT = (ty, L) => { const k = String(ty || '').trim(); const m = /^(List|Lista|ArrayList|Set)<(.+)>$/i.exec(k) || /^(.+)\[\]$/.exec(k) && [null, 'List', k.slice(0, -2)]; if (m) { const inner = mapT(m[2], L); return L === 'cs' ? `List<${inner}>` : L === 'java' ? `List<${inner === 'int' ? 'Integer' : inner === 'double' ? 'Double' : inner === 'boolean' ? 'Boolean' : inner}>` : L === 'py' ? `list[${inner}]` : L === 'cpp' ? `std::vector<${inner}>` : L === 'ts' ? `${inner}[]` : 'array'; } return (own(TYPEMAP[L], k.toLowerCase()) && TYPEMAP[L][k.toLowerCase()]) || k || (L === 'py' ? 'object' : 'int'); };
const defVal = (ty, L) => { const x = mapT(ty, L); if (/int|long|double|float|number/.test(x)) return '0'; if (/bool/.test(x)) return L === 'py' ? 'False' : 'false'; if (/^(string|String|str|std::string)$/.test(x)) return '""'; return L === 'py' ? 'None' : L === 'cpp' ? '{}' : 'null'; };
function genCode(pg, L) {
  const cls = classModel(pg); const out = [];
  const head = { cs: 'using System;\nusing System.Collections.Generic;\n', java: 'import java.util.*;\n', py: 'from __future__ import annotations\nfrom abc import ABC, abstractmethod\n', cpp: '#include <string>\n#include <vector>\n', ts: '', php: '<?php\n' }[L];
  if (head) out.push(head);
  for (const c of cls) {
    const vis = v => (L === 'cpp' ? v : v === 'internal' ? (L === 'cs' ? 'internal' : L === 'java' ? '' : 'public') : v);
    if (c.kind === 'enum') {
      const lits = c.lits.map(l => l.replace(/\W/g, '_'));
      out.push(L === 'cs' ? `public enum ${c.name}\n{\n    ${lits.join(',\n    ')}\n}` : L === 'java' ? `public enum ${c.name} {\n    ${lits.join(',\n    ')}\n}` : L === 'py' ? `from enum import Enum\n\nclass ${c.name}(Enum):\n${lits.map((l, i) => `    ${l} = ${i + 1}`).join('\n') || '    pass'}` : L === 'cpp' ? `enum class ${c.name} {\n    ${lits.join(',\n    ')}\n};` : L === 'ts' ? `export enum ${c.name} {\n    ${lits.join(',\n    ')}\n}` : `enum ${c.name} {\n${lits.map(l => `    case ${l};`).join('\n')}\n}`);
      continue;
    }
    const iface = c.kind === 'interface';
    const fields = c.attrs.map(a => ({ ...a })).concat(c.assoc.map(a => ({ vis: 'private', name: a.name.charAt(0).toLowerCase() + a.name.slice(1) + (a.many ? (L === 'py' ? '' : '') : ''), type: a.many ? `List<${a.type}>` : a.type, def: '', st: false })));
    if (L === 'cs' || L === 'java') {
      const ext = L === 'cs' ? (c.ext.concat(c.impl).length ? ' : ' + c.ext.concat(c.impl).join(', ') : '') : (c.ext.length ? ` extends ${c.ext.join(', ')}` : '') + (c.impl.length ? ` ${iface ? 'extends' : 'implements'} ${c.impl.join(', ')}` : '');
      const B = [`public ${iface ? 'interface' : (c.abstract ? 'abstract class' : 'class')} ${c.name}${ext}${L === 'cs' ? '\n{' : ' {'}`];
      for (const f of iface ? [] : fields) B.push(`    ${[vis(f.vis), f.st ? 'static' : ''].filter(Boolean).join(' ')} ${mapT(f.type, L)} ${f.name}${f.def ? ' = ' + f.def : ''};`);
      if (fields.length && c.ops.length && !iface) B.push('');
      for (const o of c.ops) {
        const ps = o.params.map(p => `${mapT(p.type, L)} ${p.name}`).join(', '); const rt = mapT(o.ret, L);
        if (iface) { B.push(`    ${L === 'cs' ? '' : ''}${rt} ${o.name}(${ps});`); continue; }
        const mods = [vis(o.vis), o.st ? 'static' : '', o.ab ? 'abstract' : ''].filter(Boolean).join(' ');
        if (o.ab) { B.push(`    ${mods} ${rt} ${o.name}(${ps});`); continue; }
        const body = rt === 'void' ? '' : L === 'cs' ? '        throw new NotImplementedException();\n' : `        // TODO\n        return ${defVal(o.ret, L)};\n`;
        B.push(L === 'cs' ? `    ${mods} ${rt} ${o.name}(${ps})\n    {\n${body}    }` : `    ${mods} ${rt} ${o.name}(${ps}) {\n${body}    }`);
      }
      B.push('}'); out.push(B.join('\n')); continue;
    }
    if (L === 'py') {
      const bases = c.ext.concat(c.impl).concat(iface || c.abstract ? ['ABC'] : []);
      const B = [`class ${c.name}${bases.length ? '(' + bases.join(', ') + ')' : ''}:`];
      const inst = fields.filter(f => !f.st), stat = fields.filter(f => f.st);
      for (const f of stat) B.push(`    ${f.name}: ${mapT(f.type, L)} = ${f.def || defVal(f.type, L)}`);
      if (inst.length && !iface) { B.push('    def __init__(self) -> None:'); for (const f of inst) B.push(`        self.${f.vis === 'private' ? '_' : ''}${f.name}: ${mapT(f.type, L)} = ${f.def || defVal(f.type, L)}`); }
      for (const o of c.ops) { if (iface || o.ab) B.push('    @abstractmethod'); if (o.st) B.push('    @staticmethod'); B.push(`    def ${o.vis === 'private' ? '_' : ''}${o.name}(${[o.st ? '' : 'self'].concat(o.params.map(p => `${p.name}: ${mapT(p.type, L)}`)).filter(Boolean).join(', ')}) -> ${mapT(o.ret, L)}:`, '        pass'); }
      if (B.length === 1) B.push('    pass');
      out.push(B.join('\n')); continue;
    }
    if (L === 'cpp') {
      const bases = c.ext.concat(c.impl);
      const B = [`class ${c.name}${bases.length ? ' : ' + bases.map(b => 'public ' + b).join(', ') : ''} {`];
      for (const v of ['private', 'protected', 'public']) {
        const fs = iface ? [] : fields.filter(f => (f.vis === 'internal' ? 'public' : f.vis) === v), os = c.ops.filter(o => (o.vis === 'internal' ? 'public' : o.vis) === v);
        if (!fs.length && !os.length && !(v === 'public' && (iface || c.abstract))) continue;
        B.push(`${v}:`);
        for (const f of fs) B.push(`    ${f.st ? 'static ' : ''}${mapT(f.type, L)} ${f.name}${f.def ? ' = ' + f.def : ''};`);
        for (const o of os) B.push(`    ${o.st ? 'static ' : (iface || o.ab) ? 'virtual ' : ''}${mapT(o.ret, L)} ${o.name}(${o.params.map(p => `${mapT(p.type, L)} ${p.name}`).join(', ')})${iface || o.ab ? ' = 0' : ''};`);
        if (v === 'public' && (iface || c.abstract)) B.push(`    virtual ~${c.name}() = default;`);
      }
      B.push('};'); out.push(B.join('\n')); continue;
    }
    if (L === 'ts') {
      const B = [`export ${iface ? 'interface' : (c.abstract ? 'abstract class' : 'class')} ${c.name}${c.ext.length ? ' extends ' + c.ext.join(', ') : ''}${c.impl.length ? (iface ? ' extends ' : ' implements ') + c.impl.join(', ') : ''} {`];
      for (const f of fields) B.push(`    ${iface ? '' : (f.vis === 'internal' ? 'public' : f.vis) + ' '}${f.st ? 'static ' : ''}${f.name}: ${mapT(f.type, L)}${!iface ? ' = ' + (f.def || defVal(f.type, L)) : ''};`);
      for (const o of c.ops) { const sig = `${o.name}(${o.params.map(p => `${p.name}: ${mapT(p.type, L)}`).join(', ')}): ${mapT(o.ret, L)}`; B.push(iface ? `    ${sig};` : o.ab ? `    ${o.vis} abstract ${sig};` : `    ${o.vis === 'internal' ? 'public' : o.vis} ${o.st ? 'static ' : ''}${sig} {\n        throw new Error('TODO');\n    }`); }
      B.push('}'); out.push(B.join('\n')); continue;
    }
    if (L === 'php') {
      const B = [`${iface ? 'interface' : (c.abstract ? 'abstract class' : 'class')} ${c.name}${c.ext.length ? ' extends ' + c.ext.join(', ') : ''}${c.impl.length ? (iface ? ' extends ' : ' implements ') + c.impl.join(', ') : ''}\n{`];
      for (const f of iface ? [] : fields) B.push(`    ${f.vis === 'internal' ? 'public' : f.vis} ${f.st ? 'static ' : ''}${/List</.test(f.type) ? 'array' : mapT(f.type, L)} $${f.name}${f.def ? ' = ' + f.def : ''};`);
      for (const o of c.ops) { const rt = mapT(o.ret, L); const sig = `${o.vis === 'internal' ? 'public' : o.vis} ${o.st ? 'static ' : ''}function ${o.name}(${o.params.map(p => `${mapT(p.type, L)} $${p.name}`).join(', ')}): ${rt}`; B.push(iface ? `    ${sig};` : o.ab ? `    abstract ${sig};` : `    ${sig}\n    {\n        ${rt === 'void' ? '' : '// TODO\n        throw new \\Exception(\'TODO\');'}\n    }`); }
      B.push('}'); out.push(B.join('\n')); continue;
    }
  }
  if (cls.length === 0) out.push((L === 'py' ? '# ' : '// ') + t('Brak klas na tej stronie – dodaj klasy z palety UML.', 'No classes on this page – add classes from the UML palette.'));
  return out.join('\n\n') + '\n';
}
KD.umlCode = genCode;
const LANGS = { cs: 'C#', java: 'Java', py: 'Python', cpp: 'C++', ts: 'TypeScript', php: 'PHP' };
const LEXT = { cs: '.cs', java: '.java', py: '.py', cpp: '.hpp', ts: '.ts', php: '.php' };

/* ---------- PlantUML ---------- */
const nm = s => String(s || '').replace(/[^\w]/g, '_') || 'X';
function toPlantUML(pg) {
  const L = ['@startuml']; const byId = id => KD.node(id, pg); const lab = s => one(s).replace(/"/g, "'");
  const hasSeq = pg.nodes.some(n => (KD.SH[n.type] || {}).lifeline);
  if (hasSeq) {
    for (const n of pg.nodes.filter(n => (KD.SH[n.type] || {}).lifeline).sort((a, b) => a.x - b.x)) L.push(`${n.type === 'uml.actorline' ? 'actor' : 'participant'} "${lab(n.text)}" as ${nm(n.id)}`);
    const msgs = pg.edges.filter(e => (KD.ET[e.type] || {}).seq).sort((a, b) => (byId(a.s.n).y + (a.d.y || 0)) - (byId(b.s.n).y + (b.d.y || 0)));
    const lifeOf = n => (KD.SH[n.type] || {}).lifeline ? n : pg.nodes.find(l => (KD.SH[l.type] || {}).lifeline && n.x + n.w / 2 > l.x && n.x + n.w / 2 < l.x + l.w) || n;
    for (const e of msgs) { const a = lifeOf(byId(e.s.n)), b = lifeOf(byId(e.t.n)); L.push(`${nm(a.id)} ${{ 'uml.msg': '->', 'uml.async': '->>', 'uml.reply': '-->', 'uml.create': '-->' }[e.type]} ${nm(b.id)} : ${one(e.text)}`); }
    L.push('@enduml'); return L.join('\n') + '\n';
  }
  for (const n of pg.nodes) {
    const id = nm(n.id), lbl = lab(n.text);
    if (CLASSY.includes(n.type)) {
      const kw = n.type === 'uml.interface' ? 'interface' : n.type === 'uml.enum' ? 'enum' : n.type === 'uml.object' ? 'object' : n.d.abstract ? 'abstract class' : 'class';
      L.push(`${kw} "${lbl}" as ${id}${n.d.stereo && !/interface|enum/.test(n.d.stereo) ? ` <<${lab(n.d.stereo)}>>` : ''} {`); (n.d.attrs || []).forEach(a => L.push('  ' + one(a))); (n.d.ops || []).forEach(o => L.push('  ' + one(o))); L.push('}');
    } else if (n.type === 'uml.actor') L.push(`actor "${lbl}" as ${id}`);
    else if (n.type === 'uml.usecase') L.push(`usecase "${lbl}" as ${id}`);
    else if (n.type === 'uml.component') L.push(`component "${lbl.replace(/«component»\s*/, '')}" as ${id}`);
    else if (n.type === 'uml.node') L.push(`node "${lbl.replace(/«device»\s*/, '')}" as ${id}`);
    else if (n.type === 'uml.db') L.push(`database "${lbl}" as ${id}`);
    else if (n.type === 'uml.artifact') L.push(`artifact "${lbl.replace(/«artifact»\s*/, '')}" as ${id}`);
    else if (n.type === 'uml.iface') L.push(`interface "${lbl}" as ${id}`);
    else if (n.type === 'uml.state') L.push(`state "${lbl}" as ${id}`);
    else if (n.type === 'g.note') L.push(`note "${lbl}" as ${id}`);
    else if (['uml.start', 'uml.end', 'uml.flowfinal', 'uml.decision', 'uml.choice', 'uml.fork'].includes(n.type)) L.push(`rectangle " " as ${id}`);
    else if (!(KD.SH[n.type] || {}).container) L.push(`rectangle "${lbl}" as ${id}`);
  }
  const OP = { 'uml.assoc': '--', 'uml.dirassoc': '-->', 'uml.inherit': '--|>', 'uml.realize': '..|>', 'uml.depend': '..>', 'uml.aggr': 'o--', 'uml.comp': '*--', 'uml.include': '..>', 'uml.extend': '..>', 'uml.flow': '-->', 'uml.anchor': '..' };
  for (const e of pg.edges) { const op = OP[e.type] || '-->'; L.push(`${nm(e.s.n)}${e.sl ? ` "${lab(e.sl)}"` : ''} ${op}${e.tl ? ` "${lab(e.tl)}"` : ''} ${nm(e.t.n)}${e.text ? ' : ' + one(e.text).replace(/[«»]/g, m => (m === '«' ? '<<' : '>>')) : ''}`); }
  L.push('@enduml'); return L.join('\n') + '\n';
}
function parsePlantUML(src) {
  const pg = KD.newPage('uml', 'UML'); const ids = Object.create(null); let cur = null; const lines = String(src).split('\n');
  const get = (name, type, lbl) => { const k = name; if (!ids[k]) { const n = KD.newNode(type, 0, 0, { text: lbl || name }); if (CLASSY.includes(type)) { n.d.attrs = []; n.d.ops = []; } ids[k] = n; pg.nodes.push(n); } return ids[k]; };
  const isSeq = /^\s*(participant|actor\s+\S+\s*$)|->>|^\s*\S+\s*-+>>?\s*\S+\s*:/m.test(src) && !/class\s|usecase|\(/.test(src);
  let order = 0;
  for (let l of lines) {
    l = l.trim(); if (!l || /^@|^'|^skinparam|^hide|^title|^left|^top/i.test(l)) continue;
    let m;
    if (cur) { if (l === '}') { cur = null; continue; } if (/^(--|==|\.\.)/.test(l)) continue; (/\(/.test(l) ? cur.d.ops : cur.d.attrs).push(l.replace(/^\s*/, '')); continue; }
    if ((m = /^(abstract\s+class|abstract|class|interface|enum|object|entity)\s+"?([^"{<]+?)"?(?:\s+as\s+(\w+))?\s*(<<.+>>)?\s*(\{)?\s*$/i.exec(l))) {
      const kind = m[1].toLowerCase(); const type = kind === 'interface' ? 'uml.interface' : kind === 'enum' ? 'uml.enum' : kind === 'object' ? 'uml.object' : 'uml.class';
      const n = get(m[3] || m[2].trim(), type, m[2].trim()); if (/abstract/.test(kind)) n.d.abstract = true; if (m[4]) n.d.stereo = m[4].replace(/[<>]/g, ''); if (type === 'uml.interface') n.d.stereo = 'interface'; if (type === 'uml.enum') n.d.stereo = 'enumeration'; if (m[5]) cur = n; continue;
    }
    if ((m = /^(participant|actor|boundary|control|entity|database)\s+"?([^"]+?)"?(?:\s+as\s+(\w+))?$/i.exec(l)) && (isSeq || m[1] === 'participant')) { get(m[3] || m[2], m[1] === 'actor' ? 'uml.actorline' : 'uml.lifeline', m[2]); continue; }
    if ((m = /^actor\s+"?([^"]+?)"?(?:\s+as\s+(\w+))?$/i.exec(l)) || (m = /^:([^:]+):(?:\s+as\s+(\w+))?$/.exec(l))) { get(m[2] || m[1], 'uml.actor', m[1]); continue; }
    if ((m = /^usecase\s+"?\(?([^")]+)\)?"?(?:\s+as\s+(\w+))?$/i.exec(l)) || (m = /^\(([^)]+)\)(?:\s+as\s+(\w+))?$/.exec(l))) { get(m[2] || m[1], 'uml.usecase', m[1]); continue; }
    if ((m = /^(component|node|database|artifact|rectangle|state)\s+"?([^"]+?)"?(?:\s+as\s+(\w+))?\s*$/i.exec(l))) { get(m[3] || m[2], { component: 'uml.component', node: 'uml.node', database: 'uml.db', artifact: 'uml.artifact', rectangle: 'g.rect', state: 'uml.state' }[m[1].toLowerCase()], m[2]); continue; }
    if ((m = /^"?([\w ()]+?)"?\s*(?:"([^"]*)")?\s*(<\|--|--\|>|<\|\.\.|\.\.\|>|\*--|--\*|o--|--o|-->|<--|\.\.>|<\.\.|--|\.\.|->>|->|-->>)\s*(?:"([^"]*)")?\s*"?([\w ()]+?)"?\s*(?::\s*(.*))?$/.exec(l))) {
      let [, a, sl, op, tl, b, lbl] = m; a = a.trim().replace(/^\(|\)$/g, ''); b = b.trim().replace(/^\(|\)$/g, '');
      const typeOf = x => (isSeq ? 'uml.lifeline' : /^\(/.test(x) ? 'uml.usecase' : 'uml.class');
      let A = ids[a] || get(a, typeOf(a)), B = ids[b] || get(b, typeOf(b));
      let type = { '--': 'uml.assoc', '-->': 'uml.dirassoc', '..>': 'uml.depend', '..': 'uml.anchor', '*--': 'uml.comp', 'o--': 'uml.aggr', '--|>': 'uml.inherit', '..|>': 'uml.realize' }[op];
      if (op === '<|--') { type = 'uml.inherit';[A, B] = [B, A]; } else if (op === '<|..') { type = 'uml.realize';[A, B] = [B, A]; } else if (op === '<--') { type = 'uml.dirassoc';[A, B] = [B, A]; } else if (op === '<..') { type = 'uml.depend';[A, B] = [B, A]; } else if (op === '--*') { type = 'uml.comp';[A, B] = [B, A]; } else if (op === '--o') { type = 'uml.aggr';[A, B] = [B, A]; }
      if (isSeq) type = op === '->>' ? 'uml.async' : /^--/.test(op) ? 'uml.reply' : 'uml.msg';
      if (/<<include>>/.test(lbl || '')) type = 'uml.include'; if (/<<extend>>/.test(lbl || '')) type = 'uml.extend';
      const e = KD.newEdge(type, A.id, B.id, { text: (lbl || '').replace(/<</g, '«').replace(/>>/g, '»'), sl: sl || '', tl: tl || '' }); if (isSeq) e.d.y = 70 + (order++) * 40; pg.edges.push(e);
    }
  }
  if (!pg.nodes.length) throw new Error('PlantUML?');
  pg.nodes.forEach(n => { const S = KD.SH[n.type]; if (S.auto) { n.w = 0; S.auto(n); } });
  if (isSeq) { pg.nodes.forEach((n, i) => { n.x = 40 + i * 170; n.y = 30; n.h = Math.max(340, 120 + order * 40); }); } else KD.autoLayout(pg, { dir: 'TB', gapX: 60, gapY: 70 });
  return pg;
}

/* ---------- Mermaid ---------- */
function toMermaid(pg) {
  const seq = pg.nodes.some(n => (KD.SH[n.type] || {}).lifeline);
  if (seq) {
    const L = ['sequenceDiagram']; const lifeOf = n => (KD.SH[n.type] || {}).lifeline ? n : pg.nodes.find(l => (KD.SH[l.type] || {}).lifeline && n.x + n.w / 2 > l.x && n.x + n.w / 2 < l.x + l.w) || n;
    pg.nodes.filter(n => (KD.SH[n.type] || {}).lifeline).sort((a, b) => a.x - b.x).forEach(n => L.push(`  ${n.type === 'uml.actorline' ? 'actor' : 'participant'} ${nm(n.id)} as ${one(n.text)}`));
    pg.edges.filter(e => (KD.ET[e.type] || {}).seq).sort((a, b) => (KD.node(a.s.n, pg).y + (a.d.y || 0)) - (KD.node(b.s.n, pg).y + (b.d.y || 0))).forEach(e => L.push(`  ${nm(lifeOf(KD.node(e.s.n, pg)).id)}${{ 'uml.msg': '->>', 'uml.async': '-)', 'uml.reply': '-->>', 'uml.create': '-->>' }[e.type]}${nm(lifeOf(KD.node(e.t.n, pg)).id)}: ${one(e.text) || ' '}`));
    return L.join('\n') + '\n';
  }
  if (!pg.nodes.some(n => CLASSY.includes(n.type))) return null; // ogólny flowchart
  const L = ['classDiagram'];
  for (const n of pg.nodes.filter(n => CLASSY.includes(n.type))) { L.push(`  class ${nm(n.text)} {`); if (n.type === 'uml.interface') L.push('    <<interface>>'); else if (n.type === 'uml.enum') L.push('    <<enumeration>>'); else if (n.d.abstract) L.push('    <<abstract>>'); (n.d.attrs || []).concat(n.d.ops || []).forEach(m => L.push('    ' + one(m).replace(/\{static\}\s*/i, '').replace(/\{abstract\}\s*/i, '').replace(/\s*:\s*/g, ' ').replace(/^([+\-#~])\s*/, '$1'))); L.push('  }'); }
  const OP = { 'uml.assoc': '--', 'uml.dirassoc': '-->', 'uml.inherit': '--|>', 'uml.realize': '..|>', 'uml.depend': '..>', 'uml.aggr': 'o--', 'uml.comp': '*--', 'uml.anchor': '..' };
  for (const e of pg.edges) { const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg); if (!A || !B || !CLASSY.includes(A.type) || !CLASSY.includes(B.type)) continue; L.push(`  ${nm(A.text)}${e.sl ? ` "${one(e.sl).replace(/"/g, "'")}"` : ''} ${OP[e.type] || '--'}${e.tl ? ` "${one(e.tl).replace(/"/g, "'")}"` : ''} ${nm(B.text)}${e.text ? ' : ' + one(e.text) : ''}`); }
  return L.join('\n') + '\n';
}
function parseMermaidClass(src) {
  const pg = KD.newPage('uml', 'UML'); const ids = Object.create(null); let cur = null;
  const get = name => ids[name] || (ids[name] = (() => { const n = KD.newNode('uml.class', 0, 0, { text: name }); n.d.attrs = []; n.d.ops = []; pg.nodes.push(n); return n; })());
  for (let l of String(src).split('\n')) {
    l = l.replace(/%%.*$/, '').trim(); if (!l || /^classDiagram/.test(l)) continue; let m;
    if (cur) { if (l === '}') { cur = null; continue; } if ((m = /^<<(\w+)>>$/.exec(l))) { const k = m[1].toLowerCase(); if (k === 'interface') { cur.type = 'uml.interface'; cur.d.stereo = 'interface'; } else if (/enum/.test(k)) { cur.type = 'uml.enum'; cur.d.stereo = 'enumeration'; } else if (k === 'abstract') cur.d.abstract = true; continue; } const mm = /^([+\-#~]?)(.*)$/.exec(l); const body = mm[2].replace(/^(\w+(?:<[^>]+>)?)\s+(\w+)$/, '$2: $1'); (/\(/.test(l) ? cur.d.ops : cur.d.attrs).push(((mm[1] || '+') + ' ' + body).trim()); continue; }
    if ((m = /^class\s+([\w~<>]+)\s*(\{)?/.exec(l))) { cur = m[2] ? get(m[1]) : (get(m[1]), null); continue; }
    if ((m = /^(\w+)\s*(?:"([^"]*)")?\s*(<\|--|--\|>|\.\.\|>|<\|\.\.|\*--|--\*|o--|--o|-->|<--|\.\.>|<\.\.|--|\.\.)\s*(?:"([^"]*)")?\s*(\w+)\s*(?::\s*(.*))?$/.exec(l))) {
      let [, a, sl, op, tl, b, lbl] = m; let A = get(a), B = get(b);
      let type = { '--': 'uml.assoc', '-->': 'uml.dirassoc', '..>': 'uml.depend', '..': 'uml.anchor', '*--': 'uml.comp', 'o--': 'uml.aggr', '--|>': 'uml.inherit', '..|>': 'uml.realize' }[op];
      if (op === '<|--') { type = 'uml.inherit';[A, B] = [B, A]; } else if (op === '<|..') { type = 'uml.realize';[A, B] = [B, A]; } else if (op === '<--') { type = 'uml.dirassoc';[A, B] = [B, A]; } else if (op === '<..') { type = 'uml.depend';[A, B] = [B, A]; } else if (op === '--*') { type = 'uml.comp';[A, B] = [B, A]; } else if (op === '--o') { type = 'uml.aggr';[A, B] = [B, A]; }
      pg.edges.push(KD.newEdge(type, A.id, B.id, { text: lbl || '', sl: sl || '', tl: tl || '' }));
      continue;
    }
    if ((m = /^(\w+)\s*:\s*([+\-#~]?.+)$/.exec(l))) { const n = get(m[1]); (/\(/.test(m[2]) ? n.d.ops : n.d.attrs).push(m[2]); }
  }
  if (!pg.nodes.length) throw new Error('Mermaid classDiagram?');
  pg.nodes.forEach(n => { n.w = 0; KD.SH[n.type].auto(n); }); KD.autoLayout(pg, { dir: 'TB', gapX: 60, gapY: 80 });
  return pg;
}
function parseMermaidSeq(src) {
  const pg = KD.newPage('uml', t('Sekwencja', 'Sequence')); const ids = Object.create(null); let k = 0;
  const get = (id, lbl, actor) => ids[id] || (ids[id] = (() => { const n = KD.newNode(actor ? 'uml.actorline' : 'uml.lifeline', 0, 30, { text: lbl || id }); pg.nodes.push(n); return n; })());
  for (let l of String(src).split('\n')) {
    l = l.trim(); let m;
    if ((m = /^(participant|actor)\s+(\w+)(?:\s+as\s+(.+))?$/.exec(l))) { get(m[2], m[3], m[1] === 'actor'); continue; }
    if ((m = /^(\w+)\s*(->>|-->>|->|-->|-\)|--\)|-x|--x)\s*(\w+)\s*:\s*(.*)$/.exec(l))) { const A = get(m[1]), B = get(m[3]); const e = KD.newEdge(/^--/.test(m[2]) ? 'uml.reply' : /\)/.test(m[2]) ? 'uml.async' : 'uml.msg', A.id, B.id, { text: m[4] }); e.d.y = 70 + (k++) * 40; pg.edges.push(e); }
  }
  pg.nodes.forEach((n, i) => { n.x = 40 + i * 170; n.h = Math.max(340, 120 + k * 40); });
  if (!pg.nodes.length) throw new Error('sequenceDiagram?');
  return pg;
}

/* ---------- XMI ---------- */
function toXMI(pg) {
  const id = x => 'id_' + String(x).replace(/\W/g, '');
  const prim = { int: 'Integer', integer: 'Integer', string: 'String', bool: 'Boolean', boolean: 'Boolean', double: 'Real', float: 'Real' };
  const typeRef = ty => { const pk = String(ty || '').toLowerCase(), p = own(prim, pk) && prim[pk]; if (p) return `<type xmi:type="uml:PrimitiveType" href="http://www.omg.org/spec/UML/20131001/PrimitiveTypes.xmi#${p}"/>`; const c = pg.nodes.find(n => CLASSY.includes(n.type) && n.text.replace(/\s/g, '') === String(ty).trim()); return c ? '' : ''; };
  const typeAttr = ty => { const c = pg.nodes.find(n => CLASSY.includes(n.type) && n.text.replace(/\s/g, '') === String(ty).trim()); return c ? ` type="${id(c.id)}"` : ''; };
  const L = ['<?xml version="1.0" encoding="UTF-8"?>', '<xmi:XMI xmi:version="2.5" xmlns:xmi="http://www.omg.org/spec/XMI/20131001" xmlns:uml="http://www.omg.org/spec/UML/20131001">', `  <uml:Model xmi:id="model" name="${KD.xesc(KD.P.title)}">`];
  for (const n of pg.nodes) {
    if (CLASSY.includes(n.type) && n.type !== 'uml.object') {
      const ty = n.type === 'uml.interface' ? 'uml:Interface' : n.type === 'uml.enum' ? 'uml:Enumeration' : 'uml:Class';
      L.push(`    <packagedElement xmi:type="${ty}" xmi:id="${id(n.id)}" name="${KD.xesc(n.text.replace(/\s+/g, ''))}"${n.d.abstract ? ' isAbstract="true"' : ''}>`);
      for (const g of pg.edges.filter(e => e.s.n === n.id && e.type === 'uml.inherit')) L.push(`      <generalization xmi:id="${id(g.id)}" general="${id(g.t.n)}"/>`);
      if (n.type === 'uml.enum') (n.d.attrs || []).forEach((l, i) => L.push(`      <ownedLiteral xmi:id="${id(n.id)}_l${i}" name="${KD.xesc(String(l).trim())}"/>`));
      else (n.d.attrs || []).forEach((l, i) => { const a = parseMember(l, false); L.push(`      <ownedAttribute xmi:id="${id(n.id)}_a${i}" name="${KD.xesc(a.name)}" visibility="${a.vis === 'internal' ? 'package' : a.vis}"${a.st ? ' isStatic="true"' : ''}${typeAttr(a.type)}>${typeRef(a.type)}</ownedAttribute>`); });
      (n.d.ops || []).forEach((l, i) => { const o = parseMember(l, true); L.push(`      <ownedOperation xmi:id="${id(n.id)}_o${i}" name="${KD.xesc(o.name)}" visibility="${o.vis === 'internal' ? 'package' : o.vis}"${o.st ? ' isStatic="true"' : ''}${o.ab ? ' isAbstract="true"' : ''}>`); o.params.forEach((p, k) => L.push(`        <ownedParameter xmi:id="${id(n.id)}_o${i}_p${k}" name="${KD.xesc(p.name)}" direction="in"${typeAttr(p.type)}>${typeRef(p.type)}</ownedParameter>`)); if (o.ret && o.ret !== 'void') L.push(`        <ownedParameter xmi:id="${id(n.id)}_o${i}_r" direction="return"${typeAttr(o.ret)}>${typeRef(o.ret)}</ownedParameter>`); L.push('      </ownedOperation>'); });
      L.push('    </packagedElement>');
    } else if (n.type === 'uml.actor' || n.type === 'uml.actorline') L.push(`    <packagedElement xmi:type="uml:Actor" xmi:id="${id(n.id)}" name="${KD.xesc(n.text)}"/>`);
    else if (n.type === 'uml.usecase') {
      L.push(`    <packagedElement xmi:type="uml:UseCase" xmi:id="${id(n.id)}" name="${KD.xesc(n.text)}">`);
      for (const e of pg.edges.filter(e => e.s.n === n.id && e.type === 'uml.include')) L.push(`      <include xmi:id="${id(e.id)}" addition="${id(e.t.n)}"/>`);
      for (const e of pg.edges.filter(e => e.s.n === n.id && e.type === 'uml.extend')) L.push(`      <extend xmi:id="${id(e.id)}" extendedCase="${id(e.t.n)}"/>`);
      L.push('    </packagedElement>');
    } else if (n.type === 'uml.component') L.push(`    <packagedElement xmi:type="uml:Component" xmi:id="${id(n.id)}" name="${KD.xesc(n.text.replace(/«component»\s*/, ''))}"/>`);
    else if (n.type === 'uml.node') L.push(`    <packagedElement xmi:type="uml:Node" xmi:id="${id(n.id)}" name="${KD.xesc(n.text.replace(/«device»\s*/, ''))}"/>`);
    else if (n.type === 'uml.artifact') L.push(`    <packagedElement xmi:type="uml:Artifact" xmi:id="${id(n.id)}" name="${KD.xesc(n.text.replace(/«artifact»\s*/, ''))}"/>`);
  }
  for (const e of pg.edges) {
    if (e.type === 'uml.realize') L.push(`    <packagedElement xmi:type="uml:InterfaceRealization" xmi:id="${id(e.id)}" client="${id(e.s.n)}" supplier="${id(e.t.n)}" contract="${id(e.t.n)}"/>`);
    else if (e.type === 'uml.depend') L.push(`    <packagedElement xmi:type="uml:Dependency" xmi:id="${id(e.id)}" client="${id(e.s.n)}" supplier="${id(e.t.n)}"/>`);
    else if (['uml.assoc', 'uml.dirassoc', 'uml.aggr', 'uml.comp'].includes(e.type)) {
      const agg = e.type === 'uml.aggr' ? 'shared' : e.type === 'uml.comp' ? 'composite' : 'none';
      const mult = (m, k) => { if (!m) return ''; const [lo, hi] = String(m).includes('..') ? String(m).split('..') : [m, m]; const v = x => (x === '*' || /n/i.test(x) ? '-1' : xesc(x)); return `<lowerValue xmi:type="uml:LiteralInteger" xmi:id="${id(e.id)}_${k}l" value="${v(lo) === '-1' ? 0 : v(lo)}"/><upperValue xmi:type="uml:LiteralUnlimitedNatural" xmi:id="${id(e.id)}_${k}u" value="${v(hi) === '-1' ? '*' : v(hi)}"/>`; };
      L.push(`    <packagedElement xmi:type="uml:Association" xmi:id="${id(e.id)}" name="${KD.xesc(e.text || '')}" memberEnd="${id(e.id)}_s ${id(e.id)}_t">`, `      <ownedEnd xmi:id="${id(e.id)}_s" type="${id(e.s.n)}" association="${id(e.id)}">${mult(e.sl, 's')}</ownedEnd>`, `      <ownedEnd xmi:id="${id(e.id)}_t" type="${id(e.t.n)}" association="${id(e.id)}" aggregation="${agg}">${mult(e.tl, 't')}</ownedEnd>`, '    </packagedElement>');
    } else if (e.type === 'uml.assoc' || (e.type === 'uml.dirassoc')) { /* obsłużone wyżej */ }
  }
  L.push('  </uml:Model>', '</xmi:XMI>'); return L.join('\n') + '\n';
}
function parseXMI(src) {
  const doc = new DOMParser().parseFromString(src, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('XMI?');
  const pg = KD.newPage('uml', 'UML'); const map = Object.create(null);
  const typeOf = el => el.getAttribute('xmi:type') || el.getAttributeNS('http://www.omg.org/spec/XMI/20131001', 'type') || el.getAttribute('xmi.type') || '';
  const xid = el => el.getAttribute('xmi:id') || el.getAttribute('xmi.id');
  const all = [...doc.getElementsByTagName('*')];
  for (const el of all) {
    const ty = typeOf(el); const name = el.getAttribute('name') || '';
    if (/uml:(Class|Interface|Enumeration)$/.test(ty) || el.localName === 'Class' || el.localName === 'Interface') {
      const kind = /Interface/.test(ty || el.localName) ? 'uml.interface' : /Enumeration/.test(ty) ? 'uml.enum' : 'uml.class';
      const n = KD.newNode(kind, 0, 0, { text: name || 'Klasa' }); n.d.attrs = []; n.d.ops = []; if (el.getAttribute('isAbstract') === 'true') n.d.abstract = true;
      const vis = v => ({ private: '-', protected: '#', package: '~' }[v] || '+');
      const tname = x => { const tr = x.getAttribute('type'); if (tr) return { ref: tr }; const te = [...x.children].find(c => c.localName === 'type'); if (te) { const h = te.getAttribute('href') || ''; return { name: (/#(\w+)$/.exec(h) || [])[1] || '' }; } return { name: '' }; };
      for (const c of el.children) {
        if (c.localName === 'ownedAttribute') { const tp = tname(c); n.d.attrs.push({ raw: `${vis(c.getAttribute('visibility'))} ${c.getAttribute('name')}`, tp }); }
        if (c.localName === 'ownedLiteral') n.d.attrs.push({ raw: c.getAttribute('name'), tp: { name: '' }, lit: true });
        if (c.localName === 'ownedOperation') { const ps = [...c.children].filter(p => p.localName === 'ownedParameter'); const ret = ps.find(p => p.getAttribute('direction') === 'return'); n.d.ops.push({ raw: `${vis(c.getAttribute('visibility'))} ${c.getAttribute('name')}`, params: ps.filter(p => p !== ret).map(p => ({ n: p.getAttribute('name'), tp: tname(p) })), ret: ret ? tname(ret) : null }); }
        if (c.localName === 'generalization') n.d._gen = (n.d._gen || []).concat(c.getAttribute('general'));
      }
      map[xid(el)] = n; pg.nodes.push(n);
    } else if (/uml:Actor$/.test(ty)) { map[xid(el)] = KD.newNode('uml.actor', 0, 0, { text: name }); pg.nodes.push(map[xid(el)]); }
    else if (/uml:UseCase$/.test(ty)) { map[xid(el)] = KD.newNode('uml.usecase', 0, 0, { text: name }); pg.nodes.push(map[xid(el)]); }
  }
  const nameOf = tp => (tp.ref ? (map[tp.ref] ? map[tp.ref].text : tp.ref) : tp.name || '');
  for (const n of pg.nodes) {
    if (CLASSY.includes(n.type)) {
      n.d.attrs = (n.d.attrs || []).map(a => (a.lit ? a.raw : a.raw + (nameOf(a.tp) ? ': ' + nameOf(a.tp) : '')));
      n.d.ops = (n.d.ops || []).map(o => `${o.raw}(${o.params.map(p => p.n + (nameOf(p.tp) ? ': ' + nameOf(p.tp) : '')).join(', ')})${o.ret ? ': ' + nameOf(o.ret) : ''}`);
      for (const g of n.d._gen || []) if (map[g]) pg.edges.push(KD.newEdge('uml.inherit', n.id, map[g].id)); delete n.d._gen;
      n.w = 0; KD.SH[n.type].auto(n);
    }
  }
  for (const el of all) {
    const ty = typeOf(el);
    if (/uml:(InterfaceRealization|Realization)$/.test(ty) || /uml:Dependency$/.test(ty)) { const a = map[el.getAttribute('client')], b = map[el.getAttribute('supplier') || el.getAttribute('contract')]; if (a && b) pg.edges.push(KD.newEdge(/Realization/.test(ty) ? 'uml.realize' : 'uml.depend', a.id, b.id)); }
    if (/uml:Association$/.test(ty)) { const ends = [...el.children].filter(c => c.localName === 'ownedEnd'); const ids = (el.getAttribute('memberEnd') || '').split(/\s+/); let ts = ends.map(c => c.getAttribute('type')); if (ts.length < 2) ts = ids.map(i => { const x = all.find(q => xid(q) === i); return x && x.getAttribute('type'); }); const a = map[ts[0]], b = map[ts[1]]; if (a && b) { const agg = ends.map(c => c.getAttribute('aggregation')).find(x => x && x !== 'none'); pg.edges.push(KD.newEdge(agg === 'composite' ? 'uml.comp' : agg === 'shared' ? 'uml.aggr' : 'uml.assoc', a.id, b.id, { text: el.getAttribute('name') || '' })); } }
    if (el.localName === 'include' && el.parentElement && map[xid(el.parentElement)] && map[el.getAttribute('addition')]) pg.edges.push(KD.newEdge('uml.include', map[xid(el.parentElement)].id, map[el.getAttribute('addition')].id));
  }
  if (!pg.nodes.length) throw new Error(t('Brak klas w pliku XMI.', 'No classes in the XMI file.'));
  KD.autoLayout(pg, { dir: 'TB', gapX: 60, gapY: 80 });
  return pg;
}

/* ---------- inspektor ---------- */
function inspNode(n) {
  if (CLASSY.includes(n.type)) {
    return `<div class="ins-sec"><div class="ins-h">🧩 ${KD.SH[n.type].name()}</div>
<label class="fld">${t('Nazwa', 'Name')}<input data-k="text" value="${esc(n.text)}" spellcheck="false"></label>
<label class="fld">${t('Stereotyp', 'Stereotype')}<input data-k="d.stereo" value="${esc(n.d.stereo || '')}" placeholder="${t('np. interface, entity', 'e.g. interface, entity')}" spellcheck="false"></label>
${n.type === 'uml.class' || n.type === 'uml.abstract' ? `<label class="chk"><input type="checkbox" data-k="d.abstract"${n.d.abstract ? ' checked' : ''}> ${t('klasa abstrakcyjna (kursywa)', 'abstract class (italic)')}</label>` : ''}
<label class="fld">${n.type === 'uml.enum' ? t('Wartości (po jednej w linii)', 'Literals (one per line)') : n.type === 'uml.object' ? t('Wartości atrybutów', 'Attribute values') : t('Atrybuty (po jednym w linii)', 'Attributes (one per line)')}<textarea data-k="d.attrs" data-lines="1" rows="4" spellcheck="false" class="mono">${esc((n.d.attrs || []).join('\n'))}</textarea></label>
${n.type === 'uml.enum' || n.type === 'uml.object' ? '' : `<label class="fld">${t('Metody (po jednej w linii)', 'Operations (one per line)')}<textarea data-k="d.ops" data-lines="1" rows="4" spellcheck="false" class="mono">${esc((n.d.ops || []).join('\n'))}</textarea></label>`}
<div class="vis-btns">${['+', '-', '#', '~'].map(v => `<button class="btn xs" data-act="uml.vis" data-v="${v}" title="${{ '+': 'public', '-': 'private', '#': 'protected', '~': 'package' }[v]}">${v}</button>`).join('')}<span class="hint">${t('wstaw znak widoczności', 'insert visibility')}</span></div>
<div class="hint">${t('Przykłady: <code>- wiek: int</code>, <code>+ getWiek(): int</code>, <code>+ suma(a: int, b: int): int</code>, <code>{static}</code>, <code>{abstract}</code>.', 'Examples: <code>- age: int</code>, <code>+ getAge(): int</code>, <code>+ sum(a: int, b: int): int</code>, <code>{static}</code>, <code>{abstract}</code>.')}</div>
<div class="row"><label class="chk"><input type="checkbox" data-k="d.hideA"${n.d.hideA ? ' checked' : ''}> ${t('ukryj atrybuty', 'hide attributes')}</label><label class="chk"><input type="checkbox" data-k="d.hideO"${n.d.hideO ? ' checked' : ''}> ${t('ukryj metody', 'hide operations')}</label></div></div>`;
  }
  if (n.type === 'uml.fragment') return `<div class="ins-sec"><div class="ins-h">${t('Fragment', 'Fragment')}</div><label class="fld">${t('Rodzaj', 'Kind')}<select data-k="d.kind">${['alt', 'opt', 'loop', 'par', 'break', 'critical', 'ref', 'sd'].map(k => `<option${n.d.kind === k ? ' selected' : ''}>${k}</option>`).join('')}</select></label><label class="fld">${t('Warunek', 'Guard')}<input data-k="text" value="${esc(n.text)}"></label><label class="fld">${t('Drugi warunek (alt/par)', 'Second guard (alt/par)')}<input data-k="d.els" value="${esc(n.d.els || '')}"></label></div>`;
  if (n.type === 'uml.state') return `<div class="ins-sec"><div class="ins-h">${t('Stan', 'State')}</div><label class="fld">${t('Czynności wewnętrzne', 'Internal activities')}<textarea data-k="d.body" rows="3" placeholder="entry / ...&#10;do / ...&#10;exit / ...">${esc(n.d.body || '')}</textarea></label></div>`;
  return '';
}
function inspEdge(e, pg) {
  const ET = KD.ET[e.type] || {}; let s = '';
  if (ET.seq) s += `<div class="ins-sec"><label class="fld">${t('Położenie komunikatu (od góry linii życia)', 'Message position (from lifeline top)')}<input type="number" step="10" data-k="d.y" data-num="1" value="${num(e.d.y, 70)}"></label><div class="hint">${t('Możesz też przeciągnąć zaznaczony komunikat w górę lub w dół.', 'You can also drag a selected message up or down.')}</div></div>`;
  if (['uml.assoc', 'uml.dirassoc', 'uml.aggr', 'uml.comp'].includes(e.type)) s += `<div class="ins-sec"><div class="ins-h">${t('Krotności', 'Multiplicities')}</div><div class="row2"><label class="fld">${t('przy źródle', 'source end')}<input data-k="sl" list="kd-mult" value="${esc(e.sl || '')}"></label><label class="fld">${t('przy celu', 'target end')}<input data-k="tl" list="kd-mult" value="${esc(e.tl || '')}"></label></div><datalist id="kd-mult">${['1', '0..1', '*', '0..*', '1..*', '2..4'].map(x => `<option value="${x}">`).join('')}</datalist></div>`;
  return s;
}
function act(name, el, sel) {
  if (name === 'uml.vis') { const ta = document.activeElement && document.activeElement.tagName === 'TEXTAREA' ? document.activeElement : KD.$('textarea[data-k="d.attrs"]'); if (!ta) return; const pos = ta.selectionStart; const lineStart = ta.value.lastIndexOf('\n', pos - 1) + 1; ta.value = ta.value.slice(0, lineStart) + el.dataset.v + ' ' + ta.value.slice(lineStart).replace(/^[+\-#~]\s*/, ''); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); return; }
}

/* ---------- szablony ---------- */
function C(type, text, x, y, attrs, ops, extra = {}) { const n = KD.newNode(type, x, y, { text }); n.d.attrs = attrs; n.d.ops = ops; Object.assign(n.d, extra); n.w = 0; KD.SH[type].auto(n); return n; }
const en = () => KD.lang === 'en';
const TEMPLATES = [
  { id: 'classes', name: () => t('Diagram klas: zwierzęta', 'Class diagram: animals'), make() {
    const pg = KD.newPage('uml', t('Klasy', 'Classes'));
    const z = C('uml.abstract', en() ? 'Animal' : 'Zwierze', 330, 30, [en() ? '# name: string' : '# imie: string', en() ? '# age: int' : '# wiek: int'], [en() ? '+ speak(): string {abstract}' : '+ dajGlos(): string {abstract}', en() ? '+ getAge(): int' : '+ getWiek(): int'], { abstract: true });
    const p = C('uml.class', en() ? 'Dog' : 'Pies', 170, 250, [en() ? '- breed: string' : '- rasa: string'], [en() ? '+ speak(): string' : '+ dajGlos(): string', en() ? '+ fetch(): void' : '+ aportuj(): void']);
    const k = C('uml.class', en() ? 'Cat' : 'Kot', 480, 250, [en() ? '- indoor: bool' : '- domowy: bool'], [en() ? '+ speak(): string' : '+ dajGlos(): string']);
    const i = C('uml.interface', en() ? 'IPet' : 'IPupil', 640, 40, [], [en() ? '+ cuddle(): void' : '+ przytul(): void'], { stereo: 'interface', hideA: true });
    const w = C('uml.class', en() ? 'Owner' : 'Wlasciciel', 20, 30, [en() ? '- name: string' : '- imie: string'], [en() ? '+ adopt(a: Animal): void' : '+ adoptuj(z: Zwierze): void']);
    pg.nodes.push(z, p, k, i, w);
    pg.edges.push(KD.newEdge('uml.inherit', p.id, z.id), KD.newEdge('uml.inherit', k.id, z.id), KD.newEdge('uml.realize', k.id, i.id), KD.newEdge('uml.aggr', w.id, z.id, { text: en() ? 'has' : 'ma', sl: '1', tl: '0..*' }));
    return pg;
  } },
  { id: 'usecase', name: () => t('Przypadki użycia: sklep', 'Use cases: shop'), make() {
    const pg = KD.newPage('uml', t('Przypadki użycia', 'Use cases'));
    const sys = KD.newNode('uml.system', 200, 20, { text: en() ? 'Online shop' : 'Sklep internetowy', w: 380, h: 380 });
    const k = KD.newNode('uml.actor', 40, 120, { text: en() ? 'Customer' : 'Klient' }), a = KD.newNode('uml.actor', 640, 160, { text: 'Admin' });
    const u = [[en() ? 'Browse products' : 'Przeglądaj produkty', 290, 60], [en() ? 'Place an order' : 'Złóż zamówienie', 290, 150], [en() ? 'Log in' : 'Zaloguj się', 290, 250], [en() ? 'Manage products' : 'Zarządzaj produktami', 290, 330]].map(([tx, x, y]) => KD.newNode('uml.usecase', x, y, { text: tx, w: 190, h: 64 }));
    pg.nodes.push(sys, k, a, ...u);
    pg.edges.push(KD.newEdge('uml.assoc', k.id, u[0].id), KD.newEdge('uml.assoc', k.id, u[1].id), KD.newEdge('uml.include', u[1].id, u[2].id), KD.newEdge('uml.assoc', a.id, u[3].id), KD.newEdge('uml.include', u[3].id, u[2].id));
    return pg;
  } },
  { id: 'seq', name: () => t('Sekwencja: logowanie', 'Sequence: login'), make() {
    const pg = KD.newPage('uml', t('Sekwencja', 'Sequence'));
    const u = KD.newNode('uml.actorline', 30, 20, { text: en() ? 'User' : 'Użytkownik', h: 360 });
    const f = KD.newNode('uml.lifeline', 190, 20, { text: en() ? ': LoginForm' : ': Formularz', h: 360 });
    const s = KD.newNode('uml.lifeline', 370, 20, { text: ': AuthService', h: 360 });
    const d = KD.newNode('uml.lifeline', 550, 20, { text: en() ? ': Database' : ': BazaDanych', h: 360 });
    pg.nodes.push(u, f, s, d);
    const M = (ty, a, b, tx, y) => { const e = KD.newEdge(ty, a.id, b.id, { text: tx }); e.d.y = y; pg.edges.push(e); };
    M('uml.msg', u, f, en() ? 'enter(login, password)' : 'wpisz(login, haslo)', 90); M('uml.msg', f, s, en() ? 'authenticate(login, password)' : 'zaloguj(login, haslo)', 130); M('uml.msg', s, d, en() ? 'findUser(login)' : 'znajdzUzytkownika(login)', 170); M('uml.reply', d, s, en() ? 'user' : 'uzytkownik', 210); M('uml.reply', s, f, 'token', 250); M('uml.reply', f, u, en() ? 'welcome screen' : 'ekran powitalny', 290);
    return pg;
  } },
  { id: 'activity', name: () => t('Aktywność: zamówienie', 'Activity: order'), make() {
    const pg = KD.newPage('uml', t('Aktywność', 'Activity'));
    const s = KD.newNode('uml.start', 165, 20), a1 = KD.newNode('uml.action', 105, 80, { text: en() ? 'Pick products' : 'Wybierz produkty' }), d = KD.newNode('uml.decision', 158, 172), a2 = KD.newNode('uml.action', -40, 262, { text: en() ? 'Pay online' : 'Zapłać online' }), a3 = KD.newNode('uml.action', 250, 262, { text: en() ? 'Cash on delivery' : 'Za pobraniem' }), m = KD.newNode('uml.decision', 158, 366), a4 = KD.newNode('uml.action', 105, 446, { text: en() ? 'Ship the order' : 'Wyślij zamówienie' }), e = KD.newNode('uml.end', 163, 536);
    pg.nodes.push(s, a1, d, a2, a3, m, a4, e);
    const F = (a, b, tx) => pg.edges.push(KD.newEdge('uml.flow', a.id, b.id, { text: tx || '' }));
    F(s, a1); F(a1, d); F(d, a2, en() ? '[online]' : '[online]'); F(d, a3, en() ? '[cash]' : '[gotówka]'); F(a2, m); F(a3, m); F(m, a4); F(a4, e);
    return pg;
  } },
  { id: 'state', name: () => t('Stany: drzwi', 'States: door'), make() {
    const pg = KD.newPage('uml', t('Stany', 'States'));
    const s = KD.newNode('uml.start', 40, 95), o = KD.newNode('uml.state', 130, 75, { text: en() ? 'Open' : 'Otwarte' }), c = KD.newNode('uml.state', 380, 75, { text: en() ? 'Closed' : 'Zamknięte' }), l = KD.newNode('uml.state', 380, 250, { text: en() ? 'Locked' : 'Zablokowane', h: 80 }); l.d.body = en() ? 'entry / beep' : 'entry / piknij';
    pg.nodes.push(s, o, c, l);
    const F = (a, b, tx) => pg.edges.push(KD.newEdge('uml.flow', a.id, b.id, { text: tx }));
    F(s, o, ''); F(o, c, en() ? 'close' : 'zamknij'); F(c, o, en() ? 'open' : 'otwórz'); F(c, l, en() ? 'lock(key)' : 'zablokuj(klucz)'); F(l, c, en() ? 'unlock(key)' : 'odblokuj(klucz)');
    return pg;
  } },
];

KD.MOD.uml = {
  id: 'uml', icon: '🧩', color: '#7c3aed', order: 2,
  name: () => 'UML', desc: () => t('Klasy, przypadki użycia, sekwencje, aktywności, stany, komponenty. Kod w 6 językach.', 'Classes, use cases, sequences, activities, states, components. Code in 6 languages.'),
  pageName: () => 'UML', route: 'orth', defEdge: 'uml.assoc', quick: ['uml.class', 'uml.usecase', 'uml.action', 'uml.state', 'g.note'],
  palette: () => [
    { name: t('Klasy i obiekty', 'Classes & objects'), items: ['uml.class', 'uml.abstract', 'uml.interface', 'uml.enum', 'uml.object', 'uml.package'] },
    { name: t('Przypadki użycia', 'Use cases'), items: ['uml.actor', 'uml.usecase', 'uml.system'] },
    { name: t('Sekwencja', 'Sequence'), items: ['uml.lifeline', 'uml.actorline', 'uml.activation', 'uml.fragment'] },
    { name: t('Aktywność', 'Activity'), items: ['uml.start', 'uml.action', 'uml.decision', 'uml.fork', 'uml.end', 'uml.flowfinal', 'uml.send', 'uml.recv', 'uml.objnode', 'uml.lane'] },
    { name: t('Stany', 'States'), items: ['uml.state', 'uml.choice', 'uml.composite'] },
    { name: t('Komponenty i wdrożenie', 'Components & deployment'), items: ['uml.component', 'uml.iface', 'uml.node', 'uml.artifact', 'uml.db'] },
  ],
  edgeTypes: ['uml.assoc', 'uml.dirassoc', 'uml.inherit', 'uml.realize', 'uml.depend', 'uml.aggr', 'uml.comp', 'uml.include', 'uml.extend', 'uml.flow', 'uml.msg', 'uml.async', 'uml.reply', 'uml.create', 'uml.anchor', 'g.arrow', 'g.line'],
  edgeFor, onConnect, quickEdge,
  inspector: { node: inspNode, edge: inspEdge }, act,
  panels: [{ id: 'code', icon: '⌨️', name: () => t('Kod', 'Code'), render: el => {
    const L = KD.prefs.umlLang || 'cs'; const pg = KD.page();
    el.innerHTML = `<div class="pan-h"><select data-pref="umlLang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === L ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn sm" data-act="copyCode">📋 ${t('Kopiuj', 'Copy')}</button><button class="btn sm" data-act="saveCode">💾 ${LEXT[L]}</button></div><pre class="code">${KD.hl(genCode(pg, L), L)}</pre><div class="hint">${t('Kod powstaje z klas, interfejsów, wyliczeń, dziedziczenia, realizacji oraz asocjacji skierowanych, agregacji i kompozycji.', 'Code is built from classes, interfaces, enums, inheritance, realization, directed associations, aggregations and compositions.')}</div>`;
  } }],
  panelAct(name) { const L = KD.prefs.umlLang || 'cs'; const code = genCode(KD.page(), L); if (name === 'copyCode') { KD.ui.copy(code); return true; } if (name === 'saveCode') { KD.download(KD.safeName(KD.P.title) + LEXT[L], code, 'text/plain'); return true; } },
  templates: TEMPLATES,
  exports: [
    ...Object.entries(LANGS).map(([k, v]) => ({ id: 'code-' + k, name: t('Kod klas · ', 'Class code · ') + v, ext: LEXT[k], mime: 'text/plain', run: pg => genCode(pg, k) })),
    { id: 'xmi', name: 'XMI 2.5 (StarUML, Enterprise Architect, Papyrus)', ext: '.xmi', mime: 'application/xml', run: toXMI },
  ],
  mermaid: toMermaid, plantuml: toPlantUML,
  imports: [
    { id: 'puml', name: 'PlantUML', ext: ['.puml', '.plantuml', '.pu', '.iuml'], run: parsePlantUML },
    { id: 'xmi', name: 'XMI (UML)', ext: ['.xmi', '.uml'], run: parseXMI },
  ],
  parseMermaid: src => (/^\s*sequenceDiagram/m.test(src) ? parseMermaidSeq(src) : parseMermaidClass(src)),
  stats: pg => `${pg.nodes.length} ${t('elementów', 'elements')} · ${pg.edges.length} ${t('połączeń', 'connections')}`,
  edgeDrag: (e, dy) => { if ((KD.ET[e.type] || {}).seq) { e.d.y = Math.max(46, Math.round(((e.d.y == null ? 70 : e.d.y) + dy))); return true; } return false; },
};
})();
