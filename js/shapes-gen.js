/* CappyDiagram · kształty ogólne (dostępne we wszystkich modułach) i proste połączenia */
'use strict';
(function () {
const { t, esc } = KD;
const N = (pl, en) => () => t(pl, en);

KD.shape('g.text', { mod: 'gen', name: N('Tekst', 'Text'), w: 120, h: 36, geo: 'rect', text: N('Tekst', 'Text'), st: { fill: 'none', stroke: 'none', shadow: false }, gloss: false });
KD.shape('g.rect', { mod: 'gen', name: N('Prostokąt', 'Rectangle'), geo: 'rect', st: { fill: '#e0f2fe', stroke: '#0284c7' } });
KD.shape('g.round', { mod: 'gen', name: N('Zaokrąglony', 'Rounded'), geo: 'round', st: { fill: '#dcfce7', stroke: '#16a34a', r: 10 } });
KD.shape('g.ellipse', { mod: 'gen', name: N('Elipsa', 'Ellipse'), geo: 'ellipse', w: 120, h: 70, st: { fill: '#fce7f3', stroke: '#db2777' } });
KD.shape('g.circle', { mod: 'gen', name: N('Koło', 'Circle'), geo: 'ellipse', anchorGeo: 'ellipse', w: 70, h: 70, keepRatio: true, st: { fill: '#fef3c7', stroke: '#d97706' } });
KD.shape('g.diamond', { mod: 'gen', name: N('Romb', 'Diamond'), geo: 'diamond', w: 110, h: 80, st: { fill: '#ede9fe', stroke: '#7c3aed' } });
KD.shape('g.tri', { mod: 'gen', name: N('Trójkąt', 'Triangle'), geo: 'tri', w: 90, h: 80, st: { fill: '#ffedd5', stroke: '#ea580c' } });
KD.shape('g.hex', { mod: 'gen', name: N('Sześciokąt', 'Hexagon'), geo: 'hex', w: 120, h: 64, st: { fill: '#ccfbf1', stroke: '#0d9488' } });
KD.shape('g.para', { mod: 'gen', name: N('Równoległobok', 'Parallelogram'), geo: 'para', st: { fill: '#e0e7ff', stroke: '#4f46e5' } });
KD.shape('g.cyl', { mod: 'gen', name: N('Walec / baza', 'Cylinder / DB'), geo: 'cyl', w: 90, h: 90, st: { fill: '#f1f5f9', stroke: '#475569' } });
KD.shape('g.cloud', { mod: 'gen', name: N('Chmura', 'Cloud'), geo: 'cloud', w: 140, h: 90, st: { fill: '#f0f9ff', stroke: '#0ea5e9' } });
KD.shape('g.doc', { mod: 'gen', name: N('Dokument', 'Document'), geo: 'doc', w: 110, h: 70, st: { fill: '#fff', stroke: '#64748b' } });
KD.shape('g.note', { mod: 'gen', name: N('Notatka', 'Note'), geo: 'note', w: 140, h: 80, text: N('Notatka', 'Note'), st: { fill: '#fef9c3', stroke: '#ca8a04', align: 'l', valign: 't', fs: 12 } });
KD.shape('g.frame', {
  mod: 'gen', name: N('Ramka / grupa', 'Frame / group'), container: true, w: 320, h: 220, geo: 'round', text: N('Grupa', 'Group'),
  st: { fill: '#f8fafc', stroke: '#94a3b8', dash: '6 4', shadow: false, align: 'l', valign: 't', bold: true, fs: 12, r: 12, color: '#475569' },
  textBox: n => ({ x: 10, y: 6, w: n.w - 20, h: 20 }), gloss: false,
});
KD.shape('g.image', {
  mod: 'gen', name: N('Obraz', 'Image'), w: 160, h: 120, noText: true, gloss: false, st: { fill: 'none', stroke: 'none', shadow: false },
  draw: (n, st) => KD.imgSrc(n.d.src) ? `<image href="${esc(n.d.src)}" x="0" y="0" width="${n.w}" height="${n.h}" preserveAspectRatio="xMidYMid meet"/>` : `<rect width="${n.w}" height="${n.h}" rx="8" fill="#f1f5f9" stroke="#94a3b8" stroke-dasharray="5 4"/><text x="${n.w / 2}" y="${n.h / 2 + 5}" text-anchor="middle" font-size="13" fill="#64748b">🖼 ${esc(t('Obraz', 'Image'))}</text>`,
});

KD.edgeType('g.arrow', { mod: 'gen', name: N('Strzałka', 'Arrow'), s: 'none', e: 'arrow' });
KD.edgeType('g.line', { mod: 'gen', name: N('Linia', 'Line'), s: 'none', e: 'none' });
KD.edgeType('g.both', { mod: 'gen', name: N('Strzałka w obie strony', 'Two-way arrow'), s: 'arrow', e: 'arrow' });
KD.edgeType('g.dashed', { mod: 'gen', name: N('Przerywana strzałka', 'Dashed arrow'), s: 'none', e: 'open', dash: true });

KD.GEN_PALETTE = ['g.text', 'g.rect', 'g.round', 'g.ellipse', 'g.circle', 'g.diamond', 'g.tri', 'g.hex', 'g.para', 'g.cyl', 'g.cloud', 'g.doc', 'g.note', 'g.frame', 'g.image'];
/** zakończenia linii do wyboru w inspektorze */
KD.ENDS = () => [['none', t('brak', 'none')], ['arrow', t('strzałka', 'arrow')], ['open', t('otwarta strzałka', 'open arrow')], ['tri', t('trójkąt (dziedziczenie)', 'triangle (inheritance)')], ['dia', t('romb pusty (agregacja)', 'hollow diamond (aggregation)')], ['diaF', t('romb pełny (kompozycja)', 'filled diamond (composition)')], ['circ', t('kółko', 'circle')], ['dot', t('kropka', 'dot')], ['one', t('jeden (||)', 'one (||)')], ['zeroOne', t('zero lub jeden', 'zero or one')], ['oneMany', t('jeden lub wiele', 'one or many')], ['zeroMany', t('zero lub wiele', 'zero or many')]];
})();
