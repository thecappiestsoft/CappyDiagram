/* CappyDiagram · moduł schematów blokowych: klocki, sprawdzanie, uruchamianie krok po kroku, kod w 6 językach */
'use strict';
(function () {
const { t, esc, one } = KD;
const X = () => KD.X;
const N = (pl, en) => () => t(pl, en);

KD.shape('flow.term', { mod: 'flow', name: N('Start / Stop', 'Start / Stop'), geo: 'stadium', w: 130, h: 46, text: 'START', st: { fill: '#dcfce7', stroke: '#16a34a', bold: true } });
KD.shape('flow.proc', { mod: 'flow', name: N('Operacja (obliczenia)', 'Process (calculation)'), geo: 'rect', w: 150, h: 56, text: 'x ← x + 1', st: { fill: '#dbeafe', stroke: '#2563eb', r: 3 } });
KD.shape('flow.dec', { mod: 'flow', name: N('Decyzja (warunek)', 'Decision (condition)'), geo: 'diamond', w: 150, h: 84, text: 'x > 0', st: { fill: '#fef3c7', stroke: '#d97706' } });
KD.shape('flow.io', { mod: 'flow', name: N('Wejście / wyjście', 'Input / output'), geo: 'para', w: 160, h: 54, text: () => t('Wczytaj x', 'Read x'), st: { fill: '#ede9fe', stroke: '#7c3aed' } });
KD.shape('flow.sub', {
  mod: 'flow', name: N('Podprogram (procedura)', 'Subroutine'), geo: 'rect', w: 160, h: 56, text: () => t('Sortuj(t, n)', 'Sort(t, n)'), st: { fill: '#e0f2fe', stroke: '#0284c7', r: 2 },
  extra: (n, st) => `<path d="M12 0V${n.h}M${n.w - 12} 0V${n.h}" stroke="${st.stroke}" stroke-width="${st.sw}"/>`, textBox: n => ({ x: 16, y: 4, w: n.w - 32, h: n.h - 8 }),
});
KD.shape('flow.prep', { mod: 'flow', name: N('Przygotowanie (pętla dla)', 'Preparation (for loop)'), geo: 'hex', w: 170, h: 56, text: () => t('i ← 1', 'i ← 1'), st: { fill: '#ccfbf1', stroke: '#0d9488' } });
KD.shape('flow.conn', { mod: 'flow', name: N('Łącznik', 'Connector'), geo: 'ellipse', w: 38, h: 38, keepRatio: true, text: 'A', st: { fill: '#f1f5f9', stroke: '#475569', bold: true } });
KD.shape('flow.comment', {
  mod: 'flow', name: N('Komentarz', 'Comment'), w: 160, h: 56, text: () => t('komentarz', 'comment'), gloss: false,
  st: { fill: 'none', stroke: '#64748b', shadow: false, align: 'l', italic: true, color: '#475569', fs: 12 },
  draw: (n, st) => `<rect width="${n.w}" height="${n.h}" fill="transparent"/><path d="M14 0H0V${n.h}H14" fill="none" stroke="${st.stroke}" stroke-width="1.6"/>` + KD.textBlock(n.text, { x: 10, y: 4, w: n.w - 14, h: n.h - 8 }, st),
});
KD.edgeType('flow.arrow', { mod: 'flow', name: N('Przepływ (strzałka)', 'Flow (arrow)'), s: 'none', e: 'arrow' });
KD.edgeType('flow.note', { mod: 'flow', name: N('Linia komentarza', 'Comment line'), s: 'none', e: 'none', dash: true, st: { stroke: '#94a3b8' } });

const YES = () => t('TAK', 'Yes'), NO = () => t('NIE', 'No');
const isYes = s => /^\s*(tak|t|yes|y|true|prawda|1)\s*$/i.test(String(s || '')), isNo = s => /^\s*(nie|n|no|false|fałsz|falsz|0)\s*$/i.test(String(s || ''));
const isStartText = s => /^\s*(start|początek|poczatek|begin|pocz)/i.test(String(s));

/* ---------- graf schematu ---------- */
function graph(pg) {
  const nodes = pg.nodes.filter(n => n.type.startsWith('flow.') && n.type !== 'flow.comment');
  const ids = new Set(nodes.map(n => n.id));
  const edges = pg.edges.filter(e => e.type === 'flow.arrow' && ids.has(e.s.n) && ids.has(e.t.n));
  const out = {}, inc = {}; nodes.forEach(n => { out[n.id] = []; inc[n.id] = []; });
  edges.forEach(e => { out[e.s.n].push(e); inc[e.t.n].push(e); });
  // łączniki o tej samej etykiecie są „połączone”
  const conn = Object.create(null); nodes.filter(n => n.type === 'flow.conn').forEach(n => { const k = n.text.trim().toUpperCase(); (conn[k] = conn[k] || []).push(n); });
  const terms = nodes.filter(n => n.type === 'flow.term');
  let start = terms.find(n => isStartText(n.text) && !inc[n.id].length) || terms.find(n => !inc[n.id].length && out[n.id].length) || null;
  const next = id => {
    const n = nodes.find(x => x.id === id); let o = out[id];
    if (n && n.type === 'flow.conn' && !o.length) { const twin = (conn[n.text.trim().toUpperCase()] || []).find(x => x !== n && out[x.id].length); if (twin) o = out[twin.id]; }
    return o;
  };
  const branches = id => { const o = next(id); let y = o.find(e => isYes(e.text)), no = o.find(e => isNo(e.text)); if (!y && !no) { y = o[0]; no = o[1]; } else if (!y) y = o.find(e => e !== no); else if (!no) no = o.find(e => e !== y); return { y: y && y.t.n, n: no && no.t.n, ye: y, ne: no }; };
  return { nodes, edges, out, inc, start, next, branches, byId: id => nodes.find(n => n.id === id) };
}
KD.flowGraph = graph;

/* ---------- sprawdzanie ---------- */
function validate(pg) {
  const G = graph(pg); const P = [];
  const add = (lvl, msg, id) => P.push({ lvl, msg, id });
  if (!G.nodes.length) { add('info', t('Schemat jest pusty – przeciągnij klocki z lewej.', 'The flowchart is empty – drag blocks from the left.')); return P; }
  const terms = G.nodes.filter(n => n.type === 'flow.term');
  if (!G.start) add('err', t('Brak bloku START (owal bez strzałek wchodzących).', 'No START block (an oval with no incoming arrows).'));
  if (terms.filter(n => !G.out[n.id].length).length === 0) add('err', t('Brak bloku STOP.', 'No STOP block.'));
  if (terms.filter(n => isStartText(n.text)).length > 1) add('warn', t('Jest więcej niż jeden blok START.', 'More than one START block.'));
  for (const n of G.nodes) {
    const o = G.out[n.id].length, i = G.inc[n.id].length; const nm = `„${(n.text || '').replace(/\n/g, ' ').slice(0, 24)}”`;
    if (!String(n.text).trim() && n.type !== 'flow.conn') add('warn', t(`Pusty blok – wpisz treść.`, `Empty block – type its content.`), n.id);
    if (n.type === 'flow.term') { if (n === G.start && i) add('err', t('Do bloku START nie może wchodzić strzałka.', 'No arrow may enter START.'), n.id); if (n !== G.start && o) add('err', t(`Z bloku STOP ${nm} nie może wychodzić strzałka.`, `No arrow may leave STOP ${nm}.`), n.id); if (n === G.start && o !== 1) add('err', t('Z bloku START musi wychodzić dokładnie jedna strzałka.', 'START needs exactly one outgoing arrow.'), n.id); }
    else if (n.type === 'flow.dec') {
      if (o !== 2) add('err', t(`Decyzja ${nm} musi mieć dwa wyjścia (TAK i NIE) – ma ${o}.`, `Decision ${nm} needs two exits (Yes and No) – has ${o}.`), n.id);
      else { const lb = G.out[n.id].map(e => e.text); if (!lb.some(isYes) || !lb.some(isNo)) add('warn', t(`Podpisz wyjścia decyzji ${nm}: TAK i NIE.`, `Label the exits of ${nm}: Yes and No.`), n.id); }
      try { X().expr(n.text); } catch (er) { add('err', t(`Warunek ${nm}: `, `Condition ${nm}: `) + er.message, n.id); }
    } else if (n.type === 'flow.conn') { if (!o && !i) add('warn', t('Łącznik bez połączeń.', 'Connector without links.'), n.id); }
    else {
      if (o !== 1) add(o ? 'err' : 'err', o ? t(`Z bloku ${nm} wychodzi ${o} strzałek – powinna jedna (rozgałęzienie tylko w decyzji).`, `Block ${nm} has ${o} exits – it needs one (branching only in decisions).`) : t(`Blok ${nm} nie prowadzi dalej – dodaj strzałkę.`, `Block ${nm} leads nowhere – add an arrow.`), n.id);
      if (!i) add('warn', t(`Do bloku ${nm} nie prowadzi żadna strzałka.`, `No arrow enters block ${nm}.`), n.id);
      try { if (n.type === 'flow.proc' || n.type === 'flow.prep') X().statements(n.text); else if (n.type === 'flow.io') X().ioOf(n.text); } catch (er) { add('warn', t(`Blok ${nm}: `, `Block ${nm}: `) + er.message, n.id); }
    }
  }
  if (G.start) { const seen = new Set(); const st = [G.start.id]; while (st.length) { const id = st.pop(); if (seen.has(id)) continue; seen.add(id); G.next(id).forEach(e => st.push(e.t.n)); } for (const n of G.nodes) if (!seen.has(n.id) && n !== G.start && n.type !== 'flow.conn') add('warn', t('Blok jest nieosiągalny od START.', 'Block is unreachable from START.'), n.id); }
  if (!P.length) add('ok', t('Schemat jest poprawny. Możesz go uruchomić ▶', 'The flowchart is valid. You can run it ▶'));
  return P;
}
KD.flowValidate = validate;

/* ---------- strukturyzacja (graf → if / while / do-while) ---------- */
function structure(pg) {
  const G = graph(pg); if (!G.start) throw new Error(t('Brak bloku START.', 'No START block.'));
  // krawędzie wsteczne (DFS)
  const back = new Set(), state = {};
  const dfs = id => { state[id] = 1; for (const e of G.next(id)) { if (state[e.t.n] === 1) back.add(e.id); else if (!state[e.t.n]) dfs(e.t.n); } state[id] = 2; };
  dfs(G.start.id);
  const headers = new Set(G.edges.filter(e => back.has(e.id)).map(e => e.t.n));
  const reach = (from, target, stop) => { const seen = new Set(); const st = [from]; while (st.length) { const id = st.pop(); if (id === target) return true; if (seen.has(id) || (stop && stop.has(id))) continue; seen.add(id); G.next(id).forEach(e => st.push(e.t.n)); } return false; };
  const dists = (from, stop) => { const d = {}; const q = [[from, 0]]; while (q.length) { const [id, k] = q.shift(); if (id == null || d[id] !== undefined) continue; d[id] = k; if (stop.has(id)) continue; for (const e of G.next(id)) if (!back.has(e.id)) q.push([e.t.n, k + 1]); } return d; };
  const emitted = new Set(), inDo = new Set(); let guard = 0;
  const cond = (n, neg) => ({ n, neg });
  function seq(id, stop) {
    const out = [];
    while (id && !stop.has(id)) {
      if (++guard > 5000) break;
      const n = G.byId(id); if (!n) break;
      if (emitted.has(id) && !headers.has(id)) { out.push({ k: 'goto', n }); break; }
      if (n.type === 'flow.term') { if (n !== G.start) out.push({ k: 'end', n }); emitted.add(id); if (n === G.start) { id = (G.next(id)[0] || {}).t && G.next(id)[0].t.n; continue; } break; }
      if (headers.has(id) && !emitted.has(id) && !inDo.has(id)) {
        emitted.add(id);
        if (n.type === 'flow.dec') { // while
          const b = G.branches(id); const yLoop = b.y && reach(b.y, id, stop), nLoop = b.n && reach(b.n, id, stop);
          const loopYes = yLoop || !nLoop; const body = loopYes ? b.y : b.n, exit = loopYes ? b.n : b.y;
          out.push({ k: 'while', c: cond(n, !loopYes), body: seq(body, new Set([...stop, id])) });
          id = exit; continue;
        }
        // do-while: znajdź decyzję zawracającą do nagłówka
        const loopDec = G.nodes.find(d => d.type === 'flow.dec' && G.next(d.id).some(e => e.t.n === id && back.has(e.id)));
        if (loopDec) {
          emitted.delete(id); inDo.add(id);
          const body = seqHeaderBody(id, loopDec.id, stop);
          const b = G.branches(loopDec.id); const backYes = b.y === id;
          out.push({ k: 'dowhile', c: cond(loopDec, !backYes), body });
          emitted.add(loopDec.id);
          id = backYes ? b.n : b.y; continue;
        }
        // nieustrukturyzowana pętla
        out.push({ k: 'label', n }); emitted.delete(id);
      }
      emitted.add(id);
      if (n.type === 'flow.dec') {
        const b = G.branches(id); const st2 = new Set(stop);
        const dy = dists(b.y, st2), dn = dists(b.n, st2); let merge = null, best = Infinity;
        for (const k of Object.keys(dy)) if (dn[k] !== undefined && dy[k] + dn[k] < best) { best = dy[k] + dn[k]; merge = k; }
        const s2 = new Set([...stop, ...(merge ? [merge] : [])]);
        let thenB = seq(b.y, s2), elseB = seq(b.n, s2);
        if (!thenB.length && elseB.length) out.push({ k: 'if', c: cond(n, true), then: elseB, else: [] }); else out.push({ k: 'if', c: cond(n, false), then: thenB, else: elseB });
        id = merge; continue;
      }
      out.push({ k: 'blk', n });
      const nx = G.next(id); id = nx[0] ? nx[0].t.n : null;
    }
    return out;
  }
  function seqHeaderBody(h, dec, stop) { const body = seq(h, new Set([...stop, dec])); return body; }
  return { ir: seq(G.start.id, new Set()), G };
}

KD.flowStructure = structure;
/* ---------- generowanie kodu ---------- */
const LANGS = { pseudo: t('Pseudokod', 'Pseudocode'), py: 'Python', cpp: 'C++', cs: 'C#', java: 'Java', js: 'JavaScript' };
const LEXT = { pseudo: '.txt', py: '.py', cpp: '.cpp', cs: '.cs', java: '.java', js: '.js' };
function genCode(pg, L) {
  const P = KD.lang === 'en';
  let ir; try { ir = structure(pg).ir; } catch (e) { return (L === 'py' ? '# ' : '// ') + e.message + '\n'; }
  const X1 = X(); const vars = new Map(); // nazwa → typ
  const noteVar = (e, kind) => { X1.varsOf(e, new Set()).forEach(v => { const arr = v.startsWith('[]'); const name = arr ? v.slice(2) : v; const cur = vars.get(name) || { real: false, str: false, arr: false }; if (arr) cur.arr = true; vars.set(name, cur); }); };
  const markType = (to, e) => { const name = X1.rootVar(to); const cur = vars.get(name) || { real: false, str: false, arr: false }; if (to.t === 'idx') cur.arr = true; if (X1.hasReal(e)) cur.real = true; if (X1.hasStr(e)) cur.str = true; vars.set(name, cur); };
  const E = e => X1.emit(e, L);
  const ind = d => (L === 'py' || L === 'pseudo' ? '    ' : '    ').repeat(d);
  const lines = []; let usesRandom = false, usesMath = false;
  const C = c => { let s = E(X1.expr(c.n.text)); if (c.neg) s = L === 'py' ? `not (${s})` : L === 'pseudo' ? `nie (${s})` : `!(${s})`; return s; };
  const W = (d, s) => lines.push(ind(d) + s);
  function blk(n, d) {
    const text = String(n.text || '').trim();
    if (n.type === 'flow.io') {
      let io; try { io = X1.ioOf(text); } catch (e) { W(d, cmt(text)); return; }
      if (io.k === 'in') for (const v of io.vars) { markType(v, { t: 'num', v: 0 }); noteVar(v); const nm = E(v);
        W(d, { pseudo: `${P ? 'read' : 'wczytaj'} ${nm}`, py: `${nm} = int(input("${X1.rootVar(v)} = "))`, cpp: `cin >> ${nm};`, cs: `${nm} = int.Parse(Console.ReadLine());`, java: `${nm} = sc.nextInt();`, js: `${nm} = Number(prompt("${X1.rootVar(v)} = "));` }[L]); }
      else { const items = io.items.map(E); io.items.forEach(x => noteVar(x));
        W(d, { pseudo: `${P ? 'write' : 'wypisz'} ${items.join(', ')}`, py: `print(${items.join(', ')})`, cpp: `cout << ${items.join(' << " " << ') || '""'} << endl;`, cs: `Console.WriteLine(${items.length > 1 ? items.map(i => `${i}`).join(' + " " + ') : items[0] || '""'});`, java: `System.out.println(${items.length > 1 ? items.join(' + " " + ') : items[0] || '""'});`, js: `console.log(${items.join(', ')});` }[L]); }
      return;
    }
    if (n.type === 'flow.sub') { W(d, L === 'pseudo' ? text : L === 'py' ? text.replace(/;?\s*$/, '') : text.replace(/;?\s*$/, ';')); return; }
    if (n.type === 'flow.conn') return;
    let sts; try { sts = X1.statements(text); } catch (e) { W(d, cmt(text)); return; }
    for (const s of sts) {
      if (s.k === 'call') { W(d, E(s.e) + (L === 'py' || L === 'pseudo' ? '' : ';')); continue; }
      markType(s.to, s.e); noteVar(s.e); if (/random|losuj/i.test(JSON.stringify(s.e))) usesRandom = true; if (/sqrt|pierw|floor|ceil|sin|cos/i.test(JSON.stringify(s.e))) usesMath = true;
      const lhs = E(s.to), rhs = E(s.e);
      W(d, L === 'pseudo' ? `${lhs} ← ${rhs}` : L === 'py' ? `${lhs} = ${rhs}` : `${lhs} = ${rhs};`);
    }
  }
  const cmt = s => (L === 'py' ? '# ' : L === 'pseudo' ? '// ' : '// ') + one(s);
  function body(list, d) {
    if (!list.length) { if (L === 'py') W(d, 'pass'); return; }
    for (const s of list) {
      if (s.k === 'blk') blk(s.n, d);
      else if (s.k === 'end') { /* koniec programu */ }
      else if (s.k === 'goto') W(d, cmt(t(`skok do: ${s.n.text}`, `jump to: ${s.n.text}`)));
      else if (s.k === 'label') W(d, cmt(t(`nieustrukturyzowana pętla od: ${s.n.text}`, `unstructured loop from: ${s.n.text}`)));
      else if (s.k === 'if') {
        noteVar(X1.expr(s.c.n.text)); const c = C(s.c);
        if (L === 'py') { W(d, `if ${c}:`); body(s.then, d + 1); if (s.else.length) { W(d, 'else:'); body(s.else, d + 1); } }
        else if (L === 'pseudo') { W(d, `${P ? 'if' : 'jeżeli'} ${c} ${P ? 'then' : 'to'}`); body(s.then, d + 1); if (s.else.length) { W(d, P ? 'else' : 'w przeciwnym razie'); body(s.else, d + 1); } }
        else { W(d, `if (${c}) {`); body(s.then, d + 1); if (s.else.length) { W(d, '} else {'); body(s.else, d + 1); } W(d, '}'); }
      } else if (s.k === 'while') {
        noteVar(X1.expr(s.c.n.text)); const c = C(s.c);
        if (L === 'py') { W(d, `while ${c}:`); body(s.body, d + 1); }
        else if (L === 'pseudo') { W(d, `${P ? 'while' : 'dopóki'} ${c} ${P ? 'do' : 'wykonuj'}`); body(s.body, d + 1); }
        else { W(d, `while (${c}) {`); body(s.body, d + 1); W(d, '}'); }
      } else if (s.k === 'dowhile') {
        noteVar(X1.expr(s.c.n.text)); const c = C(s.c);
        if (L === 'py') { W(d, 'while True:'); body(s.body, d + 1); W(d + 1, `if not (${c}):`); W(d + 2, 'break'); }
        else if (L === 'pseudo') { W(d, P ? 'repeat' : 'powtarzaj'); body(s.body, d + 1); W(d, `${P ? 'while' : 'dopóki'} ${c}`); }
        else { W(d, 'do {'); body(s.body, d + 1); W(d, `} while (${c});`); }
      }
    }
  }
  const typed = L === 'cpp' || L === 'cs' || L === 'java';
  const bodyStart = lines.length; body(ir, typed || L === 'js' ? (L === 'js' ? 0 : 2) : L === 'py' ? 0 : 1);
  const main = lines.splice(bodyStart);
  const tyOf = v => (v.str ? { cpp: 'string', cs: 'string', java: 'String' }[L] : v.real ? 'double' : 'int');
  const decl = [...vars.entries()].map(([n, v]) => {
    if (L === 'cpp') return v.arr ? `${tyOf(v)} ${n}[1000];` : `${tyOf(v)} ${n}${v.str ? '' : ' = 0'};`;
    if (L === 'cs') return v.arr ? `${tyOf(v)}[] ${n} = new ${tyOf(v)}[1000];` : `${tyOf(v)} ${n} = ${v.str ? '""' : '0'};`;
    if (L === 'java') return v.arr ? `${tyOf(v)}[] ${n} = new ${tyOf(v)}[1000];` : `${tyOf(v)} ${n} = ${v.str ? '""' : '0'};`;
    if (L === 'js') return v.arr ? `let ${n} = [];` : `let ${n} = 0;`;
    if (L === 'py') return v.arr ? `${n} = [0] * 1000` : null;
    return null;
  }).filter(Boolean);
  const title = one(KD.P.title);
  if (L === 'pseudo') return `${P ? 'program' : 'program'} ${title}\n${main.join('\n')}\n${P ? 'end' : 'koniec'}\n`;
  if (L === 'py') return `# ${title}\n${usesMath ? 'import math\n' : ''}${usesRandom ? 'import random\n' : ''}${decl.length ? decl.join('\n') + '\n' : ''}${main.join('\n')}\n`;
  if (L === 'js') return `// ${title}\n${usesRandom ? 'const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));\n' : ''}${decl.join('\n')}${decl.length ? '\n' : ''}${main.join('\n')}\n`;
  if (L === 'cpp') return `// ${title}\n#include <iostream>\n#include <cmath>\n#include <string>\n${usesRandom ? '#include <cstdlib>\n' : ''}using namespace std;\n\nint main() {\n${decl.map(x => '    ' + x).join('\n')}${decl.length ? '\n' : ''}${main.map(l => l.replace(/^ {8}/, '    ')).join('\n')}\n    return 0;\n}\n`;
  if (L === 'cs') return `// ${title}\nusing System;\n\nclass Program\n{\n    static void Main()\n    {\n${usesRandom ? '        var rnd = new Random();\n' : ''}${decl.map(x => '        ' + x).join('\n')}${decl.length ? '\n' : ''}${main.join('\n')}\n    }\n}\n`;
  if (L === 'java') return `// ${title}\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n${usesRandom ? '        Random rnd = new Random();\n' : ''}${decl.map(x => '        ' + x).join('\n')}${decl.length ? '\n' : ''}${main.join('\n')}\n    }\n}\n`;
  return main.join('\n');
}
KD.flowCode = genCode;

/* ---------- uruchamianie ---------- */
const RUN = KD.flowRun = { on: false, cur: null, env: null, out: [], steps: 0, timer: null, edge: null, err: null, inputQ: [], waiting: null, done: false };
function runReset(pg) {
  Object.assign(RUN, { on: true, cur: null, env: { vars: Object.create(null) }, out: [], steps: 0, edge: null, err: null, done: false, waiting: null });
  const txt = KD.prefs.flowInput || ''; RUN.inputQ = txt.split(/[\s,;]+/).filter(Boolean);
  const G = graph(pg); if (!G.start) { RUN.err = t('Brak bloku START.', 'No START block.'); return; }
  RUN.cur = G.start.id;
}
function runStep(pg) {
  if (!RUN.on) runReset(pg); if (RUN.err || RUN.done || RUN.waiting) return false;
  const G = graph(pg); const n = G.byId(RUN.cur); if (!n) { RUN.err = t('Brak bloku.', 'Missing block.'); return false; }
  if (++RUN.steps > 20000) { RUN.err = t('Za dużo kroków – czy pętla na pewno się kończy?', 'Too many steps – does the loop ever end?'); return false; }
  const X1 = X(); let nextE = null;
  try {
    if (n.type === 'flow.term') { if (n.id !== G.start.id) { RUN.done = true; RUN.edge = null; return false; } nextE = G.next(n.id)[0]; }
    else if (n.type === 'flow.dec') { const v = X1.evalE(X1.expr(n.text), RUN.env); const b = G.branches(n.id); nextE = v ? b.ye : b.ne; RUN.last = v ? YES() : NO(); }
    else if (n.type === 'flow.io') {
      const io = X1.ioOf(n.text);
      if (io.k === 'in') { for (const v of io.vars) { if (!RUN.inputQ.length) { RUN.waiting = { v, n: n.id }; return false; } const raw = RUN.inputQ.shift(); const num = Number(String(raw).replace(',', '.')); X1.assign(v, isNaN(num) ? raw : num, RUN.env); RUN.out.push({ k: 'in', s: `${X1.emit(v, 'pseudo')} = ${raw}` }); } }
      else RUN.out.push({ k: 'out', s: io.items.map(e => X1.fmtV(X1.evalE(e, RUN.env))).join(' ') });
      nextE = G.next(n.id)[0];
    } else if (n.type === 'flow.proc' || n.type === 'flow.prep') { for (const s of X1.statements(n.text)) { if (s.k === 'set') X1.assign(s.to, X1.evalE(s.e, RUN.env), RUN.env); } nextE = G.next(n.id)[0]; }
    else nextE = G.next(n.id)[0];
  } catch (er) { RUN.err = `„${String(n.text).replace(/\n/g, ' ')}”: ${er.message}`; return false; }
  if (!nextE) { RUN.err = t('Blok nie ma wyjścia – dodaj strzałkę.', 'The block has no exit – add an arrow.'); return false; }
  RUN.edge = nextE.id; RUN.cur = nextE.t.n; return true;
}
function provideInput(val) { if (!RUN.waiting) return; RUN.inputQ.push(val); RUN.waiting = null; }

/* ---------- Mermaid ---------- */
function toMermaid(pg) {
  const L = ['flowchart TD']; const id = n => 'n' + pg.nodes.indexOf(n);
  const q = s => '"' + String(s).replace(/"/g, '#quot;').replace(/\n/g, '<br>') + '"';
  for (const n of pg.nodes) {
    const s = q(n.text || ' ');
    L.push('  ' + id(n) + ({ 'flow.term': `([${s}])`, 'flow.dec': `{${s}}`, 'flow.io': `[/${s}/]`, 'flow.sub': `[[${s}]]`, 'flow.prep': `{{${s}}}`, 'flow.conn': `((${s}))`, 'g.ellipse': `([${s}])`, 'g.circle': `((${s}))`, 'g.diamond': `{${s}}`, 'g.cyl': `[(${s})]`, 'g.round': `(${s})`, 'g.hex': `{{${s}}}`, 'g.para': `[/${s}/]` }[n.type] || `[${s}]`));
  }
  for (const e of pg.edges) { const a = pg.nodes.find(n => n.id === e.s.n), b = pg.nodes.find(n => n.id === e.t.n); if (!a || !b) continue; const dash = (KD.ET[e.type] || {}).dash; L.push(`  ${id(a)} ${dash ? '-.->' : '-->'}${e.text ? `|${String(e.text).replace(/\|/g, '/').replace(/\n/g, '<br>')}|` : ''} ${id(b)}`); }
  return L.join('\n') + '\n';
}
function parseMermaidFlow(src, module = 'flow') {
  const pg = KD.newPage(module, t('Schemat', 'Flowchart')); const ids = Object.create(null);
  const SH = [[/^\(\[(.*)\]\)$/, 'flow.term'], [/^\[\[(.*)\]\]$/, 'flow.sub'], [/^\{\{(.*)\}\}$/, 'flow.prep'], [/^\(\((.*)\)\)$/, 'flow.conn'], [/^\[\((.*)\)\]$/, 'g.cyl'], [/^\[\/(.*)\/\]$/, 'flow.io'], [/^\[\\(.*)\\\]$/, 'flow.io'], [/^\{(.*)\}$/, 'flow.dec'], [/^\((.*)\)$/, 'g.round'], [/^>(.*)\]$/, 'g.rect'], [/^\[(.*)\]$/, 'flow.proc']];
  const unq = s => String(s).trim().replace(/^"|"$/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/#quot;/g, '"');
  const node = tok => {
    tok = tok.trim(); const m = /^([\w.-]+)\s*(.*)$/.exec(tok); if (!m) return null; const id = m[1]; let shape = m[2].trim();
    if (!ids[id]) { ids[id] = KD.newNode('flow.proc', 0, 0, { text: id }); pg.nodes.push(ids[id]); }
    if (shape) { for (const [rx, ty] of SH) { const mm = rx.exec(shape); if (mm) { ids[id].type = ty; ids[id].text = unq(mm[1]); const S = KD.SH[ty]; ids[id].w = S.w; ids[id].h = S.h; ids[id].st = {}; break; } } }
    if (ids[id].type === 'flow.term' && /stop|koniec|end/i.test(ids[id].text)) ids[id].st = { fill: '#fee2e2', stroke: '#dc2626' };
    return ids[id];
  };
  for (let line of String(src).split('\n')) {
    line = line.replace(/%%.*$/, '').trim(); if (!line || /^(flowchart|graph)\b/i.test(line) || /^(style|classDef|class|linkStyle|click|subgraph|end)\b/.test(line)) continue;
    const parts = line.split(/\s*(-->|-\.->|==>|---|-\.-)\s*(?:\|([^|]*)\|)?\s*/);
    if (parts.length === 1) { node(parts[0]); continue; }
    let prev = node(parts[0]);
    for (let i = 1; i < parts.length; i += 3) { const op = parts[i], lbl = parts[i + 1], nx = node(parts[i + 2]); if (prev && nx) { const e = KD.newEdge(module === 'flow' ? 'flow.arrow' : op.includes('.') ? 'g.dashed' : op === '---' ? 'g.line' : 'g.arrow', prev.id, nx.id, { text: lbl ? unq(lbl) : '' }); pg.edges.push(e); } prev = nx; }
  }
  if (!pg.nodes.length) throw new Error('Mermaid flowchart?');
  pg.nodes.forEach(n => { if (n.type === 'flow.proc' || n.type === 'flow.dec' || n.type === 'flow.io') { const w = KD.measure(n.text, 13) + 50; n.w = Math.max(n.w, Math.min(260, w)); } });
  KD.autoLayout(pg, { dir: 'TB', gapX: 60, gapY: 50 });
  return pg;
}
KD.parseMermaidFlow = parseMermaidFlow;
KD.mermaidFlowchart = toMermaid;

/* ---------- inspektor i panele ---------- */
function inspNode(n) {
  if (!n.type.startsWith('flow.')) return '';
  const help = {
    'flow.proc': t('Przypisania, np. <code>s ← s + x</code>, <code>i ← i + 1</code>, <code>t[i] ← 0</code>. Kilka w osobnych liniach.', 'Assignments, e.g. <code>s ← s + x</code>, <code>i ← i + 1</code>, <code>t[i] ← 0</code>. Several on separate lines.'),
    'flow.dec': t('Warunek, np. <code>x > 0</code>, <code>a mod 2 = 0</code>, <code>i ≤ n i s < 100</code>. Wyjścia podpisz TAK / NIE.', 'Condition, e.g. <code>x > 0</code>, <code>a mod 2 = 0</code>, <code>i ≤ n and s < 100</code>. Label exits Yes / No.'),
    'flow.io': t('<code>Wczytaj a, b</code> albo <code>Wypisz "Suma:", s</code>.', '<code>Read a, b</code> or <code>Write "Sum:", s</code>.'),
    'flow.term': t('<code>START</code> na początku, <code>STOP</code> na końcu.', '<code>START</code> at the beginning, <code>STOP</code> at the end.'),
    'flow.prep': t('Inicjalizacja pętli, np. <code>i ← 1</code>.', 'Loop initialisation, e.g. <code>i ← 1</code>.'),
  }[n.type];
  const sym = ['←', '≠', '≤', '≥', 'mod', 'div', 'i', 'lub', 'nie'];
  return `<div class="ins-sec"><div class="ins-h">🔷 ${KD.SH[n.type].name()}</div><label class="fld">${t('Treść', 'Content')}<textarea data-k="text" rows="3" class="mono" spellcheck="false">${esc(n.text)}</textarea></label>${n.type === 'flow.proc' || n.type === 'flow.dec' || n.type === 'flow.prep' ? `<div class="vis-btns">${sym.map(s => `<button class="btn xs" data-act="flow.sym" data-v="${s}">${s}</button>`).join('')}</div>` : ''}${help ? `<div class="hint">${help}</div>` : ''}${n.type === 'flow.term' ? `<div class="row"><button class="btn sm" data-act="flow.term" data-v="START">START</button><button class="btn sm" data-act="flow.term" data-v="STOP">STOP</button></div>` : ''}</div>`;
}
function act(name, el, sel) {
  if (name === 'flow.sym') { const ta = KD.$('textarea[data-k="text"]'); if (!ta) return; const v = /^[a-z]+$/.test(el.dataset.v) ? ` ${el.dataset.v} ` : ` ${el.dataset.v} `; const p = ta.selectionStart; ta.value = ta.value.slice(0, p) + v + ta.value.slice(ta.selectionEnd); ta.dispatchEvent(new Event('input', { bubbles: true })); ta.focus(); ta.selectionStart = ta.selectionEnd = p + v.length; return; }
  if (name === 'flow.term') { const n = sel[0]; n.text = el.dataset.v; n.st = el.dataset.v === 'STOP' ? { fill: '#fee2e2', stroke: '#dc2626' } : {}; return 'all'; }
}
function onConnect(e, pg) {
  if (e.type !== 'flow.arrow') return;
  const A = KD.node(e.s.n, pg); if (!A || A.type !== 'flow.dec') return;
  const others = pg.edges.filter(x => x.s.n === A.id && x !== e && x.type === 'flow.arrow');
  if (!others.length) e.text = YES(); else if (others.length === 1) e.text = isYes(others[0].text) ? NO() : YES();
}

/* ---------- szablony ---------- */
function build(name, spec, edges) {
  const pg = KD.newPage('flow', name); const ids = {};
  for (const [id, type, text, col, row, w] of spec) {
    const n = KD.newNode(type, 0, 0, { text }); if (w) n.w = w;
    n.x = 300 + col * 210 - n.w / 2; n.y = 30 + row * 96 + (n.type === 'flow.dec' ? -14 : 0);
    if (type === 'flow.term' && /stop|koniec|end/i.test(text)) n.st = { fill: '#fee2e2', stroke: '#dc2626' };
    ids[id] = n; pg.nodes.push(n);
  }
  for (const [a, b, lbl, sp, tp] of edges) { const e = KD.newEdge('flow.arrow', ids[a].id, ids[b].id, { text: lbl === 1 ? YES() : lbl === 0 ? NO() : '' }); if (sp) e.s.p = sp; if (tp) e.t.p = tp; pg.edges.push(e); }
  return pg;
}
const en = () => KD.lang === 'en';
const R = [1, 0.5], Lf = [0, 0.5], B = [0.5, 1], T = [0.5, 0];
const TEMPLATES = [
  { id: 'max', name: () => t('Większa z dwóch liczb', 'Larger of two numbers'), make: () => build(t('Większa liczba', 'Larger number'), [
    ['s', 'flow.term', 'START', 0, 0], ['in', 'flow.io', en() ? 'Read a, b' : 'Wczytaj a, b', 0, 1], ['d', 'flow.dec', 'a > b', 0, 2], ['o1', 'flow.io', en() ? 'Write a' : 'Wypisz a', -0.8, 3.2], ['o2', 'flow.io', en() ? 'Write b' : 'Wypisz b', 0.8, 3.2], ['e', 'flow.term', 'STOP', 0, 4.4]],
    [['s', 'in'], ['in', 'd'], ['d', 'o1', 1, Lf], ['d', 'o2', 0, R], ['o1', 'e'], ['o2', 'e']]) },
  { id: 'sum', name: () => t('Suma liczb 1…n (pętla)', 'Sum 1…n (loop)'), make: () => build(t('Suma 1…n', 'Sum 1…n'), [
    ['s', 'flow.term', 'START', 0, 0], ['in', 'flow.io', en() ? 'Read n' : 'Wczytaj n', 0, 1], ['p', 'flow.proc', 's ← 0\ni ← 1', 0, 2], ['d', 'flow.dec', 'i ≤ n', 0, 3], ['b', 'flow.proc', 's ← s + i\ni ← i + 1', 1, 3], ['o', 'flow.io', en() ? 'Write s' : 'Wypisz s', 0, 4.2], ['e', 'flow.term', 'STOP', 0, 5.2]],
    [['s', 'in'], ['in', 'p'], ['p', 'd'], ['d', 'b', 1, R], ['b', 'd', '', T, T], ['d', 'o', 0, B], ['o', 'e']]) },
  { id: 'fact', name: () => t('Silnia n! (do … dopóki)', 'Factorial n! (do … while)'), make: () => build(t('Silnia', 'Factorial'), [
    ['s', 'flow.term', 'START', 0, 0], ['in', 'flow.io', en() ? 'Read n' : 'Wczytaj n', 0, 1], ['p', 'flow.proc', 'w ← 1\ni ← 1', 0, 2], ['b', 'flow.proc', 'w ← w * i\ni ← i + 1', 0, 3], ['d', 'flow.dec', 'i ≤ n', 0, 4], ['o', 'flow.io', en() ? 'Write w' : 'Wypisz w', 0, 5.2], ['e', 'flow.term', 'STOP', 0, 6.2]],
    [['s', 'in'], ['in', 'p'], ['p', 'b'], ['b', 'd'], ['d', 'b', 1, R, R], ['d', 'o', 0, B], ['o', 'e']]) },
  { id: 'even', name: () => t('Parzysta czy nieparzysta', 'Even or odd'), make: () => build(t('Parzystość', 'Parity'), [
    ['s', 'flow.term', 'START', 0, 0], ['in', 'flow.io', en() ? 'Read x' : 'Wczytaj x', 0, 1], ['d', 'flow.dec', 'x mod 2 = 0', 0, 2], ['o1', 'flow.io', en() ? 'Write "even"' : 'Wypisz "parzysta"', -0.85, 3.2, 170], ['o2', 'flow.io', en() ? 'Write "odd"' : 'Wypisz "nieparzysta"', 0.85, 3.2, 190], ['e', 'flow.term', 'STOP', 0, 4.4]],
    [['s', 'in'], ['in', 'd'], ['d', 'o1', 1, Lf], ['d', 'o2', 0, R], ['o1', 'e'], ['o2', 'e']]) },
  { id: 'gcd', name: () => t('NWD – algorytm Euklidesa', 'GCD – Euclid’s algorithm'), make: () => build(t('NWD Euklides', 'GCD Euclid'), [
    ['s', 'flow.term', 'START', 0, 0], ['in', 'flow.io', en() ? 'Read a, b' : 'Wczytaj a, b', 0, 1], ['d', 'flow.dec', 'a ≠ b', 0, 2.2], ['d2', 'flow.dec', 'a > b', 0, 3.6], ['p1', 'flow.proc', 'a ← a - b', -0.9, 4.8], ['p2', 'flow.proc', 'b ← b - a', 0.9, 4.8], ['o', 'flow.io', en() ? 'Write a' : 'Wypisz a', 1.9, 2.2], ['e', 'flow.term', 'STOP', 2.9, 2.2]],
    [['s', 'in'], ['in', 'd'], ['d', 'd2', 1, B, T], ['d2', 'p1', 1, Lf, T], ['d2', 'p2', 0, R, T], ['p1', 'd', '', Lf, Lf], ['p2', 'd', '', R, T], ['d', 'o', 0, R, Lf], ['o', 'e', '', R, Lf]]) },
];

KD.MOD.flow = {
  id: 'flow', icon: '🔀', color: '#0d9488', order: 3,
  name: () => t('Schemat blokowy', 'Flowchart'), desc: () => t('Algorytmy z klocków: sprawdzanie, uruchamianie krok po kroku i kod w 6 językach.', 'Algorithms from blocks: checking, step-by-step run and code in 6 languages.'),
  pageName: () => t('Algorytm', 'Algorithm'), route: 'orth', defEdge: 'flow.arrow', quick: ['flow.proc', 'flow.dec', 'flow.io', 'flow.term', 'flow.sub', 'flow.prep'],
  palette: () => [{ name: t('Klocki schematu', 'Flowchart blocks'), items: ['flow.term', 'flow.proc', 'flow.dec', 'flow.io', 'flow.sub', 'flow.prep', 'flow.conn', 'flow.comment'] }],
  edgeTypes: ['flow.arrow', 'flow.note', 'g.arrow', 'g.line'],
  edgeFor: (A, B) => (A.type === 'flow.comment' || B.type === 'flow.comment' ? 'flow.note' : 'flow.arrow'),
  onConnect, inspector: { node: inspNode }, act,
  panels: [
    { id: 'check', icon: '✅', name: () => t('Sprawdź', 'Check'), render: el => {
      const P = validate(KD.page()); const ic = { err: '⛔', warn: '⚠️', ok: '✅', info: 'ℹ️' };
      el.innerHTML = `<div class="issues">${P.map(p => `<div class="iss ${p.lvl}"${p.id ? ` data-act="goto" data-id="${esc(p.id)}"` : ''}>${ic[p.lvl]} ${esc(p.msg)}</div>`).join('')}</div><div class="hint">${t('Kliknij komunikat, aby zaznaczyć blok.', 'Click a message to select the block.')}</div>`;
    } },
    { id: 'run', icon: '▶️', name: () => t('Uruchom', 'Run'), render: el => {
      const vars = RUN.env ? Object.entries(RUN.env.vars) : [];
      el.innerHTML = `<div class="run-bar"><button class="btn sm pri" data-act="run.play">${RUN.timer ? '⏸ ' + t('Pauza', 'Pause') : '▶ ' + t('Uruchom', 'Run')}</button><button class="btn sm" data-act="run.step">⏭ ${t('Krok', 'Step')}</button><button class="btn sm" data-act="run.reset">⏹ ${t('Od nowa', 'Reset')}</button></div>
<label class="fld">${t('Tempo', 'Speed')}<input type="range" min="1" max="10" value="${esc(KD.prefs.runSpeed || 5)}" data-pref="runSpeed"></label>
<label class="fld">${t('Dane wejściowe (oddzielone spacjami)', 'Input data (space separated)')}<input data-pref="flowInput" value="${esc(KD.prefs.flowInput || '')}" placeholder="${t('np. 12 18', 'e.g. 12 18')}"></label>
${RUN.waiting ? `<div class="ask"><label class="fld">${t('Program czeka na wartość', 'The program waits for')} <b>${esc(X().emit(RUN.waiting.v, 'pseudo'))}</b><input id="runIn" autofocus placeholder="${t('wpisz i naciśnij Enter', 'type and press Enter')}"></label></div>` : ''}
${RUN.err ? `<div class="iss err">⛔ ${esc(RUN.err)}</div>` : RUN.done ? `<div class="iss ok">🏁 ${t('Program zakończony', 'Program finished')} · ${RUN.steps} ${t('kroków', 'steps')}</div>` : RUN.on ? `<div class="iss info">👣 ${t('Krok', 'Step')} ${RUN.steps}${RUN.last ? ` · ${t('ostatni warunek', 'last condition')}: ${RUN.last}` : ''}</div>` : ''}
<div class="ins-h">${t('Zmienne', 'Variables')}</div><table class="vars">${vars.length ? vars.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(X().fmtV(v))}</td></tr>`).join('') : `<tr><td colspan="2" class="muted">${t('(brak)', '(none)')}</td></tr>`}</table>
<div class="ins-h">${t('Ekran (wyjście)', 'Screen (output)')}</div><pre class="console">${RUN.out.map(o => o.k === 'in' ? `<span class="in">› ${esc(o.s)}</span>` : esc(o.s)).join('\n') || `<span class="muted">${t('Tu pojawią się wyniki.', 'Results appear here.')}</span>`}</pre>`;
      const inp = el.querySelector('#runIn'); if (inp) { setTimeout(() => inp.focus(), 30); inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { provideInput(inp.value.trim()); KD.flowRunTick(true); } }); }
    } },
    { id: 'code', icon: '⌨️', name: () => t('Kod', 'Code'), render: el => {
      const L = KD.prefs.flowLang || 'py';
      el.innerHTML = `<div class="pan-h"><select data-pref="flowLang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}"${k === L ? ' selected' : ''}>${v}</option>`).join('')}</select><button class="btn sm" data-act="copyCode">📋 ${t('Kopiuj', 'Copy')}</button><button class="btn sm" data-act="saveCode">💾 ${LEXT[L]}</button></div><pre class="code">${KD.hl(genCode(KD.page(), L), L)}</pre><div class="hint">${t('Kod powstaje automatycznie: decyzje zamieniają się w if/else, a pętle w while lub do…while.', 'Code is generated automatically: decisions become if/else, loops become while or do…while.')}</div>`;
    } },
  ],
  panelAct(name, el) {
    const pg = KD.page(); const L = KD.prefs.flowLang || 'py';
    if (name === 'copyCode') { KD.ui.copy(genCode(pg, L)); return true; }
    if (name === 'saveCode') { KD.download(KD.safeName(KD.P.title) + LEXT[L], genCode(pg, L), 'text/plain'); return true; }
    if (name === 'goto') { KD.ed.select([el.dataset.id]); KD.ed.reveal(el.dataset.id); return true; }
    if (name === 'run.reset') { stopTimer(); runReset(pg); RUN.on = false; RUN.cur = null; RUN.edge = null; RUN.env = null; RUN.out = []; RUN.err = null; RUN.done = false; RUN.steps = 0; KD.render(); KD.ui.renderPanel(); return true; }
    if (name === 'run.step') { stopTimer(); if (RUN.done || RUN.err) runReset(pg); runStep(pg); KD.render(); KD.ui.renderPanel(); return true; }
    if (name === 'run.play') { if (RUN.timer) { stopTimer(); KD.ui.renderPanel(); return true; } if (RUN.done || RUN.err || !RUN.on) runReset(pg); startTimer(); KD.ui.renderPanel(); return true; }
  },
  templates: TEMPLATES,
  exports: Object.entries(LANGS).map(([k, v]) => ({ id: 'flow-' + k, name: (k === 'pseudo' ? '' : t('Program · ', 'Program · ')) + v, ext: LEXT[k], mime: 'text/plain', run: pg => genCode(pg, k) })),
  mermaid: toMermaid, parseMermaid: src => parseMermaidFlow(src, 'flow'),
  stats: pg => `${pg.nodes.length} ${t('bloków', 'blocks')} · ${pg.edges.length} ${t('strzałek', 'arrows')}`,
  highlight: () => (RUN.on ? { node: RUN.cur, edge: RUN.edge } : null),
};
function stopTimer() { if (RUN.timer) clearInterval(RUN.timer); RUN.timer = null; }
function startTimer() { stopTimer(); const sp = +(KD.prefs.runSpeed || 5); RUN.timer = setInterval(() => KD.flowRunTick(), Math.round(1400 / sp)); }
KD.flowRunTick = (resume) => {
  const pg = KD.page(); if (pg.module !== 'flow') { stopTimer(); return; }
  if (resume && !RUN.timer) { runStep(pg); KD.render(); KD.ui.renderPanel(); return; }
  const ok = runStep(pg); if (!ok) stopTimer(); KD.render(); KD.ui.renderPanel();
};
KD.flowStop = stopTimer;
})();
