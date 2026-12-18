/* KapiDiagram · aplikacja: start, zapis i odczyt .KapiDiagram, autozapis, ostatnie projekty, język, motyw */
'use strict';
(function () {
const { t, esc, $ } = KD;
const APP = KD.app = {};
const Q = new URLSearchParams(window.KD_PARAMS ? Object.entries(window.KD_PARAMS).filter(([, v]) => typeof v === 'string') : location.search);
APP.embed = Q.get('embed') === '1';
const NS = APP.embed ? 'kapidiagram.embed.' + (Q.get('module') || 'x') + '.' : 'kapidiagram.';
const AUTO = NS + 'autosave', RECENT = 'kapidiagram.recent';

KD.LOGO = (s = 32) => `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="lg${s}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4338ca"/><stop offset="1" stop-color="#0d9488"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="22" fill="url(#lg${s})"/><path d="M30 58V74H50M50 74H70V58" stroke="#e0e7ff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="18" y="44" width="24" height="16" rx="4" fill="#fde68a"/><path d="M70 44L80 52L70 60L60 52Z" fill="#a7f3d0"/><circle cx="50" cy="76" r="7" fill="#c4b5fd"/><ellipse cx="50" cy="28" rx="17" ry="11" fill="#a1887f"/><ellipse cx="58" cy="25" rx="10" ry="8.5" fill="#bcaaa4"/><circle cx="40" cy="20" r="3.5" fill="#8d6e63"/><circle cx="60" cy="22.5" r="1.8" fill="#1e293b"/><ellipse cx="67" cy="26.5" rx="2.2" ry="1.6" fill="#5d4037"/></svg>`;

/* ---------- język i motyw ---------- */
APP.setLang = l => { KD.lang = l; KD.prefs.lang = l; KD.savePrefs(); document.documentElement.lang = l; KD.ui.clearIcons(); KD.ui.renderAll(); document.title = `${KD.P.title} – KapiDiagram`; };
APP.theme = () => { const d = !document.body.classList.contains('dark'); document.body.classList.toggle('dark', d); KD.prefs.dark = d; KD.savePrefs(); KD.render(); };

/* ---------- projekt ---------- */
APP.newProject = (module, tpl) => {
  KD.flowStop && KD.flowStop();
  KD.P = KD.newProject(module); if (tpl) { KD.P.pages[0] = tpl.make(); KD.P.title = tpl.name(); }
  APP.handle = null; KD.clearHist(); KD.ed.sel.clear(); KD.autosize(KD.page()); KD.ui.renderAll(); APP.autosave();
  setTimeout(() => { if (tpl) KD.ed.fit(); else { Object.assign(KD.page().view, { x: 60, y: 50, z: 1 }); KD.render(); } }, 30);
};
APP.loadProject = (obj, name) => {
  try { KD.normalize(obj); } catch (e) { KD.ui.toast('⛔ ' + e.message, 'err'); return; }
  KD.flowStop && KD.flowStop();
  KD.P = obj; KD.clearHist(); KD.ed.sel.clear(); KD.ui.renderAll(); setTimeout(() => KD.ed.fit(), 30);
  APP.autosave(); APP.addRecent(); document.title = `${KD.P.title} – KapiDiagram`;
  if (name) KD.ui.toast('📂 ' + t('Otwarto', 'Opened') + ': ' + name);
};
const serialize = () => JSON.stringify(Object.assign({}, KD.P, { format: KD.FORMAT, version: KD.VERSION, app: 'KapiDiagram 1.0 – CappySoft.pl', modified: new Date().toISOString() }), null, 1);
APP.serialize = serialize;
APP.save = async (asNew) => {
  if (KD.ed.editing) KD.ed.commitEdit();
  const data = serialize(); const name = KD.safeName(KD.P.title) + KD.EXT;
  if (window.showSaveFilePicker && !APP.embed) {
    try {
      if (!APP.handle || asNew) APP.handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'KapiDiagram', accept: { 'application/json': [KD.EXT, '.kapidiagram'] } }] });
      const w = await APP.handle.createWritable(); await w.write(data); await w.close();
      APP.savedAt = new Date(); KD.ui.toast('💾 ' + t('Zapisano', 'Saved') + ': ' + APP.handle.name); APP.addRecent(); KD.ui.status(); return;
    } catch (e) { if (e && e.name === 'AbortError') return; APP.handle = null; }
  }
  KD.download(name, data, 'application/json'); APP.savedAt = new Date(); APP.addRecent(); KD.ui.toast('💾 ' + t('Pobrano plik', 'Downloaded') + ': ' + name); KD.ui.status();
};
APP.open = async () => {
  if (window.showOpenFilePicker) {
    try { const [h] = await showOpenFilePicker({ types: [{ description: t('Diagramy', 'Diagrams'), accept: { 'application/octet-stream': KD.io.accept.split(',') } }] }); const f = await h.getFile(); if (/\.kapidiagram$/i.test(f.name)) APP.handle = h; await KD.io.openFile(f); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const i = document.createElement('input'); i.type = 'file'; i.accept = KD.io.accept; i.onchange = () => { if (i.files[0]) KD.io.openFile(i.files[0]); }; i.click();
};

/* ---------- autozapis i ostatnie ---------- */
let saveT = 0;
APP.autosave = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(AUTO, serialize()); APP.autoAt = new Date(); } catch (e) { APP.autoAt = null; } KD.ui.status(); if (APP.embed && window.parent !== window) window.parent.postMessage({ kapidiagram: 'change', project: KD.P }, '*'); }, 500); };
APP.saveView = () => APP.autosave();
APP.hasAutosave = () => { try { return !!localStorage.getItem(AUTO); } catch (e) { return false; } };
APP.savedLabel = () => (APP.autoAt ? `✓ ${t('autozapis', 'autosaved')} ${APP.autoAt.toLocaleTimeString(KD.lang === 'en' ? 'en-GB' : 'pl-PL', { hour: '2-digit', minute: '2-digit' })}` : '');
APP.recent = () => { try { return JSON.parse(localStorage.getItem(RECENT)) || []; } catch (e) { return []; } };
APP.addRecent = () => {
  if (APP.embed) return;
  try { const data = serialize(); if (data.length > 1500000) return; const L = APP.recent().filter(r => r.title !== KD.P.title); L.unshift({ title: KD.P.title, at: Date.now(), pages: KD.P.pages.length, data }); localStorage.setItem(RECENT, JSON.stringify(L.slice(0, 6))); } catch (e) { }
};
APP.openRecent = i => { const r = APP.recent()[i]; if (r) APP.loadProject(JSON.parse(r.data)); };

/* ---------- start ---------- */
APP.init = () => {
  KD.lang = Q.get('lang') || KD.prefs.lang || ((navigator.language || 'pl').startsWith('pl') ? 'pl' : 'en'); document.documentElement.lang = KD.lang;
  if (Q.get('dark') === '1' || (Q.get('dark') !== '0' && KD.prefs.dark)) document.body.classList.add('dark');
  if (KD.prefs.panels === false) document.body.classList.add('noside');
  if (APP.embed) document.body.classList.add('embed');
  $('#logo').innerHTML = KD.LOGO(30);
  let P = null; try { P = JSON.parse(localStorage.getItem(AUTO)); if (P) KD.normalize(P); } catch (e) { P = null; }
  const mod = Q.get('module');
  const spec = window.KD_PARAMS && window.KD_PARAMS.spec;
  if (spec && KD.erFromSpec) { P = KD.newProject('er'); P.pages[0] = KD.erFromSpec(spec); P.title = window.KD_PARAMS.title || P.pages[0].name; }
  if (!P) { P = KD.newProject(KD.MOD[mod] ? mod : 'flow'); if (APP.embed && KD.MOD[mod] && KD.MOD[mod].templates && Q.get('sample') !== '0') { P.pages[0] = KD.MOD[mod].templates[0].make(); } }
  KD.P = P;
  KD.ed.init(); KD.ui.init(); KD.ui.renderAll();
  document.title = `${KD.P.title} – KapiDiagram`;
  requestAnimationFrame(() => { if (!KD.page().nodes.length) { Object.assign(KD.page().view, { x: 60, y: 50, z: 1 }); KD.render(); } else if (!localStorage.getItem(AUTO) || APP.embed || spec) KD.ed.fit(); else KD.render(); });
  if (!APP.embed && !Q.get('nostart') && (!KD.prefs.seen || !KD.page().nodes.length)) KD.ui.start(true);
  KD.prefs.seen = true; KD.savePrefs();
  window.addEventListener('beforeunload', () => { try { localStorage.setItem(AUTO, serialize()); } catch (e) { } });
  // komunikacja z aplikacją osadzającą (np. KapiPasta - Bazy Danych)
  window.addEventListener('message', ev => {
    const m = ev.data; if (!m || !m.kapidiagram) return;
    if (m.kapidiagram === 'load' && m.project) APP.loadProject(m.project);
    if (m.kapidiagram === 'sql' && typeof m.sql === 'string') KD.io.addPages([KD.erParseSql(m.sql)], 'SQL');
    if (m.kapidiagram === 'lang') APP.setLang(m.lang);
    if (m.kapidiagram === 'dark') { document.body.classList.toggle('dark', !!m.dark); KD.render(); }
    if (m.kapidiagram === 'getSql' && ev.source) ev.source.postMessage({ kapidiagram: 'sql', sql: KD.erToSql(KD.page(), m.dialect || 'mysql') }, '*');
  });
};
document.addEventListener('DOMContentLoaded', APP.init);
})();
