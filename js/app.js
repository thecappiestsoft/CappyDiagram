/* CappyDiagram · aplikacja: start, zapis i odczyt .CappyDiagram, autozapis, ostatnie projekty, język, motyw */
'use strict';
(function () {
const { t, esc, $ } = KD;
const APP = KD.app = {};
const Q = new URLSearchParams(window.KD_PARAMS ? Object.entries(window.KD_PARAMS).filter(([, v]) => typeof v === 'string') : location.search);
APP.embed = Q.get('embed') === '1';
const NS = APP.embed ? 'kapidiagram.embed.' + (Q.get('module') || 'x') + '.' : 'kapidiagram.';
const AUTO = NS + 'autosave', RECENT = 'kapidiagram.recent';

KD.LOGO = (s = 32) => { const id = "lg" + s + Math.random().toString(36).slice(2, 6); return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4338ca"/><stop offset="1" stop-color="#0d9488"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="22" fill="url(#${id})"/><path d="M32 27H58M70 37V50" stroke="#e0e7ff" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M53 22L59 27L53 32" stroke="#e0e7ff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="13" y="18" width="21" height="18" rx="4" fill="#fde68a"/><path d="M13 24H34" stroke="#d97706" stroke-width="1.6"/><path d="M70 15L81 26L70 37L59 26Z" fill="#a7f3d0"/><circle cx="70" cy="50" r="5" fill="#c4b5fd"/><g transform="translate(22 52) scale(1.32)"><ellipse cx="18" cy="19" rx="16" ry="10" fill="#b98258"/><rect x="6" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="11.5" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><rect x="21" y="24" width="4.5" height="8" rx="2" fill="#7a4f31"/><rect x="26" y="24.5" width="4.5" height="7.5" rx="2" fill="#8a5c3b"/><ellipse cx="14" cy="15" rx="10" ry="4" fill="#c8946a" opacity=".55"/><ellipse cx="27" cy="13" rx="9" ry="8" fill="#b98258"/><rect x="28" y="8" width="13" height="13" rx="6" fill="#a3714b"/><ellipse cx="23" cy="6" rx="3.2" ry="2.8" fill="#7a4f31"/><ellipse cx="23" cy="6.4" rx="1.7" ry="1.5" fill="#5d3a22"/><circle cx="29" cy="11.5" r="1.9" fill="#2b1a10"/><circle cx="29.6" cy="10.9" r=".6" fill="#fff"/><ellipse cx="38.6" cy="12.6" rx=".9" ry="1.5" fill="#3b2414"/><circle cx="31.5" cy="16.5" r="2" fill="#ff8fa3" opacity=".5"/><path d="M35 17.5 q2 1.8 4 0" stroke="#5a3a24" stroke-width=".8" fill="none"/></g></svg>`; };

/* ---------- język i motyw ---------- */
APP.setLang = l => { l = KD.oneOf(l, ['pl', 'en'], KD.lang); KD.lang = l; KD.prefs.lang = l; KD.savePrefs(); document.documentElement.lang = l; KD.ui.clearIcons(); KD.ui.renderAll(); document.title = `${KD.P.title} – CappyDiagram`; };
APP.theme = () => { const d = !document.body.classList.contains('dark'); document.body.classList.toggle('dark', d); KD.prefs.dark = d; KD.savePrefs(); KD.render(); };

/* ---------- projekt ---------- */
APP.newProject = (module, tpl) => {
  KD.flowStop && KD.flowStop();
  KD.P = KD.newProject(module); if (tpl) { KD.P.pages[0] = tpl.make(); KD.P.title = tpl.name(); }
  APP.handle = null; KD.clearHist(); KD.ed.sel.clear(); KD.autosize(KD.page()); KD.ui.renderAll(); APP.autosave();
  setTimeout(() => { if (tpl) KD.ed.fit(); else { Object.assign(KD.page().view, { x: 60, y: 50, z: 1 }); KD.render(); } }, 30);
};
APP.loadProject = (obj, name) => {
  let P; try { P = KD.normalize(obj); } catch (e) { KD.ui.toast('⛔ ' + e.message, 'err'); return; }
  KD.flowStop && KD.flowStop();
  KD.P = P; KD.clearHist(); KD.ed.sel.clear(); KD.ui.renderAll(); setTimeout(() => KD.ed.fit(), 30);
  APP.autosave(); APP.addRecent(); document.title = `${KD.P.title} – CappyDiagram`;
  if (name) KD.ui.toast('📂 ' + t('Otwarto', 'Opened') + ': ' + name);
};
const serialize = () => JSON.stringify(Object.assign({}, KD.P, { format: KD.FORMAT, version: KD.VERSION, app: 'CappyDiagram 1.0 – CappySoft.pl', modified: new Date().toISOString() }), null, 1);
APP.serialize = serialize;
APP.save = async (asNew) => {
  if (KD.ed.editing) KD.ed.commitEdit();
  const data = serialize(); const name = KD.safeName(KD.P.title) + KD.EXT;
  if (window.showSaveFilePicker && !APP.embed) {
    try {
      if (!APP.handle || asNew) APP.handle = await showSaveFilePicker({ suggestedName: name, types: [{ description: 'CappyDiagram', accept: { 'application/json': [KD.EXT, '.cappydiagram', '.KapiDiagram', '.kapidiagram'] } }] });
      const w = await APP.handle.createWritable(); await w.write(data); await w.close();
      APP.savedAt = new Date(); KD.ui.toast('💾 ' + t('Zapisano', 'Saved') + ': ' + APP.handle.name); APP.addRecent(); KD.ui.status(); return;
    } catch (e) { if (e && e.name === 'AbortError') return; APP.handle = null; }
  }
  KD.download(name, data, 'application/json'); APP.savedAt = new Date(); APP.addRecent(); KD.ui.toast('💾 ' + t('Pobrano plik', 'Downloaded') + ': ' + name); KD.ui.status();
};
APP.open = async () => {
  if (window.showOpenFilePicker) {
    try { const [h] = await showOpenFilePicker({ types: [{ description: t('Diagramy', 'Diagrams'), accept: { 'application/octet-stream': KD.io.accept.split(',') } }] }); const f = await h.getFile(); if (/\.(?:cappy|kapi)diagram$/i.test(f.name)) APP.handle = h; await KD.io.openFile(f); return; }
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
APP.recent = () => { try { const L = JSON.parse(localStorage.getItem(RECENT)); return Array.isArray(L) ? L.filter(r => r && typeof r.title === 'string' && typeof r.data === 'string') : []; } catch (e) { return []; } };
APP.addRecent = () => {
  if (APP.embed) return;
  try { const data = serialize(); if (data.length > 1500000) return; const L = APP.recent().filter(r => r.title !== KD.P.title); L.unshift({ title: KD.P.title, at: Date.now(), pages: KD.P.pages.length, data }); localStorage.setItem(RECENT, JSON.stringify(L.slice(0, 6))); } catch (e) { }
};
APP.openRecent = i => { const r = APP.recent()[i]; if (!r) return; let P = null; try { P = JSON.parse(r.data); } catch (e) { /* uszkodzony wpis: komunikat z loadProject */ } APP.loadProject(P); };

/* ---------- start ---------- */
APP.init = () => {
  KD.lang = KD.oneOf(Q.get('lang'), ['pl', 'en'], '') || KD.prefs.lang || ((navigator.language || 'pl').startsWith('pl') ? 'pl' : 'en'); document.documentElement.lang = KD.lang;
  if (Q.get('dark') === '1' || (Q.get('dark') !== '0' && KD.prefs.dark)) document.body.classList.add('dark');
  if (KD.prefs.panels === false) document.body.classList.add('noside');
  if (APP.embed) document.body.classList.add('embed');
  $('#logo').innerHTML = KD.LOGO(30);
  let P = null; try { P = JSON.parse(localStorage.getItem(AUTO)); if (P) P = KD.normalize(P); } catch (e) { P = null; }
  const mod = Q.get('module');
  const spec = window.KD_PARAMS && window.KD_PARAMS.spec;
  if (spec && KD.erFromSpec) { P = KD.newProject('er'); P.pages[0] = KD.erFromSpec(spec); P.title = window.KD_PARAMS.title || P.pages[0].name; P = KD.normalize(P); }
  if (!P) { P = KD.newProject(KD.MOD[mod] ? mod : 'flow'); if (APP.embed && KD.MOD[mod] && KD.MOD[mod].templates && Q.get('sample') !== '0') { P.pages[0] = KD.MOD[mod].templates[0].make(); } }
  KD.P = P;
  KD.ed.init(); KD.ui.init(); KD.ui.renderAll();
  document.title = `${KD.P.title} – CappyDiagram`;
  requestAnimationFrame(() => { if (!KD.page().nodes.length) { Object.assign(KD.page().view, { x: 60, y: 50, z: 1 }); KD.render(); } else if (!localStorage.getItem(AUTO) || APP.embed || spec) KD.ed.fit(); else KD.render(); });
  if (!APP.embed && !Q.get('nostart') && (!KD.prefs.seen || !KD.page().nodes.length)) KD.ui.start(true);
  KD.prefs.seen = true; KD.savePrefs();
  window.addEventListener('beforeunload', () => { try { localStorage.setItem(AUTO, serialize()); } catch (e) { } });
  // komunikacja z aplikacją osadzającą (np. CappyPasta - Bazy Danych)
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
