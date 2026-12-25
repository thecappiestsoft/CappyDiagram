/* CappyDiagram · język wyrażeń schematów blokowych: parser, interpreter i tłumaczenie na języki programowania */
'use strict';
(function () {
const { t } = KD;
const dict = o => Object.assign(Object.create(null), o); // słownik bez pól wbudowanych
const KW = dict({ mod: '%', div: 'div', and: '&&', or: '||', not: '!', i: '&&', oraz: '&&', lub: '||', nie: '!', xor: 'xor' });
const CONST = dict({ true: true, false: false, prawda: true, 'fałsz': false, falsz: false, pi: Math.PI });
const FN = dict({
  sqrt: Math.sqrt, pierwiastek: Math.sqrt, pierw: Math.sqrt, abs: Math.abs, floor: Math.floor, podloga: Math.floor, ceil: Math.ceil, sufit: Math.ceil, round: Math.round, zaokr: Math.round,
  min: Math.min, max: Math.max, int: x => Math.trunc(x), całkowita: x => Math.trunc(x), sin: Math.sin, cos: Math.cos, pow: Math.pow, potega: Math.pow, len: x => String(x == null ? '' : (Array.isArray(x) ? x.length : x)).length && (Array.isArray(x) ? x.length : String(x).length), dl: x => (Array.isArray(x) ? x.length : String(x).length),
  random: (a, b) => (b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a + 1))), losuj: (a, b) => (b === undefined ? Math.floor(Math.random() * a) : a + Math.floor(Math.random() * (b - a + 1))),
});
function lex(src) {
  const T = []; const s = String(src); let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(s[i + 1] || ''))) { let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++; T.push({ k: 'num', v: parseFloat(s.slice(i, j)) }); i = j; continue; }
    if (c === '"' || c === "'" || c === '„' || c === '”' || c === '“') { const end = c === '„' ? /[”"“]/ : new RegExp(c === '“' ? '[”"]' : c); let j = i + 1; while (j < s.length && !end.test(s[j])) j++; T.push({ k: 'str', v: s.slice(i + 1, j) }); i = j + 1; continue; }
    if (/[\p{L}_$]/u.test(c)) { let j = i; while (j < s.length && /[\p{L}\p{N}_$]/u.test(s[j])) j++; const w = s.slice(i, j); const lw = w.toLowerCase(); const prev = T[T.length - 1]; const valueBefore = prev && (prev.k !== 'op' || prev.v === ')' || prev.v === ']');
      if (KW[lw] !== undefined && (lw !== 'i' || valueBefore)) T.push({ k: 'op', v: KW[lw] }); else if (CONST[lw] !== undefined) T.push({ k: lw in { pi: 1 } ? 'num' : 'bool', v: CONST[lw] }); else T.push({ k: 'id', v: w }); i = j; continue; }
    const two = s.slice(i, i + 2);
    if (['<=', '>=', '!=', '==', '<>', ':=', '&&', '||', '+=', '-=', '*=', '/=', '++', '--', '**'].includes(two)) { T.push({ k: 'op', v: { '<>': '!=', '**': '^' }[two] || two }); i += 2; continue; }
    const map = { '←': ':=', '≠': '!=', '≤': '<=', '≥': '>=', '·': '*', '×': '*', '÷': '/', '−': '-', '¬': '!', '∧': '&&', '∨': '||' };
    if (map[c]) { T.push({ k: 'op', v: map[c] }); i++; continue; }
    if ('+-*/%^()<>=,[]!;'.includes(c)) { T.push({ k: 'op', v: c }); i++; continue; }
    throw new Error(t(`Nieznany znak „${c}”`, `Unknown character “${c}”`));
  }
  return T;
}
/** parser wyrażeń (rekurencyjny, z priorytetami) */
function parse(src, T = lex(src)) {
  let p = 0;
  const peek = () => T[p], eat = v => { const x = T[p]; if (!x || (v && x.v !== v)) throw new Error(t(`Oczekiwano „${v}”`, `Expected “${v}”`) + (x ? t(`, a jest „${x.v}”`, `, got “${x.v}”`) : '')); p++; return x; };
  const isOp = v => peek() && peek().k === 'op' && peek().v === v;
  function or() { let l = and(); while (isOp('||') || isOp('xor')) { const op = eat().v; l = { t: 'bin', op, l, r: and() }; } return l; }
  function and() { let l = not(); while (isOp('&&')) { eat(); l = { t: 'bin', op: '&&', l, r: not() }; } return l; }
  function not() { if (isOp('!')) { eat(); return { t: 'un', op: '!', e: not() }; } return cmp(); }
  function cmp() { let l = add(); while (peek() && peek().k === 'op' && ['=', '==', '!=', '<', '>', '<=', '>='].includes(peek().v)) { let op = eat().v; if (op === '=') op = '=='; l = { t: 'bin', op, l, r: add() }; } return l; }
  function add() { let l = mul(); while (isOp('+') || isOp('-')) { const op = eat().v; l = { t: 'bin', op, l, r: mul() }; } return l; }
  function mul() { let l = unary(); while (isOp('*') || isOp('/') || isOp('%') || isOp('div')) { const op = eat().v; l = { t: 'bin', op, l, r: unary() }; } return l; }
  function unary() { if (isOp('-')) { eat(); return { t: 'un', op: '-', e: unary() }; } if (isOp('+')) { eat(); return unary(); } return pow(); }
  function pow() { const b = prim(); if (isOp('^')) { eat(); return { t: 'bin', op: '^', l: b, r: unary() }; } return b; }
  function prim() {
    const x = peek(); if (!x) throw new Error(t('Niedokończone wyrażenie', 'Incomplete expression'));
    if (x.k === 'num') { p++; return { t: 'num', v: x.v }; }
    if (x.k === 'str') { p++; return { t: 'str', v: x.v }; }
    if (x.k === 'bool') { p++; return { t: 'bool', v: x.v }; }
    if (x.k === 'id') {
      p++;
      if (isOp('(')) { eat('('); const args = []; if (!isOp(')')) { args.push(or()); while (isOp(',')) { eat(); args.push(or()); } } eat(')'); return { t: 'call', f: x.v, args }; }
      let node = { t: 'var', n: x.v };
      while (isOp('[')) { eat('['); node = { t: 'idx', a: node, i: or() }; eat(']'); }
      return node;
    }
    if (x.k === 'op' && x.v === '(') { p++; const e = or(); eat(')'); return { t: 'par', e }; }
    throw new Error(t(`Nieoczekiwane „${x.v}”`, `Unexpected “${x.v}”`));
  }
  const e = or(); return { e, rest: T.slice(p) };
}
function expr(src) { const T = lex(src); const r = parse(src, T); if (r.rest.length) throw new Error(t(`Nadmiarowe „${r.rest[0].v}”`, `Unexpected “${r.rest[0].v}”`)); return r.e; }
/** instrukcje bloku operacji: przypisania, ++, +=, wywołania */
function statements(src) {
  const out = [];
  for (let line of String(src).split(/\n|;/)) {
    line = line.trim(); if (!line) continue;
    const T = lex(line); if (!T.length) continue;
    let p = 0, target = null;
    if (T[0].k === 'id') { // cel przypisania (zmienna lub element tablicy)
      // znajdź operator przypisania na najwyższym poziomie
      let depth = 0, k = -1;
      for (let j = 0; j < T.length; j++) { const x = T[j]; if (x.k === 'op' && (x.v === '(' || x.v === '[')) depth++; else if (x.k === 'op' && (x.v === ')' || x.v === ']')) depth--; else if (!depth && x.k === 'op' && [':=', '=', '+=', '-=', '*=', '/=', '++', '--'].includes(x.v)) { k = j; break; } }
      if (k > 0) {
        const lhs = parse('', T.slice(0, k)); if (lhs.rest.length) throw new Error(t('Błędna lewa strona przypisania', 'Invalid assignment target'));
        target = lhs.e; if (target.t !== 'var' && target.t !== 'idx') throw new Error(t('Przypisać można tylko do zmiennej', 'You can only assign to a variable'));
        const op = T[k].v;
        if (op === '++' || op === '--') { out.push({ k: 'set', to: target, e: { t: 'bin', op: op[0], l: target, r: { t: 'num', v: 1 } }, src: line }); continue; }
        const rr = parse('', T.slice(k + 1)); if (rr.rest.length) throw new Error(t(`Nadmiarowe „${rr.rest[0].v}”`, `Unexpected “${rr.rest[0].v}”`));
        const e = op.length === 2 && op !== ':=' ? { t: 'bin', op: op[0], l: target, r: rr.e } : rr.e;
        out.push({ k: 'set', to: target, e, src: line }); continue;
      }
      const r = parse(line, T);
      if (!r.rest.length && r.e.t === 'call') { out.push({ k: 'call', e: r.e, src: line }); continue; }
    }
    throw new Error(t(`To nie jest przypisanie: „${line}” (użyj np. x ← x + 1)`, `Not an assignment: “${line}” (use e.g. x ← x + 1)`));
  }
  return out;
}
const RX_IN = /^\s*(wczytaj|pobierz|czytaj|wprowadź|wprowadz|podaj|odczytaj|read|input|get|enter)\s*:?\s*(.+)$/i;
const RX_OUT = /^\s*(wypisz|wyświetl|wyswietl|pisz|drukuj|pokaż|pokaz|wydrukuj|print|write|output|display|show)\s*:?\s*(.*)$/i;
/** blok wejścia/wyjścia */
function ioOf(text) {
  const s = String(text).replace(/\n/g, ' ').trim();
  let m = RX_IN.exec(s); if (m) { const vars = splitArgs(m[2]).map(v => { const e = expr(v); if (e.t !== 'var' && e.t !== 'idx') throw new Error(t('Wczytać można tylko do zmiennej', 'Input goes into a variable')); return e; }); return { k: 'in', vars }; }
  m = RX_OUT.exec(s); if (m) return { k: 'out', items: m[2].trim() ? splitArgs(m[2]).map(expr) : [] };
  // bez słowa kluczowego – traktujemy jako wypisanie, jeśli to wyrażenie
  return { k: 'out', items: splitArgs(s).map(expr), guess: true };
}
function splitArgs(s) { const o = []; let d = 0, c = '', q = null; for (const ch of s) { if (q) { c += ch; if (ch === q || (q === '„' && /[”"]/.test(ch))) q = null; continue; } if ('"\'„'.includes(ch)) { q = ch; c += ch; continue; } if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { o.push(c.trim()); c = ''; continue; } c += ch; } if (c.trim()) o.push(c.trim()); return o; }

/* ---------- interpreter ---------- */
function evalE(e, env) {
  switch (e.t) {
    case 'num': case 'str': case 'bool': return e.v;
    case 'par': return evalE(e.e, env);
    case 'var': { if (!(e.n in env.vars)) { const k = Object.keys(env.vars).find(x => x.toLowerCase() === e.n.toLowerCase()); if (k) return env.vars[k]; throw new Error(t(`Zmienna „${e.n}” nie ma jeszcze wartości`, `Variable “${e.n}” has no value yet`)); } return env.vars[e.n]; }
    case 'idx': { const a = evalE(e.a, env), i = evalE(e.i, env); if (Array.isArray(a)) { if (a[i] === undefined) throw new Error(t(`Element ${i} tablicy nie ma wartości`, `Array element ${i} has no value`)); return a[i]; } if (typeof a === 'string') return a[i]; throw new Error(t('To nie jest tablica', 'Not an array')); }
    case 'un': { const v = evalE(e.e, env); return e.op === '-' ? -v : !truthy(v); }
    case 'call': { const f = FN[e.f.toLowerCase()]; if (!f) throw new Error(t(`Nieznana funkcja „${e.f}”`, `Unknown function “${e.f}”`)); return f(...e.args.map(a => evalE(a, env))); }
    case 'bin': {
      if (e.op === '&&') return truthy(evalE(e.l, env)) && truthy(evalE(e.r, env));
      if (e.op === '||') return truthy(evalE(e.l, env)) || truthy(evalE(e.r, env));
      const a = evalE(e.l, env), b = evalE(e.r, env);
      switch (e.op) {
        case '+': return typeof a === 'string' || typeof b === 'string' ? String(fmtV(a)) + String(fmtV(b)) : a + b;
        case '-': return a - b; case '*': return a * b;
        case '/': if (b === 0) throw new Error(t('Dzielenie przez zero', 'Division by zero')); return a / b;
        case 'div': if (b === 0) throw new Error(t('Dzielenie przez zero', 'Division by zero')); return Math.trunc(a / b);
        case '%': if (b === 0) throw new Error(t('Dzielenie przez zero', 'Division by zero')); return a % b;
        case '^': return Math.pow(a, b);
        case '==': return a == b; case '!=': return a != b; case '<': return a < b; case '>': return a > b; case '<=': return a <= b; case '>=': return a >= b;
        case 'xor': return truthy(a) !== truthy(b);
      }
    }
  }
  throw new Error('?');
}
const truthy = v => !!v;
function assign(to, v, env) {
  if (to.t === 'var') { const k = Object.keys(env.vars).find(x => x.toLowerCase() === to.n.toLowerCase()); env.vars[k || to.n] = v; return; }
  const holder = to.a; let arr;
  try { arr = evalE(holder, env); } catch (e) { arr = null; }
  if (!Array.isArray(arr)) { arr = []; assign(holder, arr, env); }
  const i = evalE(to.i, env); if (typeof i !== 'number' || i < 0 || i > 100000) throw new Error(t('Zły indeks tablicy', 'Bad array index')); arr[i] = v;
}
const fmtV = v => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : String(Math.round(v * 1e6) / 1e6)) : typeof v === 'boolean' ? (v ? t('prawda', 'true') : t('fałsz', 'false')) : Array.isArray(v) ? '[' + v.map(x => (x === undefined ? '·' : fmtV(x))).join(', ') + ']' : String(v));

/* ---------- tłumaczenie na języki ---------- */
const PREC = { '||': 1, xor: 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6, div: 6, '^': 7 };
const FNMAP = {
  py: { sqrt: 'math.sqrt', abs: 'abs', floor: 'math.floor', ceil: 'math.ceil', round: 'round', min: 'min', max: 'max', int: 'int', sin: 'math.sin', cos: 'math.cos', pow: 'pow', len: 'len', random: 'random.randint' },
  cpp: { sqrt: 'sqrt', abs: 'abs', floor: 'floor', ceil: 'ceil', round: 'round', min: 'min', max: 'max', int: '(int)', sin: 'sin', cos: 'cos', pow: 'pow', len: 'size', random: 'rand' },
  cs: { sqrt: 'Math.Sqrt', abs: 'Math.Abs', floor: 'Math.Floor', ceil: 'Math.Ceiling', round: 'Math.Round', min: 'Math.Min', max: 'Math.Max', int: '(int)', sin: 'Math.Sin', cos: 'Math.Cos', pow: 'Math.Pow', len: 'Length', random: 'rnd.Next' },
  java: { sqrt: 'Math.sqrt', abs: 'Math.abs', floor: 'Math.floor', ceil: 'Math.ceil', round: 'Math.round', min: 'Math.min', max: 'Math.max', int: '(int)', sin: 'Math.sin', cos: 'Math.cos', pow: 'Math.pow', len: 'length', random: 'rnd.nextInt' },
  js: { sqrt: 'Math.sqrt', abs: 'Math.abs', floor: 'Math.floor', ceil: 'Math.ceil', round: 'Math.round', min: 'Math.min', max: 'Math.max', int: 'Math.trunc', sin: 'Math.sin', cos: 'Math.cos', pow: 'Math.pow', len: 'length', random: 'randInt' },
};
const ALIAS = { pierwiastek: 'sqrt', pierw: 'sqrt', podloga: 'floor', sufit: 'ceil', zaokr: 'round', całkowita: 'int', potega: 'pow', dl: 'len', losuj: 'random' };
/** wyrażenie → kod w języku L (pseudo, py, cpp, cs, java, js) */
function emit(e, L, parentP = 0) {
  const r = x => emit(x, L, 0);
  switch (e.t) {
    case 'num': return String(e.v);
    case 'str': return L === 'pseudo' ? `„${e.v}”` : JSON.stringify(e.v);
    case 'bool': return L === 'py' ? (e.v ? 'True' : 'False') : L === 'pseudo' ? (e.v ? 'prawda' : 'fałsz') : String(e.v);
    case 'par': return '(' + r(e.e) + ')';
    case 'var': return e.n;
    case 'idx': return `${emit(e.a, L, 9)}[${r(e.i)}]`;
    case 'un': return e.op === '-' ? '-' + emit(e.e, L, 8) : L === 'py' ? 'not ' + emit(e.e, L, 8) : L === 'pseudo' ? 'nie ' + emit(e.e, L, 8) : '!' + emit(e.e, L, 8);
    case 'call': {
      const f = ALIAS[e.f.toLowerCase()] || e.f.toLowerCase(); const args = e.args.map(r);
      if (L === 'pseudo') return `${e.f}(${args.join(', ')})`;
      if (f === 'len') return L === 'py' ? `len(${args[0]})` : L === 'cpp' ? `${args[0]}.size()` : `${args[0]}.${FNMAP[L].len}`;
      if (f === 'int' && L !== 'py' && L !== 'js') return `(int)(${args[0]})`;
      if (f === 'pow' && L === 'js') return `(${args[0]} ** ${args[1]})`;
      if (f === 'random') { if (L === 'cpp') return args.length > 1 ? `(${args[0]} + rand() % (${args[1]} - ${args[0]} + 1))` : `(rand() % ${args[0]})`; if (L === 'py') return args.length > 1 ? `random.randint(${args[0]}, ${args[1]})` : `random.randrange(${args[0]})`; if (L === 'cs') return args.length > 1 ? `rnd.Next(${args[0]}, ${args[1]} + 1)` : `rnd.Next(${args[0]})`; if (L === 'java') return args.length > 1 ? `(${args[0]} + rnd.nextInt(${args[1]} - ${args[0]} + 1))` : `rnd.nextInt(${args[0]})`; return args.length > 1 ? `randInt(${args[0]}, ${args[1]})` : `randInt(0, ${args[0]} - 1)`; }
      return `${(FNMAP[L] || {})[f] || e.f}(${args.join(', ')})`;
    }
    case 'bin': {
      const p = PREC[e.op] || 5; let s;
      const l = emit(e.l, L, p), rr = emit(e.r, L, p + (e.op === '^' ? 0 : 1));
      if (e.op === '^') { s = L === 'py' || L === 'js' ? `${l} ** ${rr}` : L === 'pseudo' ? `${l}^${rr}` : L === 'cpp' ? `pow(${emit(e.l, L, 0)}, ${emit(e.r, L, 0)})` : L === 'cs' ? `Math.Pow(${emit(e.l, L, 0)}, ${emit(e.r, L, 0)})` : `Math.pow(${emit(e.l, L, 0)}, ${emit(e.r, L, 0)})`; return s; }
      const OPS = {
        pseudo: { '&&': 'i', '||': 'lub', '==': '=', '!=': '≠', '<=': '≤', '>=': '≥', '%': 'mod', div: 'div', xor: 'xor' },
        py: { '&&': 'and', '||': 'or', div: '//', xor: '!=' },
        cpp: { div: '/', xor: '!=' }, cs: { div: '/', xor: '^' }, java: { div: '/', xor: '^' }, js: { div: '/', '==': '===', '!=': '!==', xor: '!==' },
      };
      const op = (OPS[L] || {})[e.op] || e.op;
      if (e.op === 'div' && L === 'js') s = `Math.trunc(${emit(e.l, L, 0)} / ${emit(e.r, L, 0)})`;
      else if (e.op === 'div' && (L === 'cs' || L === 'java' || L === 'cpp')) s = `(int)(${l} / ${rr})`;
      else s = `${l} ${op} ${rr}`;
      return p < parentP ? `(${s})` : s;
    }
  }
  return '?';
}
/** zbiór zmiennych i informacji o typach */
function varsOf(e, acc) { if (!e) return acc; if (e.t === 'var') acc.add(e.n); if (e.t === 'idx') { acc.add('[]' + rootVar(e)); varsOf(e.i, acc); } for (const k of ['l', 'r', 'e', 'a']) if (e[k] && typeof e[k] === 'object') varsOf(e[k], acc); if (e.args) e.args.forEach(a => varsOf(a, acc)); return acc; }
const rootVar = e => (e.t === 'idx' ? rootVar(e.a) : e.n);
const hasReal = e => !!e && ((e.t === 'num' && !Number.isInteger(e.v)) || (e.t === 'bin' && e.op === '/') || (e.t === 'call' && /sqrt|pierw|sin|cos|pow|potega/i.test(e.f)) || ['l', 'r', 'e', 'a', 'i'].some(k => e[k] && typeof e[k] === 'object' && hasReal(e[k])) || (e.args || []).some(hasReal));
const hasStr = e => !!e && (e.t === 'str' || ['l', 'r', 'e'].some(k => e[k] && typeof e[k] === 'object' && hasStr(e[k])));

KD.X = { lex, expr, statements, ioOf, evalE, assign, fmtV, emit, varsOf, rootVar, hasReal, hasStr, RX_IN, RX_OUT, splitArgs, truthy };
})();
