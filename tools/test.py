"""Testy CappyDiagramu w prawdziwej przeglądarce (Playwright + Chromium).
Użycie: python3 tools/test.py [--out katalog] [--shots]
Sprawdza: start bez błędów, szablony wszystkich modułów, łączenie myszą, edycję tekstu,
sprawdzanie i uruchamianie schematu, wszystkie eksporty oraz import z powrotem (round-trip)."""
import sys, os, json, threading, http.server, functools, socketserver, zipfile, re
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else '/tmp/kd-test'
os.makedirs(OUT, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.TCPServer): allow_reuse_address = True
srv = S(('127.0.0.1', 0), functools.partial(Q, directory=ROOT)); PORT = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
fails, errs = [], []
def ok(cond, msg):
    print(('  ✓ ' if cond else '  ✗ ') + msg)
    if not cond: fails.append(msg)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1400, 'height': 860}, accept_downloads=True)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f'http://127.0.0.1:{PORT}/index.html?nostart=1&lang=pl'); pg.wait_for_timeout(400)
    E = lambda js: pg.evaluate('async () => { ' + js + ' }')

    print('1. Szablony wszystkich modułów')
    r = E("""const out = []; for (const m of Object.values(KD.MOD)) for (const tp of m.templates) { KD.app.newProject(m.id, tp); await new Promise(r => setTimeout(r, 40)); KD.renderSync(); const w = document.querySelector('#world').innerHTML; out.push([m.id + ':' + tp.id, KD.page().nodes.length, KD.page().edges.length, /NaN|undefined/.test(w)]); } return out;""")
    for name, n, e, bad in r: ok(n > 0 and not bad, f'{name}: {n} elementów, {e} połączeń' + (' – NaN/undefined w SVG!' if bad else ''))

    print('2. Łączenie myszą (E/R): przeciągnięcie strzałki z tabeli na tabelę')
    E("KD.app.newProject('er'); await new Promise(r => setTimeout(r, 120)); const a = KD.ed.addNode('er.entity', {x: 200, y: 200}, {noEdit: true}); a.text = 'klienci'; const b = KD.ed.addNode('er.entity', {x: 600, y: 220}, {noEdit: true}); b.text = 'zamowienia'; KD.ed.sel.clear(); KD.page().view = {x: 0, y: 0, z: 1}; KD.renderSync();")
    a = E("const n = KD.page().nodes[0]; const r = document.querySelector('#cv').getBoundingClientRect(); return [r.left + n.x + n.w/2, r.top + n.y + n.h/2, r.left + n.x + n.w + 15, r.top + n.y + n.h/2];")
    t = E("const n = KD.page().nodes[1]; const r = document.querySelector('#cv').getBoundingClientRect(); return [r.left + n.x + n.w/2, r.top + n.y + n.h/2];")
    pg.mouse.move(a[0], a[1]); pg.wait_for_timeout(100); pg.mouse.move(a[2], a[3]); pg.wait_for_timeout(100)
    pg.mouse.down(); pg.mouse.move((a[2] + t[0]) / 2, t[1], steps=5); pg.mouse.move(t[0], t[1], steps=5); pg.mouse.up(); pg.wait_for_timeout(200)
    r = E("const pg = KD.page(); const e = pg.edges[0]; return e ? [e.type, e.d.ca, e.d.cb, e.d.fk, pg.nodes[1].d.attrs.map(a => a.n).join(','), document.querySelector('#quick').style.display] : null;")
    ok(r and r[0] == 'er.rel', f'utworzono związek: {r}')
    ok(r and r[3] and 'klienc' in r[3] or (r and 'klient_id' in r[4]), 'dodano klucz obcy po stronie „wiele”')
    ok(r and r[5] == 'flex', 'pojawił się pasek wyboru liczebności')
    pg.click('#quick button[data-q="3"]'); pg.wait_for_timeout(100)
    r = E("const e = KD.page().edges[0]; return [e.d.ca, e.d.cb];"); ok(r == ['0..N', '0..N'], f'wybrano N:M z paska: {r}')
    sql = E("return KD.erToSql(KD.page(), 'mysql');"); ok('CREATE TABLE klienci_zamowienia' in sql, 'N:M → tabela pośrednicząca w SQL')
    # najechanie na linię – dymek
    mid = E("const pg = KD.page(); const r = KD.route(pg.edges[0], pg, KD.edgeCache(pg)); const m = KD.polyAt(r.pts, 0.5); const c = document.querySelector('#cv').getBoundingClientRect(); KD.ed.clear(); return [c.left + m.x, c.top + m.y];")
    pg.mouse.move(mid[0], mid[1]); pg.wait_for_timeout(150)
    tip = E("const t = document.querySelector('#tip'); return [t.style.display, t.textContent];")
    ok(tip[0] == 'block' and 'zero lub wiele' in tip[1], f'dymek z liczebnościami po najechaniu: {tip[1][:70]}')
    op = E("const el = document.querySelector('.kd-e .kd-card'); return el ? getComputedStyle(el).opacity : null;")
    ok(op is not None and float(op) > 0.9, f'liczebności widoczne po najechaniu (opacity {op})')

    print('3. Schemat blokowy: szybkie dodawanie, edycja, sprawdzanie, uruchamianie, kod')
    E("KD.app.newProject('flow'); await new Promise(r => setTimeout(r, 120)); KD.page().view = {x: 0, y: 0, z: 1}; KD.ed.addNode('flow.term', {x: 300, y: 100}, {noEdit: true}); KD.ed.sel.clear(); KD.renderSync();")
    h = E("const n = KD.page().nodes[0]; const c = document.querySelector('#cv').getBoundingClientRect(); return [c.left + n.x + n.w/2, c.top + n.y + n.h/2, c.left + n.x + n.w/2, c.top + n.y + n.h + 15];")
    pg.mouse.move(h[0], h[1]); pg.wait_for_timeout(100); pg.mouse.move(h[2], h[3]); pg.wait_for_timeout(100); pg.mouse.down(); pg.mouse.up(); pg.wait_for_timeout(150)
    items = E("return [...document.querySelectorAll('.menu .m-l')].map(x => x.textContent);"); ok(len(items) >= 4, f'menu szybkiego dodawania: {items[:3]}')
    pg.click('.menu .m-it >> nth=2'); pg.wait_for_timeout(200)
    r = E("const pg = KD.page(); return [pg.nodes.length, pg.edges.length, pg.nodes[1].type, document.querySelector('#ted').style.display];")
    ok(r[:3] == [2, 1, 'flow.io'] and r[3] == 'block', f'dodano połączony blok i otwarto edycję tekstu: {r}')
    pg.keyboard.press('Control+a'); pg.keyboard.type('Wczytaj n'); pg.keyboard.press('Control+Enter'); pg.wait_for_timeout(100)
    ok(E("return KD.page().nodes[1].text;") == 'Wczytaj n', 'edycja tekstu w miejscu')
    E("KD.app.newProject('flow', KD.MOD.flow.templates.find(t => t.id === 'sum'));")
    v = E("return KD.flowValidate(KD.page()).map(x => x.lvl);"); ok(v == ['ok'], f'sprawdzanie szablonu: {v}')
    out = E("KD.prefs.flowInput = '5'; let k = 0; KD.flowRun.on = false; while (k++ < 500 && !KD.flowRun.done && !KD.flowRun.err) { KD.ui.tab = 'run'; KD.MOD.flow.panelAct('run.step'); } return [KD.flowRun.out.map(o => o.s).join('|'), KD.flowRun.err, KD.flowRun.steps];")
    ok(out[0].endswith('15') and not out[1], f'uruchomienie: n=5 → {out}')
    for tid, inp, exp in [('max', '3 9', '9'), ('fact', '5', '120'), ('even', '7', 'nieparzysta'), ('gcd', '12 18', '6')]:
        r = E(f"KD.app.newProject('flow', KD.MOD.flow.templates.find(t => t.id === '{tid}')); KD.prefs.flowInput = '{inp}'; KD.flowRun.on = false; KD.flowRun.done = false; let k = 0; while (k++ < 800 && !KD.flowRun.done && !KD.flowRun.err) KD.MOD.flow.panelAct('run.step'); return [KD.flowRun.out.filter(o => o.k === 'out').map(o => o.s).join('|'), KD.flowRun.err];")
        ok(r[0] == exp and not r[1], f'{tid}({inp}) → {r}')
    codes = E("const pg = KD.page(); return Object.fromEntries(['pseudo','py','cpp','cs','java','js'].map(l => [l, KD.flowCode(pg, l)]));")
    ok('while' in codes['py'] and 'if' in codes['py'], 'kod Python z pętlą i warunkiem (NWD)')
    ok('#include <iostream>' in codes['cpp'] and 'cin >>' in codes['cpp'], 'kod C++')
    with open(f'{OUT}/gcd.py', 'w') as f: f.write(codes['py'])
    with open(f'{OUT}/gcd.js', 'w') as f: f.write(codes['js'].replace('Number(prompt("a = "))', '12').replace('Number(prompt("b = "))', '18'))
    import subprocess
    pr = subprocess.run(['python3', f'{OUT}/gcd.py'], input='12\n18\n', capture_output=True, text=True, timeout=10)
    ok(pr.stdout.strip().endswith('6'), f'wygenerowany Python działa: NWD(12,18) = {pr.stdout.strip()!r} {pr.stderr[-200:]}')
    pr = subprocess.run(['node', f'{OUT}/gcd.js'], capture_output=True, text=True, timeout=10)
    ok(pr.stdout.strip().endswith('6'), f'wygenerowany JavaScript działa: {pr.stdout.strip()!r} {pr.stderr[-200:]}')
    E("KD.app.newProject('flow', KD.MOD.flow.templates.find(t => t.id === 'fact'));")
    c = E("return KD.flowCode(KD.page(), 'py');"); open(f'{OUT}/fact.py', 'w').write(c)
    pr = subprocess.run(['python3', f'{OUT}/fact.py'], input='5\n', capture_output=True, text=True, timeout=10)
    ok(pr.stdout.strip().endswith('120'), f'silnia (do…while) w Pythonie: {pr.stdout.strip()!r}')

    print('4. UML: kod klas')
    E("KD.app.newProject('uml', KD.MOD.uml.templates[0]);")
    codes = E("const pg = KD.page(); return Object.fromEntries(['cs','java','py','cpp','ts','php'].map(l => [l, KD.umlCode(pg, l)]));")
    ok('class Pies : Zwierze' in codes['cs'] and 'interface IPupil' in codes['cs'], 'C#: dziedziczenie i interfejs')
    ok('extends Zwierze' in codes['java'] and 'implements IPupil' in codes['java'], 'Java: extends / implements')
    open(f'{OUT}/classes.py', 'w').write(codes['py'] + '\nprint("OK")\n')
    pr = subprocess.run(['python3', f'{OUT}/classes.py'], capture_output=True, text=True, timeout=10)
    ok(pr.stdout.strip() == 'OK', f'kod klas Pythona się wykonuje {pr.stderr[-300:]}')

    print('5. Sieci: sprawdzanie adresacji')
    E("KD.app.newProject('net', KD.MOD.net.templates[0]);")
    r = E("return KD.netCheck(KD.page()).map(x => x.lvl + ':' + x.msg);"); ok(r == [r[0]] and r[0].startswith('ok'), f'szablon LAN poprawny: {r}')
    r = E("const pg = KD.page(); pg.nodes.find(n => n.text === 'PC2').d.ifaces[0].ip = '192.168.1.10/24'; pg.nodes.find(n => n.text === 'PC1').d.gw = '10.0.0.1'; return KD.netCheck(pg).map(x => x.lvl + ':' + x.msg);")
    ok(any('Konflikt' in x for x in r) and any('poza siecią' in x for x in r), 'wykryto konflikt adresów i złą bramę')

    print('5b. Druk oszczędzający tusz')
    r = E("""const out = {}; for (const m of ['er','uml','flow','net']) { KD.app.newProject(m, KD.MOD[m].templates[0]); const s = KD.pageSVG(KD.page(), { mono: true, flat: true });
      const cols = new Set([...s.matchAll(/(?:fill|stroke)="(#[0-9a-fA-F]{3,6})"/g)].map(x => x[1].toLowerCase())); out[m] = [...cols].filter(c => !['#000000','#ffffff','#444444','#bbbbbb','#fff','#000'].includes(c)).join(',') + (/filter="url|kdGl/.test(s.split('</defs>')[1] || s) ? ' FILTER' : ''); } return out;""")
    ok(all(v == '' for v in r.values()), f'tylko czerń, biel i szarości we wszystkich modułach: {r}')
    print('5c. Trasy połączeń: rozkład końców, proste linie, przesuwanie odcinków')
    SETUP = "KD.app.newProject('uml', KD.MOD.uml.templates.find(t=>t.id==='classes')); await new Promise(r=>setTimeout(r,200));\nconst pg=KD.page(); const by=n=>pg.nodes.find(x=>(x.d&&x.d.name||x.text)===n);\nconst set=(n,x,y)=>{const o=by(n); o.x=x; o.y=y;};\nset('Wlasciciel',40,40); set('Kot',380,50); set('IPupil',365,240); set('Zwierze',70,410); const P=by('Pies'); if(P){P.x=700;P.y=420;}\nKD.render(); KD.ed && KD.ed.fit && KD.ed.fit();\n"
    r = E(SETUP + """const c = KD.edgeCache(pg); const R = pg.edges.map(e => KD.route(e, pg, c).pts); const nm = n => (n.d && n.d.name) || n.text;
      const ends = {}; let shared = 0; pg.edges.forEach((e, i) => { for (const [n, p] of [[e.s.n, R[i][0]], [e.t.n, R[i][R[i].length - 1]]]) { const k = n + ':' + Math.round(p.x) + ',' + Math.round(p.y); if (ends[k]) shared++; ends[k] = 1; } });
      const diag = R.filter(pts => pts.some((p, i) => i && Math.abs(p.x - pts[i - 1].x) > 0.5 && Math.abs(p.y - pts[i - 1].y) > 0.5)).length;
      const ag = pg.edges.findIndex(e => e.type === 'uml.aggr'); return [shared, diag, R[ag].length];""")
    ok(r[0] == 0, f'połączenia nie trafiają w ten sam punkt elementu (wspólne końce: {r[0]})')
    ok(r[1] == 0, f'brak ukośnych odcinków w trasach łamanych ({r[1]})')
    ok(r[2] == 2, f'agregacja klasy stojącej nad klasą to prosta linia ({r[2]} pkt)')
    seg = E(SETUP + """const e = pg.edges.find(x => x.type === 'uml.inherit' && ((n => (n.d && n.d.name) || n.text)(KD.node(x.s.n, pg))) === 'Kot'); KD.ed.sel.clear(); KD.ed.sel.add(e.id); KD.render(); KD.ui.renderSide(); await new Promise(r => setTimeout(r, 80));
      const h = document.querySelector('[data-h^="sg:1:' + e.id + '"]'); const b = h.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, e.id];""")
    pg.mouse.move(seg[0], seg[1]); pg.mouse.down(); pg.mouse.move(seg[0], seg[1] + 40, steps=6); pg.mouse.up(); pg.wait_for_timeout(60)
    r = E(f"const e = KD.edge('{seg[2]}'); const pts = KD.route(e, KD.page(), KD.edgeCache(KD.page())).pts; return [e.mid, pts[1].y - pts[0].y];")
    ok(r[0] and r[0]['ax'] == 'y' and r[1] > 50, f'przeciągnięcie odcinka obniża go {r}')
    E("KD.ui.undo();"); r = E(f"return KD.edge('{seg[2]}').mid || null;"); ok(r is None, 'cofnięcie przywraca trasę automatyczną')
    print('6. Eksporty (wszystkie strony z różnych modułów)')
    E("""KD.app.newProject('er', KD.MOD.er.templates[0]); KD.P.title = 'Test eksportu'; for (const [m, i] of [['uml', 0], ['uml', 2], ['flow', 4], ['net', 0]]) KD.ui.addPage(m, KD.MOD[m].templates[i]); KD.P.cur = 0; KD.ui.renderAll();""")
    res = {}
    E("await new Promise(r => setTimeout(r, 700));")  # autozapis
    for k, fid in enumerate(['png', 'jpg', 'webp', 'bmp', 'svg', 'pdf', 'docx', 'pptx', 'html', 'md', 'drawio', 'vsdx', 'graphml', 'dot', 'mmd', 'puml', 'sql-mysql', 'sql-pg', 'sql-sqlite', 'sql-mssql', 'dbml']):
        if k and k % 8 == 0: pg.reload(); pg.wait_for_timeout(600)
        with pg.expect_download(timeout=30000) as d:
            E(f"const f = KD.io.formats().find(x => x.id === '{fid}'); await f.run({{scale: 2, all: true, paper: 'a4', orient: 'auto', quality: 0.9}});")
        path = f'{OUT}/{d.value.suggested_filename}'; d.value.save_as(path); res[fid] = path
        ok(os.path.getsize(path) > 100, f'{fid}: {os.path.basename(path)} ({os.path.getsize(path)} B)')
    pg.reload(); pg.wait_for_timeout(600)
    E("window.showSaveFilePicker = undefined;")
    with pg.expect_download() as d: E("await KD.app.save(true);")
    path = f'{OUT}/{d.value.suggested_filename}'; d.value.save_as(path); res['kd'] = path
    ok(path.endswith('.CappyDiagram') and json.load(open(path))['format'] == 'KapiDiagram' and len(json.load(open(path))['pages']) == 5, f'zapis projektu {os.path.basename(path)}')
    # poprawność plików
    from pypdf import PdfReader
    ok(len(PdfReader(res['pdf']).pages) == 5, 'PDF: 5 stron')
    import docx, pptx
    ok(len(docx.Document(res['docx']).inline_shapes) == 5, 'DOCX: 5 obrazów (python-docx)')
    ok(len(pptx.Presentation(res['pptx']).slides) == 5, 'PPTX: 5 slajdów (python-pptx)')
    with open(res['bmp'], 'rb') as f: ok(f.read(2) == b'BM', 'BMP: nagłówek')
    with open(res['png'], 'rb') as f: ok(f.read(8) == b'\x89PNG\r\n\x1a\n', 'PNG: nagłówek')
    with open(res['jpg'], 'rb') as f: ok(f.read(3) == b'\xff\xd8\xff', 'JPG: nagłówek')
    z = zipfile.ZipFile(res['vsdx']); ok(z.testzip() is None and 'visio/pages/page5.xml' in z.namelist(), 'VSDX: poprawny ZIP, 5 stron')

    print('7. Import z powrotem')
    def imp(path, exp_pages=None):
        r = pg.evaluate("""async ([name, b64]) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); KD.app.newProject('flow'); const before = KD.P.pages.length; await KD.io.openFile(new File([u], name)); await new Promise(r => setTimeout(r, 300)); return [KD.P.pages.length, KD.P.pages.map(p => p.module + ':' + p.nodes.length + '/' + p.edges.length).join(' ')]; }""", [os.path.basename(path), __import__('base64').b64encode(open(path, 'rb').read()).decode()])
        return r
    for fid in ['kd', 'drawio', 'vsdx', 'graphml', 'dot', 'mmd', 'puml', 'sql-mysql', 'sql-pg', 'sql-sqlite', 'sql-mssql', 'dbml', 'png', 'svg']:
        r = imp(res[fid]); ok(r[0] >= 1 and not r[1].endswith(':0/0'), f'import {fid}: {r[1]}')
    for fid, code in [('xmi', 'KD.umlXmi'), ('md', None)]:
        if fid == 'xmi':
            E("KD.app.newProject('uml', KD.MOD.uml.templates[0]);")
            with pg.expect_download() as d: E("await KD.io.formats().find(x => x.id === 'xmi').run({});")
            path = f'{OUT}/{d.value.suggested_filename}'; d.value.save_as(path); r = imp(path); ok('uml:5/4' in r[1] or 'uml:5/' in r[1], f'XMI eksport → import: {r[1]}')
        else:
            r = imp(res['md']); ok(r[0] >= 4, f'Markdown (bloki Mermaid) → import: {r[1]}')
    # draw.io skompresowany (format zapisu w diagrams.net)
    r = pg.evaluate("""async () => { const xml = '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="Start" style="rounded=1;arcSize=50;" vertex="1" parent="1"><mxGeometry x="10" y="10" width="120" height="40" as="geometry"/></mxCell><mxCell id="b" value="x &amp;gt; 0" style="rhombus;" vertex="1" parent="1"><mxGeometry x="10" y="90" width="120" height="80" as="geometry"/></mxCell><mxCell id="c" value="Wczytaj x" style="shape=parallelogram;" vertex="1" parent="1"><mxGeometry x="10" y="200" width="120" height="40" as="geometry"/></mxCell><mxCell id="e" edge="1" source="a" target="b" parent="1"><mxGeometry relative="1" as="geometry"/></mxCell></root></mxGraphModel>'; const comp = KD.b64(await KD.deflateRaw(encodeURIComponent(xml))); const f = '<mxfile><diagram name="Strona-1">' + comp + '</diagram></mxfile>'; KD.app.newProject('flow'); await KD.io.openFile(new File([f], 'x.drawio')); await new Promise(r => setTimeout(r, 300)); return KD.page().nodes.map(n => n.type).join(',') + ' ' + KD.page().edges.length; }""")
    ok(r.startswith('flow.term,flow.dec,flow.io 1'), f'draw.io skompresowany: {r}')
    # wklejanie tekstu
    for txt, exp in [('flowchart TD\n A([START]) --> B[/Wczytaj x/] --> C{x > 0}\n C -->|TAK| D[y ← x]\n C -->|NIE| E([STOP])\n D --> E', 'flow'), ('classDiagram\n Animal <|-- Dog\n class Dog {\n +bark() void\n }', 'uml'), ('erDiagram\n CUSTOMER ||--o{ ORDER : places', 'er'), ('@startuml\nclass A\nclass B\nA <|-- B\n@enduml', 'uml'), ('CREATE TABLE a (id INT PRIMARY KEY);\nCREATE TABLE b (id INT PRIMARY KEY, a_id INT REFERENCES a(id));', 'er'), ('digraph G { a -> b -> c; a -> c [label="x"]; }', 'flow'), ('sequenceDiagram\n Alice->>Bob: Hi\n Bob-->>Alice: Hello', 'uml')]:
        r = E(f"KD.app.newProject('flow'); KD.io.pasteText({json.dumps(txt)}); await new Promise(r => setTimeout(r, 200)); return KD.page().module + ':' + KD.page().nodes.length + '/' + KD.page().edges.length;")
        ok(r.startswith(exp) and not r.endswith(':0/0'), f'wklejony tekst → {r}  ({txt.splitlines()[0][:30]})')

    print('8. Konwersja w LibreOffice (otwieranie plików pakietu Office)')
    import shutil
    if not shutil.which('soffice'): print('  – pominięto (brak LibreOffice)')
    else:
      import shlex
      for k in ['vsdx', 'docx', 'pptx']:
          os.system(f'timeout 150 soffice --headless --convert-to pdf --outdir {OUT}/lo-{k} {shlex.quote(res[k])} >/dev/null 2>&1')
          pdfp = f'{OUT}/lo-{k}/' + os.path.splitext(os.path.basename(res[k]))[0] + '.pdf'
          ok(os.path.exists(pdfp) and os.path.getsize(pdfp) > 1000, f'LibreOffice otwiera {k} ({os.path.getsize(pdfp) if os.path.exists(pdfp) else 0} B PDF)')

    print('9. Cofnij / ponów, kopiuj / wklej')
    r = E("KD.app.newProject('flow'); KD.ed.addNode('flow.proc', {x: 100, y: 100}, {noEdit: true}); KD.ed.select([KD.page().nodes[0].id]); KD.ed.copy(); KD.ed.paste(); const a = KD.page().nodes.length; KD.ui.undo(); const b = KD.page().nodes.length; KD.ui.redo(); return [a, b, KD.page().nodes.length];")
    ok(r == [2, 1, 2], f'kopiuj/wklej + cofnij/ponów: {r}')

    print('10. Angielski i tryb ciemny')
    E("KD.app.setLang('en'); KD.app.theme(); KD.app.newProject('uml', KD.MOD.uml.templates[0]);")
    ok(E("return document.querySelector('.side-tabs').textContent;").startswith('⚙️Properties'), 'interfejs po angielsku')
    pg.screenshot(path=f'{OUT}/en-dark.png')
    b.close()
print()
if errs: print('BŁĘDY KONSOLI:', *errs[:20], sep='\n  ')
print(f'Wynik: {"OK" if not fails and not errs else "BŁĘDY: " + str(len(fails)) + " / konsola: " + str(len(errs))}')
sys.exit(1 if fails or errs else 0)
