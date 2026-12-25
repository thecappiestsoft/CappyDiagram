/* CappyDiagram · interfejs: menu, paleta, inspektor, panele, strony, okna dialogowe */
'use strict';
(function () {
const { t, esc, $, $$ } = KD;
const UI = KD.ui = {};

/* ---------- preferencje ---------- */
const STR = v => typeof v === 'string', PREFS = { dialect: ['mysql', 'pg', 'sqlite', 'mssql'], flowLang: ['pseudo', 'py', 'cpp', 'cs', 'java', 'js'], umlLang: ['cs', 'java', 'py', 'cpp', 'ts', 'php'], flowInput: STR, netCalc: STR, palQ: STR, lastExport: STR, palClosed: {}, runSpeed: v => v >= 1 && v <= 10 && typeof v !== 'object', expOpts: KD.OUT_OPTS, printOpts: KD.OUT_OPTS };
KD.prefs = (() => { try { return KD.cleanPrefs(JSON.parse(localStorage.getItem('kapidiagram.prefs')), PREFS); } catch (e) { return {}; } })();
KD.savePrefs = () => { try { localStorage.setItem('kapidiagram.prefs', JSON.stringify(KD.prefs)); } catch (e) { } };

/* ---------- ikony kształtów ---------- */
const iconCache = {};
UI.shapeIcon = (type, size = 34) => {
  const k = type + '|' + size + '|' + KD.lang; if (iconCache[k]) return iconCache[k];
  const S = KD.SH[type]; if (!S) return '';
  const n = KD.newNode(type, 0, 0); if (type === 'uml.lifeline' || type === 'uml.actorline') n.h = 150; if (type === 'uml.fork') n.h = 10; if (type === 'g.text') n.text = 'Aa';
  const ex = S.outer ? S.outer(n, null) : n; const pad = 4; const vx = Math.min(0, ex.x - n.x) - pad, vy = -pad, vw = Math.max(n.w, ex.w) + pad * 2, vh = Math.max(n.h, ex.h) + pad * 2;
  let inner = KD.drawNodeInner(n, { flat: true });
  if (type === 'g.text') inner = `<text x="${n.w / 2}" y="${n.h / 2 + 9}" text-anchor="middle" font-size="26" font-weight="700" fill="currentColor">Aa</text>`;
  return (iconCache[k] = `<svg width="${size}" height="${size}" viewBox="${vx} ${vy} ${vw} ${vh}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${inner}</svg>`);
};
UI.clearIcons = () => { for (const k in iconCache) delete iconCache[k]; };

/* ---------- podświetlanie kodu ---------- */
const KW = {
  sql: /\b(CREATE|TABLE|PRIMARY|KEY|FOREIGN|REFERENCES|NOT|NULL|UNIQUE|DEFAULT|AUTO_INCREMENT|AUTOINCREMENT|IDENTITY|GENERATED|ALWAYS|AS|ON|DELETE|CASCADE|SET|RESTRICT|ENGINE|CHARSET|PRAGMA|INT|INTEGER|VARCHAR|NVARCHAR|CHAR|TEXT|DATE|DATETIME|DATETIME2|TIMESTAMP|DECIMAL|BOOLEAN|BIT|SMALLINT|TINYINT|BIGINT|FLOAT|DOUBLE|REAL|YEAR|TIME|UNSIGNED|ENUM|BLOB|BYTEA|JSON|JSONB)\b/gi,
  code: /\b(public|private|protected|internal|static|abstract|virtual|override|class|interface|enum|struct|extends|implements|import|from|using|namespace|return|void|new|this|self|def|pass|if|else|elif|while|for|do|in|and|or|not|true|false|True|False|None|null|int|double|float|bool|boolean|string|String|var|let|const|function|export|throw|try|catch|include|cout|cin|endl|std|print|input|console|Scanner|Math|program|koniec|jeżeli|jezeli|to|wypisz|wczytaj|dopóki|wykonuj|powtarzaj|w|przeciwnym|razie|mod|div|lub|nie|i|then|end|repeat|read|write)\b/g,
};
KD.hl = (code, lang) => {
  const src = esc(code).replace(/&#39;/g, "'"); const toks = []; // apostrof w treści elementu jest bezpieczny, a jest potrzebny do rozpoznania tekstów
  const keep = (s, cls) => { toks.push(`<span class="${cls}">${s}</span>`); return `\u0001${toks.length - 1}\u0002`; };
  let s = src.replace(/(--[^\n]*|\/\/[^\n]*|#(?!include)[^\n]*)/g, m => keep(m, 'c-com'));
  s = s.replace(/(&quot;.*?&quot;|'[^'\n]*'|„[^”\n]*”)/g, m => keep(m, 'c-str'));
  s = s.replace(lang === 'sql' ? KW.sql : KW.code, m => keep(m, 'c-kw'));
  s = s.replace(/\b(\d+(?:\.\d+)?)\b/g, m => keep(m, 'c-num'));
  return s.replace(/\u0001(\d+)\u0002/g, (_, i) => toks[+i]);
};

/* ---------- powiadomienia, menu, okna ---------- */
UI.toast = (msg, kind = '') => { const box = $('#toasts'); const d = document.createElement('div'); d.className = 'toast ' + kind; d.innerHTML = esc(msg); box.appendChild(d); setTimeout(() => d.classList.add('out'), kind === 'err' ? 5200 : 2600); setTimeout(() => d.remove(), kind === 'err' ? 5700 : 3100); };
UI.copy = txt => { navigator.clipboard.writeText(txt).then(() => UI.toast('📋 ' + t('Skopiowano', 'Copied'))).catch(() => UI.toast('⛔ ' + t('Nie udało się skopiować', 'Copy failed'), 'err')); };
UI.closeMenus = () => { $$('.menu').forEach(m => m.remove()); $$('.tb-menu.open').forEach(b => b.classList.remove('open')); };
UI.menuAt = (x, y, items, opts = {}) => {
  UI.closeMenus(); const m = document.createElement('div'); m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map((it, i) => it === '-' ? '<div class="m-sep"></div>' : it.head ? `<div class="m-head">${esc(it.head)}</div>` : `<button class="m-it${it.danger ? ' danger' : ''}${it.on === false ? ' off' : ''}${it.checked ? ' chk' : ''}" data-i="${i}" role="menuitem"${it.disabled ? ' disabled' : ''}><span class="m-ic">${it.icon || ''}</span><span class="m-l">${esc(it.label)}</span>${it.key ? `<span class="m-k">${esc(it.key)}</span>` : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = m.getBoundingClientRect(); m.style.left = Math.max(4, Math.min(x, innerWidth - r.width - 6)) + 'px'; m.style.top = Math.max(4, Math.min(y, innerHeight - r.height - 6)) + 'px';
  m.addEventListener('click', ev => { const b = ev.target.closest('[data-i]'); if (!b) return; const it = items[+b.dataset.i]; UI.closeMenus(); if (it && typeof it.on === 'function') it.on(); });
  setTimeout(() => { const f = m.querySelector('.m-it'); if (f && opts.focus) f.focus(); }, 10);
  return m;
};
document.addEventListener('pointerdown', ev => { if (!ev.target.closest('.menu') && !ev.target.closest('.tb-menu')) UI.closeMenus(); }, true);
UI.modal = (html, cls = '') => {
  UI.closeModal(); const w = document.createElement('div'); w.className = 'modal-wrap'; w.innerHTML = `<div class="modal ${cls}" role="dialog" aria-modal="true">${html}</div>`; document.body.appendChild(w);
  w.addEventListener('pointerdown', ev => { if (ev.target === w && !cls.includes('sticky')) UI.closeModal(); });
  w.addEventListener('click', ev => { if (ev.target.closest('[data-close]')) UI.closeModal(); });
  return w.firstElementChild;
};
UI.closeModal = () => { $$('.modal-wrap').forEach(m => m.remove()); };
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('.modal-wrap')) { UI.closeModal(); ev.stopPropagation(); } }, true);
UI.pick = (title, opts, cb) => { const m = UI.modal(`<div class="mh">${esc(title)}<button class="btn xs ghost" data-close>✕</button></div><div class="mb pick">${opts.map(([v, l]) => `<button class="btn" data-v="${esc(v)}">${esc(l)}</button>`).join('')}</div>`, 'small'); m.addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (b) { UI.closeModal(); cb(b.dataset.v); } }); };
UI.textPrompt = (title, val, cb, ph = '') => {
  const m = UI.modal(`<div class="mh">${esc(title)}<button class="btn xs ghost" data-close>✕</button></div><div class="mb"><textarea class="mono big" rows="12" spellcheck="false" placeholder="${esc(ph)}">${esc(val)}</textarea></div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-ok>${t('Wczytaj', 'Load')}</button></div>`);
  const ta = m.querySelector('textarea'); ta.focus();
  m.querySelector('[data-ok]').onclick = () => { const v = ta.value; UI.closeModal(); try { cb(v); } catch (e) { UI.toast('⛔ ' + e.message, 'err'); } };
};
UI.ask = (title, val, cb) => { const m = UI.modal(`<div class="mh">${esc(title)}</div><div class="mb"><input class="big" value="${esc(val)}"></div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-ok>OK</button></div>`, 'small'); const i = m.querySelector('input'); i.focus(); i.select(); const ok = () => { const v = i.value.trim(); UI.closeModal(); if (v) cb(v); }; m.querySelector('[data-ok]').onclick = ok; i.onkeydown = e => { if (e.key === 'Enter') ok(); }; };
UI.confirm = (title, msg, cb, okLbl) => { const m = UI.modal(`<div class="mh">${esc(title)}</div><div class="mb"><p>${msg}</p></div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri danger" data-ok>${esc(okLbl || 'OK')}</button></div>`, 'small'); m.querySelector('[data-ok]').onclick = () => { UI.closeModal(); cb(); }; };
UI.pickImage = n => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { if (!i.files[0]) return; const url = await KD.readFileAs(i.files[0], 'url'); const img = new Image(); img.onload = () => KD.change(() => { n.d.src = url; n.h = Math.round(n.w * img.naturalHeight / Math.max(1, img.naturalWidth)); }); img.src = url; }; i.click(); };

/* ---------- pasek górny ---------- */
UI.renderTop = () => {
  $('#title').value = KD.P.title;
  $('#title').style.width = Math.max(140, Math.min(380, KD.measure(KD.P.title, 15, true) + 30)) + 'px';
  $('#langBtn').textContent = KD.lang.toUpperCase();
  $$('[data-l]').forEach(el => { const [pl, en] = el.dataset.l.split('|'); if (el.dataset.lt === 'title') el.title = t(pl, en); else el.textContent = t(pl, en); });
  $$('[data-tool]').forEach(b => b.classList.toggle('on', KD.ed.tool === b.dataset.tool));
  $('#undoBtn').disabled = !KD.hist.undo.length; $('#redoBtn').disabled = !KD.hist.redo.length;
};
const MENUS = {
  file: () => [
    { icon: '🆕', label: t('Nowy projekt…', 'New project…'), key: '', on: () => UI.start() },
    { icon: '📂', label: t('Otwórz…', 'Open…'), key: 'Ctrl+O', on: () => KD.app.open() },
    { icon: '💾', label: t('Zapisz', 'Save'), key: 'Ctrl+S', on: () => KD.app.save() },
    { icon: '📑', label: t('Zapisz jako…', 'Save as…'), key: 'Ctrl+Shift+S', on: () => KD.app.save(true) },
    '-', { icon: '📥', label: t('Importuj…', 'Import…'), on: () => UI.importDlg() }, { icon: '📤', label: t('Eksportuj…', 'Export…'), key: 'Ctrl+E', on: () => UI.exportDlg() },
    '-', { icon: '🖨️', label: t('Drukuj…', 'Print…'), key: 'Ctrl+P', on: () => UI.printDlg() },
    { icon: '📋', label: t('Kopiuj obraz strony', 'Copy page image'), on: () => KD.io.copyImage() },
  ],
  edit: () => [
    { icon: '↶', label: t('Cofnij', 'Undo'), key: 'Ctrl+Z', on: UI.undo }, { icon: '↷', label: t('Ponów', 'Redo'), key: 'Ctrl+Y', on: UI.redo }, '-',
    { icon: '✂️', label: t('Wytnij', 'Cut'), key: 'Ctrl+X', on: () => KD.ed.copy(true) }, { icon: '📄', label: t('Kopiuj', 'Copy'), key: 'Ctrl+C', on: () => KD.ed.copy() }, { icon: '📋', label: t('Wklej', 'Paste'), key: 'Ctrl+V', on: () => KD.ed.paste() }, { icon: '⧉', label: t('Duplikuj', 'Duplicate'), key: 'Ctrl+D', on: KD.ed.duplicate },
    '-', { icon: '☑️', label: t('Zaznacz wszystko', 'Select all'), key: 'Ctrl+A', on: KD.ed.selectAll }, { icon: '🗑', label: t('Usuń zaznaczone', 'Delete selection'), key: 'Del', on: KD.ed.remove },
  ],
  view: () => { const pg = KD.page(); return [
    { icon: '🔍', label: t('Dopasuj do okna', 'Fit to window'), key: 'Ctrl+0', on: () => KD.ed.fit() }, { icon: '➕', label: t('Powiększ', 'Zoom in'), key: 'Ctrl++', on: () => KD.ed.zoomAt(KD.page().view.z * 1.2) }, { icon: '➖', label: t('Pomniejsz', 'Zoom out'), key: 'Ctrl+-', on: () => KD.ed.zoomAt(KD.page().view.z / 1.2) }, { icon: '1:1', label: '100%', on: () => KD.ed.zoomAt(1) },
    '-', { icon: pg.opts.grid ? '✅' : '⬜', label: t('Siatka', 'Grid'), key: 'G', on: () => togglePage('grid') }, { icon: pg.opts.snap ? '✅' : '⬜', label: t('Przyciąganie do siatki', 'Snap to grid'), on: () => togglePage('snap') }, { icon: KD.prefs.mini !== false ? '✅' : '⬜', label: t('Minimapa', 'Minimap'), key: 'M', on: () => { KD.prefs.mini = KD.prefs.mini === false; KD.savePrefs(); KD.render(); } },
    { icon: document.body.classList.contains('dark') ? '☀️' : '🌙', label: document.body.classList.contains('dark') ? t('Tryb jasny', 'Light mode') : t('Tryb ciemny', 'Dark mode'), on: () => KD.app.theme() },
    { icon: KD.prefs.panels === false ? '⬜' : '✅', label: t('Panel boczny', 'Side panel'), on: () => { KD.prefs.panels = KD.prefs.panels === false; KD.savePrefs(); document.body.classList.toggle('noside', KD.prefs.panels === false); KD.render(); } },
  ]; },
  arrange: () => { const ns = KD.ed.selNodes(); const ch = f => () => KD.change(f); return [
    { icon: '🪄', label: t('Ułóż automatycznie (z góry na dół)', 'Auto layout (top to bottom)'), on: () => UI.autoLayout('TB') }, { icon: '🪄', label: t('Ułóż automatycznie (od lewej)', 'Auto layout (left to right)'), on: () => UI.autoLayout('LR') },
    '-', { head: t('Wyrównaj zaznaczone', 'Align selection') },
    { icon: '⫷', label: t('Do lewej', 'Left'), on: ch(() => KD.align(ns, 'l')), disabled: ns.length < 2 }, { icon: '⫼', label: t('Do środka (poziomo)', 'Center'), on: ch(() => KD.align(ns, 'c')), disabled: ns.length < 2 }, { icon: '⫸', label: t('Do prawej', 'Right'), on: ch(() => KD.align(ns, 'r')), disabled: ns.length < 2 },
    { icon: '⫠', label: t('Do góry', 'Top'), on: ch(() => KD.align(ns, 't')), disabled: ns.length < 2 }, { icon: '⫟', label: t('Do środka (pionowo)', 'Middle'), on: ch(() => KD.align(ns, 'm')), disabled: ns.length < 2 }, { icon: '⫡', label: t('Do dołu', 'Bottom'), on: ch(() => KD.align(ns, 'b')), disabled: ns.length < 2 },
    '-', { icon: '↔️', label: t('Rozłóż równo poziomo', 'Distribute horizontally'), on: ch(() => KD.distribute(ns, 'h')), disabled: ns.length < 3 }, { icon: '↕️', label: t('Rozłóż równo pionowo', 'Distribute vertically'), on: ch(() => KD.distribute(ns, 'v')), disabled: ns.length < 3 }, { icon: '⬛', label: t('Ten sam rozmiar', 'Same size'), on: ch(() => KD.sameSize(ns)), disabled: ns.length < 2 },
    '-', { icon: '⬆️', label: t('Na wierzch', 'Bring to front'), on: () => KD.ed.order(true), disabled: !ns.length }, { icon: '⬇️', label: t('Na spód', 'Send to back'), on: () => KD.ed.order(false), disabled: !ns.length },
  ]; },
  help: () => [
    { icon: '⌨️', label: t('Skróty i wskazówki', 'Shortcuts & tips'), key: 'F1', on: UI.help }, { icon: '🦫', label: t('Ekran startowy', 'Start screen'), on: () => UI.start() },
    { icon: 'ℹ️', label: t('O programie', 'About'), on: UI.about },
  ],
};
function togglePage(k) { const pg = KD.page(); pg.opts[k] = !pg.opts[k]; KD.dirty(); KD.render(); if (k === 'grid') UI.status(); }
UI.autoLayout = (dir) => { const pg = KD.page(); const d = dir || (pg.module === 'er' || pg.module === 'net' ? (pg.module === 'er' ? 'LR' : 'TB') : 'TB'); KD.change(() => KD.autoLayout(pg, { dir: d, gapX: pg.module === 'er' ? 90 : 60, gapY: pg.module === 'er' ? 50 : pg.module === 'net' ? 90 : 56 })); setTimeout(() => KD.ed.fit(), 20); };
UI.undo = () => { if (KD.undo()) { KD.ed.prune(); KD.autosize(); KD.dirty(); UI.renderAll(); } };
UI.redo = () => { if (KD.redo()) { KD.ed.prune(); KD.autosize(); KD.dirty(); UI.renderAll(); } };
UI.shortcut = k => { if (k === 'g') { togglePage('grid'); return true; } if (k === 'm') { KD.prefs.mini = KD.prefs.mini === false; KD.savePrefs(); KD.render(); return true; } if (k === 'h') { KD.ed.tool = KD.ed.tool === 'hand' ? 'select' : 'hand'; UI.renderTop(); $('#stage').classList.toggle('grab', KD.ed.tool === 'hand'); return true; } if (k === 'v') { KD.ed.tool = 'select'; UI.renderTop(); $('#stage').classList.remove('grab'); return true; } return false; };

/* ---------- paleta ---------- */
UI.renderPalette = () => {
  const pg = KD.page(); const mod = KD.mod(pg); const q = (KD.prefs.palQ || '').toLowerCase().trim(); const closed = KD.prefs.palClosed || {};
  const groups = mod.palette().concat([{ name: t('Ogólne', 'General'), items: KD.GEN_PALETTE, gen: true }]);
  const html = groups.map(g => {
    const items = g.items.filter(ty => KD.SH[ty] && (!q || KD.SH[ty].name().toLowerCase().includes(q) || ty.includes(q)));
    if (!items.length) return '';
    const key = mod.id + ':' + g.name; const isClosed = closed[key] && !q;
    return `<div class="pal-g${isClosed ? ' closed' : ''}"><button class="pal-h" data-pg="${esc(key)}"><span>${esc(g.name)}</span><i>▾</i></button><div class="pal-items">${items.map(ty => `<button class="pal-it" draggable="true" data-shape="${ty}" title="${esc(KD.SH[ty].name())} – ${t('kliknij lub przeciągnij', 'click or drag')}">${UI.shapeIcon(ty, 38)}<span>${esc(KD.SH[ty].name())}</span></button>`).join('')}</div></div>`;
  }).join('') || `<div class="hint">${t('Brak wyników.', 'No results.')}</div>`;
  $('#palList').innerHTML = html;
  $('#palMod').innerHTML = `<span class="pm-ic" style="background:${mod.color}">${mod.icon}</span><span>${esc(mod.name())}</span>`;
};

/* ---------- inspektor ---------- */
const COLORS = ['#ffffff', '#f1f5f9', '#fee2e2', '#ffedd5', '#fef3c7', '#dcfce7', '#ccfbf1', '#e0f2fe', '#dbeafe', '#e0e7ff', '#ede9fe', '#fce7f3', '#475569', '#dc2626', '#ea580c', '#d97706', '#16a34a', '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#7c3aed', '#db2777', '#1e293b'];
function colorRow(key, val, label, allowNone) {
  return `<div class="fld"><span>${label}</span><div class="colors">${allowNone ? `<button class="sw none${val === 'none' ? ' on' : ''}" data-setk="${key}" data-v="none" title="${t('brak', 'none')}"></button>` : ''}${COLORS.map(c => `<button class="sw${val === c ? ' on' : ''}" style="background:${c}" data-setk="${key}" data-v="${c}" title="${c}"></button>`).join('')}<label class="sw pick" title="${t('inny kolor', 'custom colour')}"><input type="color" data-k="${key}" value="${/^#[0-9a-f]{6}$/i.test(val) ? val : '#ffffff'}"></label></div></div>`;
}
function nodeStyleSec(nodes) {
  const n = nodes[0]; const st = KD.stOf(n); const S = KD.SH[n.type];
  const custom = ['er.entity'].includes(n.type) || n.type.startsWith('net.');
  let s = `<div class="ins-sec"><div class="ins-h">🎨 ${t('Wygląd', 'Style')}</div>`;
  if (!custom) s += colorRow('st.fill', st.fill, t('Wypełnienie', 'Fill'), true) + colorRow('st.stroke', st.stroke, t('Obramowanie', 'Border'), true);
  if (!n.type.startsWith('net.') && n.type !== 'er.entity') s += colorRow('st.color', st.color, t('Tekst', 'Text'));
  if (!S.noText || n.type.startsWith('net.')) s += `<div class="row2"><label class="fld">${t('Rozmiar tekstu', 'Font size')}<input type="number" min="8" max="48" data-k="st.fs" data-num="1" value="${st.fs}"></label><div class="fld"><span>${t('Styl', 'Style')}</span><div class="seg"><button class="${st.bold ? 'on' : ''}" data-tog="st.bold"><b>B</b></button><button class="${st.italic ? 'on' : ''}" data-tog="st.italic"><i>I</i></button>${['l', 'c', 'r'].map(a => `<button class="${st.align === a ? 'on' : ''}" data-setk="st.align" data-v="${a}">${{ l: '⇤', c: '⇔', r: '⇥' }[a]}</button>`).join('')}</div></div></div>`;
  if (!custom) s += `<div class="row2"><label class="fld">${t('Grubość linii', 'Line width')}<input type="number" min="0" max="8" step="0.5" data-k="st.sw" data-num="1" value="${st.sw}"></label><label class="fld">${t('Przezroczystość', 'Opacity')}<input type="range" min="0.2" max="1" step="0.05" data-k="st.op" data-num="1" value="${st.op}"></label></div><div class="row"><label class="chk"><input type="checkbox" data-k="st.shadow"${st.shadow ? ' checked' : ''}> ${t('cień', 'shadow')}</label><label class="chk"><input type="checkbox" data-k="st.dash" data-on="6 4" data-off=""${st.dash ? ' checked' : ''}> ${t('linia przerywana', 'dashed')}</label>${S.geo === 'round' ? `<label class="fld inl">${t('zaokr.', 'radius')}<input type="number" min="0" max="60" data-k="st.r" data-num="1" value="${st.r}"></label>` : ''}</div>`;
  s += `<div class="row"><button class="btn xs" data-act="resetStyle">↺ ${t('Domyślny wygląd', 'Default style')}</button><button class="btn xs" data-act="copyStyle">🖌 ${t('Kopiuj styl', 'Copy style')}</button>${UI.styleClip ? `<button class="btn xs" data-act="pasteStyle">🖌 ${t('Wklej styl', 'Paste style')}</button>` : ''}</div></div>`;
  return s;
}
function geomSec(nodes) {
  if (nodes.length !== 1) return '';
  const n = nodes[0];
  return `<div class="ins-sec"><div class="ins-h">📐 ${t('Położenie i rozmiar', 'Position & size')}</div><div class="row4">${[['x', 'X'], ['y', 'Y'], ['w', t('Szer.', 'W')], ['h', t('Wys.', 'H')]].map(([k, l]) => `<label class="fld">${l}<input type="number" data-k="${k}" data-num="1" value="${Math.round(n[k])}"${KD.SH[n.type].auto && k === 'h' ? ' disabled' : ''}></label>`).join('')}</div><label class="chk"><input type="checkbox" data-k="lock"${n.lock ? ' checked' : ''}> 🔒 ${t('zablokuj położenie', 'lock position')}</label></div>`;
}
function edgeSec(e, pg) {
  const mod = KD.mod(pg); const st = KD.estOf(e); const ET = KD.ET[e.type] || {};
  const types = [...new Set((mod.edgeTypes || []).concat(e.type))];
  const ends = ET.ends ? null : [e.d.se || ET.s, e.d.ee || ET.e];
  let s = `<div class="ins-sec"><div class="ins-h">↗️ ${t('Połączenie', 'Connection')}</div><label class="fld">${t('Rodzaj', 'Type')}<select data-act-change="edgeType">${types.map(ty => `<option value="${ty}"${ty === e.type ? ' selected' : ''}>${esc(KD.ET[ty].name())}</option>`).join('')}</select></label>`;
  if (e.type !== 'er.rel') s += `<label class="fld">${t('Etykieta', 'Label')}<input data-k="text" value="${esc(e.text || '')}"></label>`;
  if (ends) s += `<div class="row2"><label class="fld">${t('Początek', 'Start')}<select data-k="d.se">${KD.ENDS().map(([v, l]) => `<option value="${v}"${ends[0] === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label><label class="fld">${t('Koniec', 'End')}<select data-k="d.ee">${KD.ENDS().map(([v, l]) => `<option value="${v}"${ends[1] === v ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>`;
  if (e.type.startsWith('g.')) s += `<div class="row2"><label class="fld">${t('Napis przy początku', 'Start label')}<input data-k="sl" value="${esc(e.sl || '')}"></label><label class="fld">${t('Napis przy końcu', 'End label')}<input data-k="tl" value="${esc(e.tl || '')}"></label></div>`;
  if (!ET.custom || e.type === 'er.rel') s += `<div class="hint">✋ ${t('Przeciągnij odcinek zaznaczonego połączenia (uchwyt na środku odcinka), aby go przesunąć.', 'Drag a segment of the selected connection (handle in its middle) to move it.')}</div><div class="fld"><span>${t('Prowadzenie linii', 'Routing')}</span><div class="seg">${[['', t('auto', 'auto')], ['orth', '⌐ ' + t('łamana', 'elbow')], ['straight', '／ ' + t('prosta', 'straight')], ['curve', '∿ ' + t('łuk', 'curve')]].map(([v, l]) => `<button class="${(e.st.route || '') === v ? 'on' : ''}" data-setk="st.route" data-v="${v}">${l}</button>`).join('')}</div></div>`;
  s += colorRow('st.stroke', st.stroke, t('Kolor', 'Colour')) + `<div class="row2"><label class="fld">${t('Grubość', 'Width')}<input type="number" min="0.5" max="8" step="0.5" data-k="st.sw" data-num="1" value="${st.sw}"></label><label class="chk"><input type="checkbox" data-k="st.dash" data-on="7 5" data-off=""${st.dash ? ' checked' : ''}> ${t('przerywana', 'dashed')}</label></div><div class="row">${e.mid ? `<button class="btn xs" data-act="autoRoute">↺ ${t('Trasa automatyczna', 'Automatic route')}</button>` : ''}<button class="btn xs" data-act="swapEdge">⇄ ${t('Odwróć kierunek', 'Reverse direction')}</button><button class="btn xs danger" data-act="del">🗑 ${t('Usuń', 'Delete')}</button></div></div>`;
  return s;
}
function pageSec(pg) {
  const mod = KD.mod(pg);
  return `<div class="ins-sec"><div class="ins-h">📄 ${t('Strona', 'Page')}</div><label class="fld">${t('Nazwa strony', 'Page name')}<input data-pg-name value="${esc(pg.name)}"></label><div class="mod-badge" style="--mc:${mod.color}">${mod.icon} ${esc(mod.name())}</div><div class="row"><label class="chk"><input type="checkbox" data-pk="grid"${pg.opts.grid ? ' checked' : ''}> ${t('siatka', 'grid')}</label><label class="chk"><input type="checkbox" data-pk="snap"${pg.opts.snap ? ' checked' : ''}> ${t('przyciąganie', 'snap')}</label></div>${colorRow('pg.bg', pg.opts.bg || '', t('Tło strony', 'Page background'), false)}<div class="row"><button class="btn sm" data-act="layoutTB">🪄 ${t('Ułóż ↓', 'Layout ↓')}</button><button class="btn sm" data-act="layoutLR">🪄 ${t('Ułóż →', 'Layout →')}</button><button class="btn sm" data-act="fit">🔍 ${t('Dopasuj', 'Fit')}</button></div><div class="stats">${esc(mod.stats ? mod.stats(pg) : '')}</div></div>` + (mod.inspector && mod.inspector.page ? mod.inspector.page(pg) : '') +
    `<div class="ins-sec tips"><div class="ins-h">💡 ${t('Podpowiedzi', 'Tips')}</div><ul>${tipsFor(pg).map(x => `<li>${x}</li>`).join('')}</ul></div>`;
}
function tipsFor(pg) {
  const common = [t('Przeciągnij element z palety albo kliknij go, aby dodać.', 'Drag an element from the palette or click it to add.'), t('Najedź na element i przeciągnij <b>niebieską strzałkę</b> na inny element, aby je połączyć. Kliknięcie strzałki dodaje następny element.', 'Hover an element and drag the <b>blue arrow</b> onto another one to connect them. Clicking the arrow adds the next element.'), t('Dwuklik – edycja tekstu. Kółko myszy – przewijanie, Ctrl + kółko – powiększenie.', 'Double-click – edit text. Wheel – scroll, Ctrl + wheel – zoom.')];
  const m = { er: [t('Związek tworzysz, przeciągając strzałkę z tabeli do tabeli – klucz obcy doda się sam. Najedź na linię, aby zobaczyć liczebności.', 'Create a relationship by dragging the arrow from table to table – the foreign key is added automatically. Hover a line to see cardinalities.')], uml: [t('Po połączeniu dwóch klas wybierz rodzaj relacji z paska, który się pojawi.', 'After connecting two classes, pick the relation type from the bar that appears.')], flow: [t('Zakładka ▶ Uruchom wykonuje algorytm krok po kroku, a ⌨️ Kod zamienia go na program.', 'The ▶ Run tab executes the algorithm step by step, and ⌨️ Code turns it into a program.')], net: [t('Zakładka 📋 Adresacja sprawdza adresy IP i tworzy tabelę adresacji.', 'The 📋 Addressing tab checks IP addresses and builds the addressing table.')] }[pg.module] || [];
  return m.concat(common);
}
UI.renderInspector = () => {
  const el = $('#insp'); const pg = KD.page(); const mod = KD.mod(pg); const nodes = KD.ed.selNodes(), edges = KD.ed.selEdges();
  let h = '';
  if (nodes.length === 1 && !edges.length) {
    const n = nodes[0]; const S = KD.SH[n.type];
    const modHtml = (KD.MOD[pg.module].inspector && KD.MOD[pg.module].inspector.node ? KD.MOD[pg.module].inspector.node(n) : '') || anyModNode(n);
    h += `<div class="ins-title"><span class="ins-ic">${UI.shapeIcon(n.type, 26)}</span><b>${esc(S.name())}</b><button class="btn xs ghost danger" data-act="del" title="${t('Usuń', 'Delete')}">🗑</button></div>`;
    if (!modHtml && !S.noText) h += `<div class="ins-sec"><label class="fld">${t('Tekst', 'Text')}<textarea data-k="text" rows="${Math.min(6, Math.max(2, String(n.text).split('\n').length + 1))}" spellcheck="false">${esc(n.text)}</textarea></label></div>`;
    h += modHtml + nodeStyleSec(nodes) + geomSec(nodes);
  } else if (nodes.length > 1 || (nodes.length && edges.length)) {
    h += `<div class="ins-title"><b>${t('Zaznaczono', 'Selected')}: ${nodes.length + edges.length}</b><button class="btn xs ghost danger" data-act="del">🗑</button></div><div class="ins-sec"><div class="ins-h">${t('Wyrównaj', 'Align')}</div><div class="seg wide">${[['l', '⫷'], ['c', '⫼'], ['r', '⫸'], ['t', '⫠'], ['m', '⫟'], ['b', '⫡']].map(([k, i]) => `<button data-act="align" data-v="${k}" title="${k}">${i}</button>`).join('')}</div><div class="row"><button class="btn xs" data-act="dist" data-v="h">↔ ${t('rozłóż', 'distribute')}</button><button class="btn xs" data-act="dist" data-v="v">↕ ${t('rozłóż', 'distribute')}</button><button class="btn xs" data-act="same">⬛ ${t('ten sam rozmiar', 'same size')}</button></div></div>` + (nodes.length ? nodeStyleSec(nodes) : '');
  } else if (edges.length === 1) {
    const e = edges[0]; const modHtml = mod.inspector && mod.inspector.edge ? mod.inspector.edge(e, pg) : '';
    h += `<div class="ins-title"><span class="ins-ic">${KD.edgeIcon(e.type)}</span><b>${esc((KD.ET[e.type] || {}).name ? KD.ET[e.type].name() : '')}</b></div>` + modHtml + edgeSec(e, pg);
  } else if (edges.length > 1) {
    h += `<div class="ins-title"><b>${t('Połączenia', 'Connections')}: ${edges.length}</b><button class="btn xs ghost danger" data-act="del">🗑</button></div>` + colorRow('st.stroke', KD.estOf(edges[0]).stroke, t('Kolor', 'Colour'));
  } else h += pageSec(pg);
  el.innerHTML = h;
};
function anyModNode(n) { const m = KD.MOD[(KD.SH[n.type] || {}).mod]; return m && m.inspector && m.inspector.node ? m.inspector.node(n) : ''; }
UI.renderSide = () => {
  const pg = KD.page(); const mod = KD.mod(pg); const tabs = [{ id: 'props', icon: '⚙️', name: () => t('Właściwości', 'Properties') }].concat(mod.panels || []);
  if (!tabs.find(x => x.id === UI.tab)) UI.tab = 'props';
  $('#sideTabs').innerHTML = tabs.map(x => `<button class="${x.id === UI.tab ? 'on' : ''}" data-tab="${x.id}"><span>${x.icon}</span>${esc(x.name())}</button>`).join('');
  $('#insp').style.display = UI.tab === 'props' ? '' : 'none'; $('#panel').style.display = UI.tab === 'props' ? 'none' : '';
  if (UI.tab === 'props') UI.renderInspector(); else UI.renderPanel();
  UI.renderTop();
};
UI.renderPanel = () => { const mod = KD.mod(); const p = (mod.panels || []).find(x => x.id === UI.tab); if (!p) { if (UI.tab === 'props') return; UI.tab = 'props'; UI.renderSide(); return; } const el = $('#panel'); const sc = el.scrollTop; p.render(el); el.scrollTop = sc; };

/* ---------- ustawianie wartości ---------- */
function setPath(obj, path, val) { const ks = path.split('.'); let o = obj; for (let i = 0; i < ks.length - 1; i++) { o[ks[i]] = o[ks[i]] || {}; o = o[ks[i]]; } o[ks[ks.length - 1]] = val; }
function targets() { const items = KD.ed.selNodes().concat(KD.ed.selEdges()); return items; }
let histArmed = false;
function arm() { if (!histArmed) { KD.pushHist(); histArmed = true; } }
function applyInput(el) {
  const pg = KD.page(); const mod = KD.mod(pg);
  if (el.dataset.pref) { KD.prefs[el.dataset.pref] = el.type === 'range' ? +el.value : el.value; KD.savePrefs(); const p = (mod.panels || []).find(x => x.id === UI.tab); if (p && p.live) p.live($('#panel'), el.value); else if (el.tagName === 'SELECT') UI.renderPanel(); return; }
  if (el.hasAttribute('data-pg-name')) { arm(); pg.name = el.value; UI.renderPages(); KD.dirty(); return; }
  if (el.dataset.pk) { arm(); pg.opts[el.dataset.pk] = el.type === 'checkbox' ? (el.dataset.on !== undefined ? (el.checked ? el.dataset.on : el.dataset.off) : el.checked) : el.value; KD.dirty(); KD.render(); if (el.tagName === 'SELECT' || el.type === 'checkbox') UI.renderSide(); return; }
  const items = targets(); if (!items.length && el.dataset.k === 'pg.bg') { arm(); pg.opts.bg = el.value; KD.dirty(); KD.render(); return; }
  if (mod.input && (arm(), mod.input(el, items))) { KD.dirty(); KD.render(); return; }
  for (const m of Object.values(KD.MOD)) if (m !== mod && m.input && items[0] && (KD.SH[items[0].type] || {}).mod === m.id && m.input(el, items)) { KD.dirty(); KD.render(); return; }
  const k = el.dataset.k; if (!k) return; arm();
  let v = el.type === 'checkbox' ? (el.dataset.on !== undefined ? (el.checked ? el.dataset.on : el.dataset.off) : el.checked) : el.value;
  if (el.dataset.num) v = parseFloat(v); if (el.dataset.lines) v = String(v).split('\n').map(s => s.replace(/\s+$/, '')).filter(s => s.trim());
  if (el.dataset.num && isNaN(v)) return;
  for (const it of items) { setPath(it, k, v); if (k === 'text' || k.startsWith('d.')) { const S = KD.SH[it.type]; if (S && S.auto) { it.w = 0; S.auto(it); } } }
  KD.autosize(); KD.dirty(); KD.render();
  if (UI.tab !== 'props') UI.renderPanel();
}
function onSideInput(ev) { const el = ev.target; if (el.type === 'checkbox' || el.tagName === 'SELECT') return; applyInput(el); }
function onSideChange(ev) {
  const el = ev.target; histArmed = false;
  if (el.dataset.actChange === 'edgeType') { const e = KD.ed.selEdges()[0]; KD.change(() => { e.type = el.value; const E = KD.ET[el.value]; if (E.data) e.d = Object.assign(KD.deep(E.data), e.d); if (E.text && (!e.text || /^«/.test(e.text))) e.text = typeof E.text === 'function' ? E.text() : E.text; delete e.d.se; delete e.d.ee; }); return; }
  if (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'color' || el.type === 'range') { applyInput(el); histArmed = false; if (el.type === 'checkbox' || el.tagName === 'SELECT') { if (!el.dataset.pref) UI.renderSide(); } }
  else if (!el.dataset.pref) { histArmed = false; if (el.closest('#insp') && (el.dataset.attr !== undefined || el.dataset.if !== undefined || el.dataset.k === 'text' && KD.ed.selNodes()[0] && KD.SH[KD.ed.selNodes()[0].type].auto)) UI.renderPanelLight(); }
}
UI.renderPanelLight = () => { if (UI.tab !== 'props') UI.renderPanel(); };
function onSideClick(ev) {
  const tab = ev.target.closest('[data-tab]'); if (tab) { UI.tab = tab.dataset.tab; UI.renderSide(); return; }
  const sk = ev.target.closest('[data-setk]'); if (sk) { const items = targets(); KD.change(() => { if (sk.dataset.setk === 'pg.bg') { KD.page().opts.bg = sk.dataset.v; return; } items.forEach(it => setPath(it, sk.dataset.setk, sk.dataset.v)); }); return; }
  const tg = ev.target.closest('[data-tog]'); if (tg) { const items = targets(); KD.change(() => items.forEach(it => { const st = it.s ? KD.estOf(it) : KD.stOf(it); setPath(it, tg.dataset.tog, !st[tg.dataset.tog.split('.')[1]]); })); return; }
  const a = ev.target.closest('[data-act]'); if (!a) return; const name = a.dataset.act; const pg = KD.page(); const mod = KD.mod(pg); const items = targets(); const ns = KD.ed.selNodes();
  if (mod.panelAct && mod.panelAct(name, a)) return;
  const generic = {
    del: () => KD.ed.remove(), fit: () => KD.ed.fit(), layoutTB: () => UI.autoLayout('TB'), layoutLR: () => UI.autoLayout('LR'),
    align: () => KD.change(() => KD.align(ns, a.dataset.v)), dist: () => KD.change(() => KD.distribute(ns, a.dataset.v)), same: () => KD.change(() => KD.sameSize(ns)),
    autoRoute: () => KD.change(() => items.forEach(e => { delete e.mid; })),
    swapEdge: () => KD.change(() => items.forEach(e => { if (!e.s) return; [e.s, e.t] = [e.t, e.s]; [e.sl, e.tl] = [e.tl, e.sl]; if (e.d.ca) [e.d.ca, e.d.cb] = [e.d.cb, e.d.ca]; if (e.d.pa !== undefined) [e.d.pa, e.d.pb] = [e.d.pb, e.d.pa]; })),
    resetStyle: () => KD.change(() => items.forEach(it => { it.st = it.st.tint ? { tint: it.st.tint } : {}; })),
    copyStyle: () => { UI.styleClip = KD.deep(items[0].st); UI.toast('🖌 ' + t('Styl skopiowany', 'Style copied')); UI.renderInspector(); },
    pasteStyle: () => KD.change(() => items.forEach(it => { it.st = Object.assign({}, it.st, KD.deep(UI.styleClip)); })),
  };
  if (generic[name]) { generic[name](); return; }
  const owner = KD.MOD[(KD.SH[(ns[0] || {}).type] || {}).mod] || mod;
  const handler = (owner.act && owner) || (mod.act && mod);
  if (handler) { const before = KD.snapshot(); const r = handler.act(name, a, items, pg); if (KD.snapshot() !== before) { KD.hist.undo.push(before); KD.hist.redo.length = 0; KD.autosize(); KD.dirty(); KD.render(); if (r === 'all') UI.renderSide(); else if (UI.tab !== 'props') UI.renderPanel(); } }
}

/* ---------- strony ---------- */
UI.renderPages = () => {
  const P = KD.P;
  $('#pageTabs').innerHTML = P.pages.map((pg, i) => { const m = KD.MOD[pg.module]; return `<button class="pg${i === P.cur ? ' on' : ''}" data-page="${i}" style="--mc:${m.color}" title="${esc(m.name())}"><span class="pg-ic">${m.icon}</span><span class="pg-n">${esc(pg.name)}</span></button>`; }).join('') + `<button class="pg add" data-act="addPage" title="${t('Nowa strona', 'New page')}">＋</button>`;
};
UI.addPageMenu = (x, y) => {
  UI.menuAt(x, y, [{ head: t('Nowa strona', 'New page') }, ...Object.values(KD.MOD).sort((a, b) => a.order - b.order).map(m => ({ icon: m.icon, label: m.name(), on: () => UI.addPage(m.id) })), '-', { head: t('Z szablonu', 'From a template') }, ...Object.values(KD.MOD).sort((a, b) => a.order - b.order).flatMap(m => (m.templates || []).slice(0, 2).map(tp => ({ icon: m.icon, label: tp.name(), on: () => UI.addPage(m.id, tp) })))]);
};
UI.addPage = (module, tpl) => { KD.pushHist(); const pg = tpl ? tpl.make() : KD.newPage(module); KD.P.pages.splice(KD.P.cur + 1, 0, pg); KD.P.cur = KD.P.cur + 1; KD.ed.sel.clear(); KD.autosize(); KD.dirty(); UI.renderAll(); if (tpl) setTimeout(() => KD.ed.fit(), 20); };
UI.goPage = i => { if (i === KD.P.cur || !KD.P.pages[i]) return; if (KD.ed.editing) KD.ed.commitEdit(); KD.flowStop && KD.flowStop(); KD.P.cur = i; KD.ed.sel.clear(); UI.renderAll(); KD.app.saveView(); };
function pageMenu(i, x, y) {
  const P = KD.P;
  UI.menuAt(x, y, [
    { icon: '✏️', label: t('Zmień nazwę', 'Rename'), on: () => UI.ask(t('Nazwa strony', 'Page name'), P.pages[i].name, v => KD.change(() => { P.pages[i].name = v; }) || UI.renderPages()) },
    { icon: '⧉', label: t('Duplikuj', 'Duplicate'), on: () => { KD.pushHist(); const c = KD.deep(P.pages[i]); c.id = KD.uid('p'); c.name += ' (2)'; P.pages.splice(i + 1, 0, c); P.cur = i + 1; KD.dirty(); UI.renderAll(); } },
    { icon: '⬅️', label: t('Przesuń w lewo', 'Move left'), disabled: i === 0, on: () => { KD.pushHist(); const [p] = P.pages.splice(i, 1); P.pages.splice(i - 1, 0, p); P.cur = i - 1; KD.dirty(); UI.renderPages(); } },
    { icon: '➡️', label: t('Przesuń w prawo', 'Move right'), disabled: i === P.pages.length - 1, on: () => { KD.pushHist(); const [p] = P.pages.splice(i, 1); P.pages.splice(i + 1, 0, p); P.cur = i + 1; KD.dirty(); UI.renderPages(); } },
    '-', { icon: '🗑', label: t('Usuń stronę', 'Delete page'), danger: true, disabled: P.pages.length < 2, on: () => UI.confirm(t('Usunąć stronę?', 'Delete page?'), esc(P.pages[i].name), () => { KD.pushHist(); P.pages.splice(i, 1); P.cur = Math.min(P.cur, P.pages.length - 1); KD.dirty(); UI.renderAll(); }, t('Usuń', 'Delete')) },
  ]);
}

/* ---------- pasek stanu ---------- */
UI.status = () => {
  const pg = KD.page(); const mod = KD.mod(pg); const n = KD.ed.sel.size;
  $('#stLeft').innerHTML = `<span class="stm" style="--mc:${mod.color}">${mod.icon} ${esc(mod.name())}</span><span>${esc(mod.stats ? mod.stats(pg) : '')}</span>${n ? `<span>· ${t('zaznaczono', 'selected')}: ${n}</span>` : ''}<span class="st-save">${KD.app && KD.app.savedLabel ? KD.app.savedLabel() : ''}</span>`;
};

/* ---------- okno eksportu ---------- */
UI.exportDlg = (sel) => {
  const F = KD.io.formats(); const G = KD.io.groups(); let cur = F.find(f => f.id === (sel || KD.prefs.lastExport)) || F[1];
  const o = Object.assign({ scale: 2, transparent: false, quality: 0.92, paper: 'a4', orient: 'auto', all: KD.P.pages.length > 1, title: false }, KD.prefs.expOpts || {});
  const m = UI.modal(`<div class="mh">📤 ${t('Eksportuj', 'Export')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb exp"><div class="exp-list"></div><div class="exp-r"><div class="exp-prev"></div><div class="exp-opts"></div></div></div><div class="mf"><button class="btn" data-act="print">🖨️ ${t('Drukuj', 'Print')}</button><button class="btn" data-act="copyimg">📋 ${t('Kopiuj obraz', 'Copy image')}</button><span class="sp"></span><button class="btn" data-close>${t('Zamknij', 'Close')}</button><button class="btn pri" data-act="go">⬇ ${t('Eksportuj', 'Export')}</button></div>`, 'wide');
  const list = m.querySelector('.exp-list');
  list.innerHTML = Object.entries(G).map(([g, gn]) => { const items = F.filter(f => f.grp === g); if (!items.length) return ''; return `<div class="exp-g">${esc(gn)}</div>` + items.map(f => `<button class="exp-it" data-f="${f.id}"><span class="ei">${f.icon}</span><span>${esc(f.name)}</span><small>${esc(f.ext)}</small></button>`).join(''); }).join('');
  const draw = () => {
    list.querySelectorAll('.exp-it').forEach(b => b.classList.toggle('on', b.dataset.f === cur.id));
    const prev = m.querySelector('.exp-prev'); const pg = KD.page();
    if (cur.text) prev.innerHTML = `<pre class="code small">${KD.hl(String(cur.text()).split('\n').slice(0, 60).join('\n'), /sql/.test(cur.id) ? 'sql' : 'code')}</pre><button class="btn xs" data-act="copytxt">📋 ${t('Kopiuj tekst', 'Copy text')}</button>`;
    else prev.innerHTML = `<div class="thumb">${KD.pageSVG(pg, { bg: o.transparent && /png|webp|svg/.test(cur.id) ? '' : '#ffffff', title: o.title ? pg.name : '', mono: cur.id === 'pdf' && o.mono, flat: cur.id === 'pdf' && o.mono })}</div>`;
    const op = cur.opts || [];
    m.querySelector('.exp-opts').innerHTML = (op.includes('scale') ? `<div class="fld"><span>${t('Rozdzielczość', 'Resolution')}</span><div class="seg">${[1, 2, 3, 4].map(s => `<button class="${o.scale === s ? 'on' : ''}" data-o="scale" data-v="${s}">${s}×</button>`).join('')}</div></div>` : '') +
      (op.includes('quality') ? `<label class="fld">${t('Jakość', 'Quality')} ${Math.round(o.quality * 100)}%<input type="range" min="0.5" max="1" step="0.02" value="${esc(o.quality)}" data-o="quality"></label>` : '') +
      (op.includes('paper') ? `<div class="fld"><span>${t('Kolory', 'Colours')}</span>${seg('mono', [[false, '🎨 ' + t('kolorowo', 'colour')], [true, '🖤 ' + t('oszczędzanie tuszu', 'ink saver')]])}<small class="hint">${o.mono ? t('Czarne linie i teksty, białe wypełnienia, nagłówki w ramkach – bez cieni i tła.', 'Black lines and text, white fills, framed headers – no shadows or backgrounds.') : t('Diagram w oryginalnych kolorach.', 'The diagram in its original colours.')}</small></div><div class="fld"><span>${t('Papier', 'Paper')}</span><div class="seg">${[['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter'], ['fit', t('dopasuj', 'fit')]].map(([v, l]) => `<button class="${o.paper === v ? 'on' : ''}" data-o="paper" data-v="${v}">${l}</button>`).join('')}</div></div><div class="fld"><span>${t('Orientacja', 'Orientation')}</span><div class="seg">${[['auto', t('auto', 'auto')], ['portrait', t('pionowa', 'portrait')], ['landscape', t('pozioma', 'landscape')]].map(([v, l]) => `<button class="${o.orient === v ? 'on' : ''}" data-o="orient" data-v="${v}">${l}</button>`).join('')}</div></div>` : '') +
      (op.includes('transparent') ? `<label class="chk"><input type="checkbox" data-o="transparent"${o.transparent ? ' checked' : ''}> ${t('przezroczyste tło', 'transparent background')}</label>` : '') +
      (op.includes('title') ? `<label class="chk"><input type="checkbox" data-o="title"${o.title ? ' checked' : ''}> ${t('dodaj tytuł strony', 'add page title')}</label>` : '') +
      (op.includes('all') && KD.P.pages.length > 1 ? `<label class="chk"><input type="checkbox" data-o="all"${o.all ? ' checked' : ''}> ${t('wszystkie strony', 'all pages')} (${KD.P.pages.length})</label>` : '') +
      `<div class="hint">${esc(hintFor(cur.id))}</div>`;
  };
  m.addEventListener('click', async ev => {
    const f = ev.target.closest('[data-f]'); if (f) { cur = F.find(x => x.id === f.dataset.f); draw(); return; }
    const ob = ev.target.closest('[data-o][data-v]'); if (ob) { const v = ob.dataset.v; o[ob.dataset.o] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; draw(); return; }
    const a = ev.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'print') { UI.printDlg(); }
    if (a.dataset.act === 'copyimg') KD.io.copyImage();
    if (a.dataset.act === 'copytxt') UI.copy(cur.text());
    if (a.dataset.act === 'go') { a.disabled = true; a.textContent = '⏳ ' + t('Przygotowuję…', 'Preparing…'); KD.prefs.lastExport = cur.id; KD.prefs.expOpts = o; KD.savePrefs(); try { await cur.run(o); UI.toast('✅ ' + t('Wyeksportowano', 'Exported') + ': ' + cur.name); UI.closeModal(); } catch (e) { console.error(e); UI.toast('⛔ ' + e.message, 'err'); a.disabled = false; a.textContent = t('Eksportuj', 'Export'); } }
  });
  m.addEventListener('change', ev => { const el = ev.target; if (!el.dataset.o) return; o[el.dataset.o] = el.type === 'checkbox' ? el.checked : +el.value; draw(); });
  draw();
};
function hintFor(id) {
  return ({ kd: t('Plik projektu ze wszystkimi stronami – otworzysz go ponownie w CappyDiagramie.', 'Project file with all pages – reopen it in CappyDiagram.'), png: t('Obraz bezstratny – idealny do dokumentów i prezentacji.', 'Lossless image – ideal for documents and slides.'), jpg: t('Mniejszy plik, białe tło.', 'Smaller file, white background.'), webp: t('Nowoczesny format do stron WWW.', 'Modern web format.'), bmp: t('Format dla starszych programów (np. Paint).', 'For older programs (e.g. Paint).'), svg: t('Grafika wektorowa – ostra przy każdym powiększeniu.', 'Vector graphics – sharp at any zoom.'), pdf: t('Dokument do druku lub wysłania.', 'A document to print or send.'), docx: t('Dokument Word z diagramem i podpisem.', 'Word document with the diagram and caption.'), pptx: t('Prezentacja – każda strona to osobny slajd.', 'Presentation – each page is a slide.'), html: t('Jedna strona, którą otworzysz w każdej przeglądarce (z przybliżaniem).', 'A single page that opens in any browser (with zoom).'), md: t('Dokument z blokami Mermaid – wyświetli się na GitHubie.', 'Document with Mermaid blocks – renders on GitHub.'), drawio: t('Otworzysz w diagrams.net (draw.io) i dalej edytujesz.', 'Open and keep editing in diagrams.net (draw.io).'), vsdx: t('Podstawowe kształty, teksty i połączenia dla Visio i LibreOffice Draw.', 'Basic shapes, text and connectors for Visio and LibreOffice Draw.'), graphml: t('Dla programu yEd i narzędzi do grafów.', 'For yEd and graph tools.'), dot: t('Tekstowy opis grafu dla Graphviza.', 'Text graph description for Graphviz.'), mmd: t('Tekstowy diagram Mermaid (GitHub, Notion, dokumentacja).', 'Mermaid text diagram (GitHub, Notion, docs).'), puml: t('Tekstowy diagram PlantUML.', 'PlantUML text diagram.') })[id] || t('Plik tekstowy wygenerowany z diagramu.', 'Text file generated from the diagram.');
}

/* ---------- okno drukowania ---------- */
UI.printDlg = () => {
  const o = Object.assign({ all: false, paper: 'a4', orient: 'auto', title: true, fit: true, mono: false }, KD.prefs.printOpts || {});
  const m = UI.modal(`<div class="mh">🖨️ ${t('Drukuj', 'Print')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb exp pr"><div class="exp-prev"><div class="thumb"></div></div><div class="exp-opts"></div></div><div class="mf"><span class="hint">${t('W oknie drukowania możesz też wybrać „Zapisz jako PDF”.', 'In the print window you can also choose “Save as PDF”.')}</span><span class="sp"></span><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-act="go">🖨️ ${t('Drukuj', 'Print')}</button></div>`, 'wide');
  const draw = () => {
    m.querySelector('.thumb').innerHTML = KD.pageSVG(KD.page(), { bg: '#ffffff', title: o.title ? KD.page().name : '', mono: o.mono, flat: o.mono });
    const seg = (k, list) => `<div class="seg">${list.map(([v, l]) => `<button class="${o[k] === v ? 'on' : ''}" data-o="${k}" data-v="${v}">${l}</button>`).join('')}</div>`;
    m.querySelector('.exp-opts').innerHTML = (KD.P.pages.length > 1 ? `<div class="fld"><span>${t('Co drukować', 'What to print')}</span>${seg('all', [[false, t('bieżąca strona', 'current page')], [true, t('wszystkie strony', 'all pages') + ` (${KD.P.pages.length})`]])}</div>` : '') +
      `<div class="fld"><span>${t('Kolory', 'Colours')}</span>${seg('mono', [[false, '🎨 ' + t('kolorowo', 'colour')], [true, '🖤 ' + t('oszczędzanie tuszu', 'ink saver')]])}<small class="hint">${o.mono ? t('Czarne linie i teksty, białe wypełnienia, nagłówki w białych ramkach – bez cieni i kolorowego tła.', 'Black lines and text, white fills, headers in white frames – no shadows or coloured backgrounds.') : t('Diagram w oryginalnych kolorach.', 'The diagram in its original colours.')}</small></div><div class="fld"><span>${t('Papier', 'Paper')}</span>${seg('paper', [['a4', 'A4'], ['a3', 'A3'], ['letter', 'Letter']])}</div><div class="fld"><span>${t('Orientacja', 'Orientation')}</span>${seg('orient', [['auto', t('automatyczna', 'automatic')], ['portrait', t('pionowa', 'portrait')], ['landscape', t('pozioma', 'landscape')]])}</div>` +
      `<label class="chk"><input type="checkbox" data-o="fit"${o.fit ? ' checked' : ''}> ${t('dopasuj do strony', 'fit to page')}</label><br><label class="chk"><input type="checkbox" data-o="title"${o.title ? ' checked' : ''}> ${t('tytuł na górze strony', 'title at the top')}</label>`;
  };
  m.addEventListener('click', ev => {
    const b = ev.target.closest('[data-o][data-v]'); if (b) { const v = b.dataset.v; o[b.dataset.o] = v === 'true' ? true : v === 'false' ? false : v; draw(); return; }
    if (ev.target.closest('[data-act="go"]')) { KD.prefs.printOpts = o; KD.savePrefs(); UI.closeModal(); KD.io.print(o); }
  });
  m.addEventListener('change', ev => { const el = ev.target; if (el.dataset.o) { o[el.dataset.o] = el.checked; draw(); } });
  draw();
};

/* ---------- okno importu ---------- */
UI.importDlg = () => {
  const m = UI.modal(`<div class="mh">📥 ${t('Importuj', 'Import')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb imp"><label class="drop"><input type="file" accept="${KD.io.accept}" multiple hidden><div class="drop-ic">📂</div><b>${t('Upuść plik tutaj albo kliknij, aby wybrać', 'Drop a file here or click to choose')}</b><span>${t('Zaimportowany diagram trafi na nową stronę.', 'The imported diagram goes to a new page.')}</span></label><div class="fmts">${KD.io.importFormats().map(([e, n]) => `<div><code>${esc(e)}</code> ${esc(n)}</div>`).join('')}</div><label class="fld">${t('…albo wklej tekst (Mermaid, PlantUML, SQL, DBML, DOT, draw.io XML):', '…or paste text (Mermaid, PlantUML, SQL, DBML, DOT, draw.io XML):')}<textarea class="mono" rows="7" spellcheck="false" placeholder="flowchart TD&#10;  A([START]) --> B[/Wczytaj x/]&#10;  B --> C{x > 0}"></textarea></label></div><div class="mf"><button class="btn" data-close>${t('Anuluj', 'Cancel')}</button><button class="btn pri" data-ok>${t('Importuj tekst', 'Import text')}</button></div>`, 'wide');
  const inp = m.querySelector('input[type=file]'); inp.onchange = () => { UI.closeModal(); [...inp.files].forEach(f => KD.io.openFile(f)); };
  const drop = m.querySelector('.drop'); drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); }); drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); UI.closeModal(); [...e.dataTransfer.files].forEach(f => KD.io.openFile(f)); });
  m.querySelector('[data-ok]').onclick = () => { const v = m.querySelector('textarea').value; if (!v.trim()) return; UI.closeModal(); if (!KD.io.pasteText(v)) UI.toast('⛔ ' + t('Nie rozpoznano formatu tekstu.', 'Unrecognised text format.'), 'err'); };
};

/* ---------- ekran startowy ---------- */
UI.start = (first) => {
  const mods = Object.values(KD.MOD).sort((a, b) => a.order - b.order); const recent = KD.app.recent();
  const m = UI.modal(`<div class="start"><div class="st-hero"><div class="st-logo">${KD.LOGO(64)}</div><div><h1>CappyDiagram</h1><p>${t('Projektuj bazy danych, diagramy UML, schematy blokowe i sieci komputerowe – prosto i kolorowo.', 'Design databases, UML diagrams, flowcharts and computer networks – simply and colourfully.')}</p></div>${first ? '' : '<button class="btn xs ghost st-x" data-close>✕</button>'}</div>
<div class="st-sec">${t('Nowy diagram albo gotowy przykład', 'New diagram or a ready example')}</div><div class="st-mods">${mods.map(md => `<div class="st-col" style="--mc:${md.color}"><button class="st-mod" data-new="${md.id}"><span class="sm-ic">${md.icon}</span><b>${esc(md.name())}</b><span>${esc(md.desc())}</span><em>＋ ${t('Pusty diagram', 'Blank diagram')}</em></button><div class="st-tpls">${(md.templates || []).map(tp => `<button class="st-tpl" data-tpl="${md.id}:${tp.id}"><span>${md.icon}</span>${esc(tp.name())}</button>`).join('')}</div></div>`).join('')}</div>
<div class="st-row"><button class="btn" data-act="open">📂 ${t('Otwórz plik…', 'Open file…')}</button><button class="btn" data-act="import">📥 ${t('Importuj (draw.io, Visio, Mermaid, SQL…)', 'Import (draw.io, Visio, Mermaid, SQL…)')}</button>${KD.app.hasAutosave() && first ? `<button class="btn pri" data-act="continue">↩ ${t('Wróć do ostatniej pracy', 'Continue last work')}</button>` : ''}</div>
${recent.length ? `<div class="st-sec">${t('Ostatnie projekty', 'Recent projects')}</div><div class="st-recent">${recent.map((r, i) => `<button data-recent="${i}"><b>${esc(r.title)}</b><span>${esc(new Date(r.at).toLocaleString(KD.lang === 'en' ? 'en-GB' : 'pl-PL'))} · ${esc(r.pages)} ${t('str.', 'p.')}</span></button>`).join('')}</div>` : ''}
<div class="st-foot">© 2026 CappySoft.pl</div></div>`, 'startm' + (first ? ' sticky' : ''));
  m.addEventListener('click', ev => {
    const n = ev.target.closest('[data-new]'); if (n) { UI.closeModal(); KD.app.newProject(n.dataset.new); return; }
    const tp = ev.target.closest('[data-tpl]'); if (tp) { const [mid, tid] = tp.dataset.tpl.split(':'); const T = KD.MOD[mid].templates.find(x => x.id === tid); UI.closeModal(); KD.app.newProject(mid, T); return; }
    const r = ev.target.closest('[data-recent]'); if (r) { UI.closeModal(); KD.app.openRecent(+r.dataset.recent); return; }
    const a = ev.target.closest('[data-act]'); if (!a) return;
    if (a.dataset.act === 'open') { UI.closeModal(); KD.app.open(); } if (a.dataset.act === 'import') { UI.closeModal(); UI.importDlg(); } if (a.dataset.act === 'continue') UI.closeModal();
  });
};
UI.help = () => {
  const K = [['Ctrl+S', t('zapisz projekt (.CappyDiagram)', 'save project (.CappyDiagram)')], ['Ctrl+O', t('otwórz', 'open')], ['Ctrl+E', t('eksportuj', 'export')], ['Ctrl+P', t('drukuj', 'print')], ['Ctrl+Z / Ctrl+Y', t('cofnij / ponów', 'undo / redo')], ['Ctrl+C / X / V / D', t('kopiuj / wytnij / wklej / duplikuj', 'copy / cut / paste / duplicate')], ['Del', t('usuń', 'delete')], ['F2, Enter', t('edytuj tekst', 'edit text')], [t('strzałki', 'arrows'), t('przesuń o 1 px (Shift – 10 px)', 'nudge 1 px (Shift – 10 px)')], ['Ctrl + ' + t('kółko', 'wheel'), t('powiększenie', 'zoom')], [t('Spacja + przeciągnij', 'Space + drag'), t('przesuwanie widoku', 'pan')], ['Ctrl+0', t('dopasuj widok', 'fit view')], ['G / M / H', t('siatka / minimapa / rączka', 'grid / minimap / hand')], ['Alt', t('przy przeciąganiu – bez przyciągania', 'while dragging – no snapping')], ['Shift', t('zaznaczanie wielu, zachowanie proporcji', 'multi-select, keep ratio')]];
  UI.modal(`<div class="mh">⌨️ ${t('Skróty i wskazówki', 'Shortcuts & tips')}<button class="btn xs ghost" data-close>✕</button></div><div class="mb help"><table>${K.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table><ul>${tipsFor(KD.page()).map(x => `<li>${x}</li>`).join('')}<li>${t('Wklej (Ctrl+V) tekst Mermaid, PlantUML albo CREATE TABLE – CappyDiagram sam zamieni go na diagram.', 'Paste (Ctrl+V) Mermaid, PlantUML or CREATE TABLE text – CappyDiagram turns it into a diagram.')}</li><li>${t('Wklejony obraz ze schowka trafia na stronę jako element.', 'A pasted clipboard image becomes an element on the page.')}</li></ul></div>`, 'wide');
};
UI.about = () => UI.modal(`<div class="mh">🦫 CappyDiagram<button class="btn xs ghost" data-close>✕</button></div><div class="mb about"><div class="st-logo">${KD.LOGO(72)}</div><p>${t('Projektant diagramów E/R, UML, schematów blokowych i sieci komputerowych. Działa w przeglądarce, bez instalacji i bez internetu.', 'Designer for E/R, UML, flowcharts and computer networks. Runs in the browser, no install, no internet needed.')}</p><p>${t('Wersja', 'Version')} 1.0 · ${t('licencja', 'licence')} MIT</p><p>© 2026 CappySoft.pl</p></div>`, 'small');

UI.renderAll = () => { UI.renderPalette(); UI.renderPages(); UI.renderSide(); UI.renderTop(); KD.render(); };

/* ---------- podpięcie zdarzeń ---------- */
UI.init = () => {
  $('#side').addEventListener('input', onSideInput); $('#side').addEventListener('change', onSideChange); $('#side').addEventListener('click', onSideClick);
  $('#side').addEventListener('focusout', () => { histArmed = false; });
  $('#banner').addEventListener('click', ev => { if (ev.target.closest('[data-act="crowView"]')) { KD.page().opts.notation = 'crow'; KD.dirty(); KD.render(); UI.renderSide(); } });
  $('#palList').addEventListener('click', ev => { const h = ev.target.closest('[data-pg]'); if (h) { const c = KD.prefs.palClosed = KD.prefs.palClosed || {}; c[h.dataset.pg] = !c[h.dataset.pg]; KD.savePrefs(); UI.renderPalette(); return; } const it = ev.target.closest('[data-shape]'); if (it) KD.ed.addNode(it.dataset.shape); });
  $('#palList').addEventListener('dragstart', ev => { const it = ev.target.closest('[data-shape]'); if (!it) return; ev.dataTransfer.setData('text/kd-shape', it.dataset.shape); ev.dataTransfer.effectAllowed = 'copy'; const ic = it.querySelector('svg'); if (ic) ev.dataTransfer.setDragImage(ic, 19, 19); });
  $('#palQ').addEventListener('input', ev => { KD.prefs.palQ = ev.target.value; UI.renderPalette(); });
  $('#pageTabs').addEventListener('click', ev => { const b = ev.target.closest('[data-page]'); if (b) { UI.goPage(+b.dataset.page); return; } if (ev.target.closest('[data-act="addPage"]')) { const r = ev.target.getBoundingClientRect(); UI.addPageMenu(r.left, r.top - 8 - 340); } });
  $('#pageTabs').addEventListener('dblclick', ev => { const b = ev.target.closest('[data-page]'); if (b) { const i = +b.dataset.page; UI.ask(t('Nazwa strony', 'Page name'), KD.P.pages[i].name, v => { KD.change(() => { KD.P.pages[i].name = v; }); UI.renderPages(); }); } });
  $('#pageTabs').addEventListener('contextmenu', ev => { const b = ev.target.closest('[data-page]'); if (b) { ev.preventDefault(); pageMenu(+b.dataset.page, ev.clientX, ev.clientY - 200); } });
  $$('.tb-menu').forEach(b => b.addEventListener('click', () => { const open = b.classList.contains('open'); UI.closeMenus(); if (open) return; const r = b.getBoundingClientRect(); UI.menuAt(r.left, r.bottom + 4, MENUS[b.dataset.menu]()); b.classList.add('open'); }));
  $('#title').addEventListener('input', ev => { KD.P.title = ev.target.value || t('Bez nazwy', 'Untitled'); KD.dirty(); UI.renderTop(); });
  $('#title').addEventListener('keydown', ev => { if (ev.key === 'Enter') ev.target.blur(); });
  const act = { newBtn: () => UI.start(), openBtn: () => KD.app.open(), saveBtn: () => KD.app.save(), undoBtn: UI.undo, redoBtn: UI.redo, expBtn: () => UI.exportDlg(), printBtn: () => UI.printDlg(), impBtn: () => UI.importDlg(), langBtn: () => KD.app.setLang(KD.lang === 'pl' ? 'en' : 'pl'), themeBtn: () => KD.app.theme(), helpBtn: UI.help, zIn: () => KD.ed.zoomAt(KD.page().view.z * 1.2), zOut: () => KD.ed.zoomAt(KD.page().view.z / 1.2), zFit: () => KD.ed.fit(), zoomLbl: () => KD.ed.zoomAt(1), layBtn: () => UI.autoLayout() };
  for (const [id, fn] of Object.entries(act)) { const el = document.getElementById(id); if (el) el.addEventListener('click', fn); }
  $$('[data-tool]').forEach(b => b.addEventListener('click', () => { KD.ed.tool = b.dataset.tool; UI.renderTop(); $('#stage').classList.toggle('grab', KD.ed.tool === 'hand'); }));
  document.addEventListener('keydown', ev => { if (ev.key === 'F1') { ev.preventDefault(); UI.help(); } });
};
})();
