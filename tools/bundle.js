#!/usr/bin/env node
/* CappyDiagram w jednym pliku:
   dist/CappyDiagram.html          – cała aplikacja (style i skrypty wbudowane), działa offline z dysku
   dist/kapidiagram-embed.js      – ta sama aplikacja jako tekst (window.KAPIDIAGRAM_HTML) do osadzania w innych programach
   Użycie: node tools/bundle.js */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
let html = read('index.html');
html = html.replace(/<link rel="stylesheet" href="(?!https?:)([^"?]+)(?:\?[^"]*)?">/g, (_, f) => '<style>\n' + read(f) + '\n</style>');
html = html.replace(/<script src="(?!https?:)([^"?]+)(?:\?[^"]*)?"><\/script>/g, (_, f) => '<script>\n' + read(f).replace(/<\/script/gi, '<\\/script') + '\n</script>');
html = html.replace('<link rel="icon" href="icon.svg" type="image/svg+xml">', '<link rel="icon" href="data:image/svg+xml;base64,' + Buffer.from(read('icon.svg')).toString('base64') + '">');
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'dist', 'CappyDiagram.html'), html);
const embed = `/* CappyDiagram ${new Date().toISOString().slice(0, 10)} – © 2026 CappySoft.pl – MIT. Wygenerowano: node tools/bundle.js */\nwindow.KAPIDIAGRAM_HTML = ${JSON.stringify(html).replace(/<\/script/gi, '<\\/script')};\n`;
fs.writeFileSync(path.join(ROOT, 'dist', 'kapidiagram-embed.js'), embed);
console.log('dist/CappyDiagram.html', Math.round(html.length / 1024) + ' KB;', 'dist/kapidiagram-embed.js', Math.round(embed.length / 1024) + ' KB');
