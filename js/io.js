/* KapiDiagram · eksport i import: obrazy, PDF, Office (DOCX, PPTX, VSDX), draw.io, GraphML, DOT, Mermaid, PlantUML, HTML, Markdown */
'use strict';
(function () {
const { t, esc, xesc, num, color, one, md, fence, makeZip, readZip, download, safeName, zlibDeflate, b64, unb64, inflateRaw } = KD;
const IO = KD.io = {};

/* ============ RASTER ============ */
function svgToCanvas(svg, scale = 2) {
  return new Promise((res, rej) => {
    const m = /width="([\d.]+)" height="([\d.]+)"/.exec(svg); const W = +m[1], H = +m[2];
    const img = new Image(); const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
    img.onload = () => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * scale)); c.height = Math.max(1, Math.round(H * scale)); const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error(t('Nie udało się narysować obrazu.', 'Could not render the image.'))); };
    img.src = url;
  });
}
IO.svgToCanvas = svgToCanvas;
const canvasBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
async function pageCanvas(pg, o = {}) { return svgToCanvas(KD.pageSVG(pg, { bg: o.transparent ? '' : '#ffffff', title: o.title ? pg.name : '', pad: o.pad, mono: o.mono, flat: o.mono }), o.scale || 2); }
IO.pageCanvas = pageCanvas;
function bmp(c) {
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; const row = Math.ceil(w * 3 / 4) * 4; const size = 54 + row * h;
  const b = new Uint8Array(size), v = new DataView(b.buffer);
  b[0] = 66; b[1] = 77; v.setUint32(2, size, true); v.setUint32(10, 54, true); v.setUint32(14, 40, true); v.setInt32(18, w, true); v.setInt32(22, h, true); v.setUint16(26, 1, true); v.setUint16(28, 24, true); v.setUint32(34, row * h, true); v.setInt32(38, 3780, true); v.setInt32(42, 3780, true);
  for (let y = 0; y < h; y++) { const o = 54 + (h - 1 - y) * row; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, a = d[i + 3] / 255; b[o + x * 3] = Math.round(d[i + 2] * a + 255 * (1 - a)); b[o + x * 3 + 1] = Math.round(d[i + 1] * a + 255 * (1 - a)); b[o + x * 3 + 2] = Math.round(d[i] * a + 255 * (1 - a)); } }
  return new Blob([b], { type: 'image/bmp' });
}

/* ============ PDF (strony z obrazem bezstratnym) ============ */
const PAPER = { a4: [595.28, 841.89], a3: [841.89, 1190.55], letter: [612, 792] };
async function makePdf(pages, o = {}) {
  const objs = []; const add = s => { objs.push(s); return objs.length; };
  const kids = []; const catalogId = add(null), pagesId = add(null);
  for (const pg of pages) {
    const c = await pageCanvas(pg, { scale: o.scale || 2.5, title: o.title, mono: o.mono });
    const w = c.width, h = c.height; const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    const rgb = new Uint8Array(w * h * 3); for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { rgb[j] = d[i]; rgb[j + 1] = d[i + 1]; rgb[j + 2] = d[i + 2]; }
    const z = await zlibDeflate(rgb);
    const iw = w / (o.scale || 2.5) * 0.75, ih = h / (o.scale || 2.5) * 0.75; // px → pt
    let PW, PH;
    if (o.paper === 'fit' || !PAPER[o.paper]) { PW = iw + 56; PH = ih + 56; }
    else { [PW, PH] = PAPER[o.paper]; const land = o.orient === 'landscape' || (o.orient !== 'portrait' && iw > ih); if (land) [PW, PH] = [PH, PW]; }
    const k = Math.min((PW - 56) / iw, (PH - 56) / ih, o.paper === 'fit' ? 1 : 1.6); const dw = iw * k, dh = ih * k; const dx = (PW - dw) / 2, dy = PH - 28 - dh;
    const imgId = add({ dict: `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${z.length} >>`, data: z });
    const content = `q ${dw.toFixed(2)} 0 0 ${dh.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im1 Do Q`;
    const cId = add({ dict: `<< /Length ${content.length} >>`, data: KD.u8(content) });
    const pId = add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PW.toFixed(2)} ${PH.toFixed(2)}] /Resources << /XObject << /Im1 ${imgId} 0 R >> >> /Contents ${cId} 0 R >>`);
    kids.push(pId);
  }
  objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  const infoId = add(`<< /Producer (KapiDiagram - CappySoft.pl) /Title <${utf16hex(KD.P.title)}> /CreationDate (D:${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}) >>`);
  const parts = []; let len = 0; const offs = [];
  const push = x => { const u = typeof x === 'string' ? KD.u8(x) : x; parts.push(u); len += u.length; };
  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  objs.forEach((o, i) => { offs.push(len); if (typeof o === 'string') push(`${i + 1} 0 obj\n${o}\nendobj\n`); else { push(`${i + 1} 0 obj\n${o.dict}\nstream\n`); push(o.data); push('\nendstream\nendobj\n'); } });
  const xref = len; push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
function utf16hex(s) { let h = 'FEFF'; for (const ch of String(s)) { const c = ch.codePointAt(0); if (c > 0xffff) continue; h += c.toString(16).padStart(4, '0').toUpperCase(); } return h; }
IO.makePdf = makePdf;

/* ============ DOCX ============ */
async function makeDocx(pages) {
  const imgs = []; for (const pg of pages) { const c = await pageCanvas(pg, { scale: 2 }); imgs.push({ c, png: new Uint8Array(await (await canvasBlob(c, 'image/png')).arrayBuffer()) }); }
  const maxW = 6.3 * 914400, maxH = 8.6 * 914400;
  const body = pages.map((pg, i) => {
    const { c } = imgs[i]; let cx = c.width / 2 * 9525, cy = c.height / 2 * 9525; const k = Math.min(1, maxW / cx, maxH / cy); cx = Math.round(cx * k); cy = Math.round(cy * k);
    return `${i ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : ''}<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">${xesc(pages.length > 1 ? `${KD.P.title} – ${pg.name}` : KD.P.title)}</w:t></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${i + 1}" name="Diagram ${i + 1}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i + 1}" name="diagram${i + 1}.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rImg${i + 1}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:i/><w:color w:val="64748B"/><w:sz w:val="18"/></w:rPr><w:t xml:space="preserve">${xesc(t('Rysunek', 'Figure'))} ${i + 1}. ${xesc(pg.name)} – KapiDiagram</w:t></w:r></w:p>`;
  }).join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="${KD.lang === 'en' ? 'en-US' : 'pl-PL'}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="120"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="160"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:color w:val="3730A3"/><w:sz w:val="32"/></w:rPr></w:style></w:styles>`;
  const files = [
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
    { name: 'word/_rels/document.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${imgs.map((_, i) => `<Relationship Id="rImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/diagram${i + 1}.png"/>`).join('')}</Relationships>` },
    { name: 'word/document.xml', data: doc }, { name: 'word/styles.xml', data: styles },
    ...imgs.map((im, i) => ({ name: `word/media/diagram${i + 1}.png`, data: im.png })),
    ...docProps(),
  ];
  return makeZip(files, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}
function docProps(app = 'KapiDiagram') {
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  return [{ name: 'docProps/core.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xesc(KD.P.title)}</dc:title><dc:creator>KapiDiagram</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>` },
    { name: 'docProps/app.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>${app} – CappySoft.pl</Application></Properties>` }];
}

/* ============ PPTX ============ */
const NS_P = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const GRP = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const THEME = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="KapiDiagram"><a:themeElements><a:clrScheme name="KapiDiagram"><a:dk1><a:srgbClr val="1E293B"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="312E81"/></a:dk2><a:lt2><a:srgbClr val="F1F5F9"/></a:lt2><a:accent1><a:srgbClr val="4F46E5"/></a:accent1><a:accent2><a:srgbClr val="7C3AED"/></a:accent2><a:accent3><a:srgbClr val="0D9488"/></a:accent3><a:accent4><a:srgbClr val="0284C7"/></a:accent4><a:accent5><a:srgbClr val="EA580C"/></a:accent5><a:accent6><a:srgbClr val="16A34A"/></a:accent6><a:hlink><a:srgbClr val="2563EB"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink></a:clrScheme><a:fontScheme name="KapiDiagram"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="KapiDiagram"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="28575"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;
async function makePptx(pages) {
  const SW = 12192000, SH = 6858000; const files = []; const slides = [];
  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i]; const c = await pageCanvas(pg, { scale: 2 }); const png = new Uint8Array(await (await canvasBlob(c, 'image/png')).arrayBuffer());
    let cx = c.width / 2 * 9525, cy = c.height / 2 * 9525; const k = Math.min((SW - 914400) / cx, (SH - 1600200) / cy); cx = Math.round(cx * k); cy = Math.round(cy * k);
    const ox = Math.round((SW - cx) / 2), oy = Math.round(1200000 + (SH - 1200000 - 300000 - cy) / 2);
    const title = pages.length > 1 ? `${KD.P.title} – ${pg.name}` : KD.P.title;
    files.push({ name: `ppt/slides/slide${i + 1}.xml`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld ${NS_P}><p:cSld><p:spTree>${GRP}<p:sp><p:nvSpPr><p:cNvPr id="2" name="${xesc(t('Tytuł', 'Title'))}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="457200" y="300000"/><a:ext cx="${SW - 914400}" cy="700000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" anchor="ctr"/><a:lstStyle/><a:p><a:r><a:rPr lang="${KD.lang === 'en' ? 'en-US' : 'pl-PL'}" sz="3000" b="1"><a:solidFill><a:srgbClr val="312E81"/></a:solidFill></a:rPr><a:t>${xesc(title)}</a:t></a:r></a:p></p:txBody></p:sp><p:pic><p:nvPicPr><p:cNvPr id="3" name="Diagram"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="${ox}" y="${oy}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>` });
    files.push({ name: `ppt/slides/_rels/slide${i + 1}.xml.rels`, data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/diagram${i + 1}.png"/></Relationships>` });
    files.push({ name: `ppt/media/diagram${i + 1}.png`, data: png });
    slides.push(i + 1);
  }
  files.unshift(
    { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slides.map(i => `<Override PartName="/ppt/slides/slide${i}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`).join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
    { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
    { name: 'ppt/presentation.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation ${NS_P} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${slides.map(i => `<p:sldId id="${255 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst><p:sldSz cx="${SW}" cy="${SH}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>` },
    { name: 'ppt/_rels/presentation.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>${slides.map(i => `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i}.xml"/>`).join('')}</Relationships>` },
    { name: 'ppt/slideMasters/slideMaster1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster ${NS_P}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>` },
    { name: 'ppt/slideMasters/_rels/slideMaster1.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>` },
    { name: 'ppt/slideLayouts/slideLayout1.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout ${NS_P} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${GRP}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>` },
    { name: 'ppt/slideLayouts/_rels/slideLayout1.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>` },
    { name: 'ppt/theme/theme1.xml', data: THEME },
    ...docProps(),
  );
  return makeZip(files, 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
}

/* ============ opis węzła tekstem (dla formatów bez naszych kształtów) ============ */
function plainLabel(n) {
  if (n.type === 'er.entity') return [n.text, ...(n.d.attrs || []).map(a => `${a.pk ? 'PK ' : a.fk ? 'FK ' : ''}${a.n} : ${String(a.t || '').toLowerCase()}`)].join('\n');
  if (/^uml\.(class|abstract|interface|enum|object)$/.test(n.type)) return [(n.d.stereo ? `«${n.d.stereo}» ` : '') + n.text, ...(n.d.attrs || []), ...(n.d.ops || [])].join('\n');
  if (n.type.startsWith('net.')) return [n.text, ...(n.d.ifaces || []).filter(i => i.ip).map(i => i.ip)].join('\n');
  return n.text || '';
}
IO.plainLabel = plainLabel;
const geoOf = n => (KD.SH[n.type] || {}).geo || 'rect';
const colors = n => { const st = KD.stOf(n); const ok = c => /^#[0-9a-f]{6}$/i.test(c || ''); return { fill: ok(st.fill) ? st.fill : n.type === 'er.entity' ? '#ffffff' : 'none', stroke: ok(st.stroke) ? st.stroke : '#475569', color: ok(st.color) ? st.color : '#1e293b', fs: num(st.fs, 13), bold: st.bold, italic: st.italic, dash: !!st.dash }; };
function endsOf(e) { const E = KD.ET[e.type] || {}; return E.ends ? E.ends(e) : [e.d.se || E.s || 'none', e.d.ee || E.e || 'none']; }

/* ============ draw.io ============ */
const DIO_SHAPE = { rect: 'rounded=0;', round: 'rounded=1;', ellipse: 'ellipse;', diamond: 'rhombus;', para: 'shape=parallelogram;perimeter=parallelogramPerimeter;fixedSize=1;size=12;', hex: 'shape=hexagon;perimeter=hexagonPerimeter2;fixedSize=1;size=16;', stadium: 'rounded=1;arcSize=50;', cyl: 'shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=10;', doc: 'shape=document;boundedLbl=1;', note: 'shape=note;size=14;', tri: 'triangle;direction=north;', cloud: 'ellipse;shape=cloud;', folder: 'shape=folder;tabWidth=80;tabHeight=14;tabPosition=left;', cube: 'shape=cube;size=12;', pentR: 'shape=step;perimeter=stepPerimeter;fixedSize=1;size=14;', notchL: 'shape=step;perimeter=stepPerimeter;fixedSize=1;size=14;flipH=1;' };
const DIO_TYPE = { 'uml.actor': 'shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;', 'uml.actorline': 'shape=umlLifeline;participant=umlActor;perimeter=lifelinePerimeter;container=1;collapsible=0;size=60;', 'uml.lifeline': 'shape=umlLifeline;perimeter=lifelinePerimeter;container=1;collapsible=0;size=40;', 'uml.start': 'ellipse;fillColor=#1e293b;', 'uml.end': 'ellipse;shape=endState;fillColor=#1e293b;', 'uml.flowfinal': 'shape=sumEllipse;perimeter=ellipsePerimeter;', 'uml.fork': 'rounded=0;fillColor=#1e293b;', 'flow.sub': 'shape=process;size=0.08;', 'g.text': 'text;strokeColor=none;fillColor=none;', 'uml.component': 'shape=component;align=left;spacingLeft=36;', 'uml.fragment': 'shape=umlFrame;width=60;height=22;', 'g.frame': 'swimlane;startSize=26;rounded=1;dashed=1;', 'uml.system': 'swimlane;startSize=26;', 'uml.lane': 'swimlane;startSize=30;', 'uml.package': 'shape=folder;tabWidth=80;tabHeight=14;tabPosition=left;',
  'net.router': 'shape=mxgraph.cisco.routers.router;', 'net.switch': 'shape=mxgraph.cisco.switches.workgroup_switch;', 'net.hub': 'shape=mxgraph.cisco.hubs_and_gateways.small_hub;', 'net.ap': 'shape=mxgraph.cisco.wireless.access_point;', 'net.pc': 'shape=mxgraph.cisco.computers_and_peripherals.pc;', 'net.laptop': 'shape=mxgraph.cisco.computers_and_peripherals.laptop;', 'net.server': 'shape=mxgraph.cisco.servers.fileserver;', 'net.printer': 'shape=mxgraph.cisco.computers_and_peripherals.printer;', 'net.phone': 'shape=mxgraph.cisco.misc.cell_phone;', 'net.firewall': 'shape=mxgraph.cisco.security.firewall;', 'net.modem': 'shape=mxgraph.cisco.modems_and_phones.cable_modem;', 'net.cloud': 'shape=mxgraph.cisco.storage.cloud;' };
const DIO_END = { none: ['none', 0], arrow: ['block', 1], arrowS: ['block', 1], open: ['open', 0], tri: ['block', 0], dia: ['diamond', 0], diaF: ['diamond', 1], circ: ['oval', 0], dot: ['oval', 1], cross: ['cross', 0], one: ['ERmandOne', 0], zeroOne: ['ERzeroToOne', 0], oneMany: ['ERoneToMany', 0], zeroMany: ['ERzeroToMany', 0], many: ['ERmany', 0] };
function htmlLabel(n) {
  const h = s => esc(s);
  if (n.type === 'er.entity') return `<p style="margin:0;padding:4px;text-align:center;font-weight:bold;background:${KD.stOf(n).fill};color:#fff">${h(n.text)}</p><hr style="margin:0"/><p style="margin:2px 6px">${(n.d.attrs || []).map(a => `${a.pk ? '🔑 <b>' : a.fk ? '🔗 ' : ''}${h(a.n)}${a.pk ? '</b>' : ''} <i style="color:#64748b">${h(String(a.t || '').toLowerCase())}</i>`).join('<br/>')}</p>`;
  return `<p style="margin:0;padding:4px;text-align:center">${n.d.stereo ? `<i>«${h(n.d.stereo)}»</i><br/>` : ''}<b${n.d.abstract ? ' style="font-style:italic"' : ''}>${h(n.text)}</b></p>${n.d.hideA ? '' : `<hr size="1"/><p style="margin:0 6px">${(n.d.attrs || []).map(h).join('<br/>') || '&nbsp;'}</p>`}${n.d.hideO ? '' : `<hr size="1"/><p style="margin:0 6px">${(n.d.ops || []).map(h).join('<br/>') || '&nbsp;'}</p>`}`;
}
function toDrawio(pages) {
  const out = ['<?xml version="1.0" encoding="UTF-8"?>', `<mxfile host="KapiDiagram" agent="KapiDiagram – CappySoft.pl" version="24.0.0">`];
  pages.forEach((pg, pi) => {
    out.push(`  <diagram id="${xesc(pg.id)}" name="${xesc(pg.name)}">`, '    <mxGraphModel dx="1200" dy="800" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1169" pageHeight="827" math="0" shadow="0">', '      <root>', '        <mxCell id="0"/>', '        <mxCell id="1" parent="0"/>');
    for (const n of KD.drawOrder(pg)) {
      const c = colors(n); const html = n.type === 'er.entity' || /^uml\.(class|abstract|interface|enum|object)$/.test(n.type);
      let style = (DIO_TYPE[n.type] || DIO_SHAPE[geoOf(n)] || 'rounded=0;') + 'whiteSpace=wrap;html=1;';
      if (html) style = 'verticalAlign=top;align=left;overflow=fill;html=1;whiteSpace=wrap;rounded=1;arcSize=4;';
      if (n.type.startsWith('net.')) style += 'verticalLabelPosition=bottom;verticalAlign=top;aspect=fixed;';
      style += `fillColor=${n.type === 'er.entity' || html ? '#ffffff' : c.fill};strokeColor=${c.stroke};fontColor=${c.color};fontSize=${c.fs};${c.bold || c.italic ? `fontStyle=${(c.bold ? 1 : 0) + (c.italic ? 2 : 0)};` : ''}${c.dash ? 'dashed=1;' : ''}`;
      if (n.type === 'g.image' && n.d.src) style = `shape=image;html=1;verticalLabelPosition=bottom;verticalAlign=top;imageAspect=1;aspect=fixed;image=${KD.imgSrc(n.d.src).replace(';base64', '').replace(/[;"'<>\s]/g, c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0').toUpperCase())};`;
      const val = html ? htmlLabel(n) : esc(plainLabel(n)).replace(/\n/g, '<br>');
      out.push(`        <mxCell id="${xesc(n.id)}" value="${xesc(val)}" style="${xesc(style)}" vertex="1" parent="1"><mxGeometry x="${Math.round(n.x)}" y="${Math.round(n.y)}" width="${Math.round(n.w)}" height="${Math.round(n.h)}" as="geometry"/></mxCell>`);
    }
    for (const e of pg.edges) {
      const st = KD.estOf(e); const E = KD.ET[e.type] || {}; const [s, en] = endsOf(e); const route = st.route || E.route || (KD.MOD[pg.module] || {}).route;
      const [ea, ef] = DIO_END[en] || DIO_END.none, [sa, sf] = DIO_END[s] || DIO_END.none;
      const style = `${route === 'orth' ? 'edgeStyle=orthogonalEdgeStyle;rounded=1;' : route === 'curve' ? 'curved=1;' : ''}html=1;endArrow=${ea};endFill=${ef};startArrow=${sa};startFill=${sf};strokeColor=${st.stroke[0] === '#' ? st.stroke : '#475569'};strokeWidth=${st.sw};${(st.dash || E.dash) ? 'dashed=1;' : ''}endSize=10;startSize=10;`;
      out.push(`        <mxCell id="${xesc(e.id)}" value="${xesc(esc(e.text || ''))}" style="${xesc(style)}" edge="1" parent="1" source="${xesc(e.s.n)}" target="${xesc(e.t.n)}"><mxGeometry relative="1" as="geometry"/></mxCell>`);
      const L = E.endLabels ? E.endLabels(e) : [e.sl, e.tl];
      L.forEach((v, k) => { if (v) out.push(`        <mxCell id="${xesc(e.id)}_${k ? 't' : 's'}" value="${xesc(esc(v))}" style="edgeLabel;resizable=0;html=1;align=${k ? 'right' : 'left'};verticalAlign=bottom;" vertex="1" connectable="0" parent="${xesc(e.id)}"><mxGeometry x="${k ? 1 : -1}" relative="1" as="geometry"><mxPoint as="offset"/></mxGeometry></mxCell>`); });
    }
    out.push('      </root>', '    </mxGraphModel>', '  </diagram>');
  });
  out.push('</mxfile>'); return out.join('\n') + '\n';
}
function stripHtml(s) { const d = document.createElement('template'); d.innerHTML = String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p)>/gi, '\n').replace(/<hr[^>]*>/gi, '\n'); return d.content.textContent.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim(); }
async function parseDrawio(src) {
  const doc = new DOMParser().parseFromString(src, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('draw.io?');
  let diagrams = [...doc.getElementsByTagName('diagram')]; const pages = [];
  const models = diagrams.length ? diagrams : [doc.documentElement];
  for (const d of models) {
    let model = d.getElementsByTagName('mxGraphModel')[0];
    if (!model && d.textContent.trim()) { try { const raw = await inflateRaw(unb64(d.textContent.trim())); const xml = decodeURIComponent(new TextDecoder().decode(raw)); model = new DOMParser().parseFromString(xml, 'application/xml').documentElement; } catch (e) { continue; } }
    if (!model) continue;
    const cells = [...model.getElementsByTagName('mxCell')]; const byId = Object.create(null); cells.forEach(c => { byId[c.getAttribute('id')] = c; });
    const styleOf = c => Object.fromEntries((c.getAttribute('style') || '').split(';').filter(Boolean).map(p => { const i = p.indexOf('='); return i < 0 ? [p, '1'] : [p.slice(0, i), p.slice(i + 1)]; }));
    const abs = c => { const g = c.getElementsByTagName('mxGeometry')[0]; let x = +(g && g.getAttribute('x') || 0), y = +(g && g.getAttribute('y') || 0); let p = byId[c.getAttribute('parent')]; const been = new Set(); while (p && p.getAttribute('vertex') === '1' && !been.has(p)) { been.add(p); const pg2 = p.getElementsByTagName('mxGeometry')[0]; x += +(pg2 && pg2.getAttribute('x') || 0); y += +(pg2 && pg2.getAttribute('y') || 0); p = byId[p.getAttribute('parent')]; } return { x, y, w: +(g && g.getAttribute('width') || 120), h: +(g && g.getAttribute('height') || 60) }; };
    const all = cells.map(c => ({ c, s: styleOf(c) }));
    const umlish = all.some(x => /uml/i.test(x.s.shape || '')), flowish = all.some(x => 'rhombus' in x.s) && all.some(x => /parallelogram/.test(x.s.shape || '')), erish = all.some(x => /^ER/.test(x.s.endArrow || '') || x.s.shape === 'table');
    const pg = KD.newPage(erish ? 'er' : umlish ? 'uml' : flowish ? 'flow' : 'flow', d.getAttribute && d.getAttribute('name') || t('Import', 'Import'));
    const map = Object.create(null);
    for (const { c, s } of all) {
      if (c.getAttribute('vertex') !== '1' || c.getAttribute('connectable') === '0' || 'edgeLabel' in s) continue;
      const g = abs(c); const shape = s.shape || ''; let type = 'g.rect';
      if ('text' in s) type = 'g.text'; else if (shape === 'umlActor') type = 'uml.actor'; else if (shape === 'umlLifeline') type = 'uml.lifeline'; else if ('ellipse' in s) type = shape === 'cloud' ? 'g.cloud' : flowish && g.w < 50 ? 'flow.conn' : umlish ? 'uml.usecase' : 'g.ellipse';
      else if ('rhombus' in s) type = flowish ? 'flow.dec' : 'g.diamond'; else if (shape === 'parallelogram') type = flowish ? 'flow.io' : 'g.para'; else if (/hexagon/.test(shape)) type = 'g.hex'; else if (/cylinder/.test(shape)) type = 'g.cyl'; else if (shape === 'document') type = 'g.doc'; else if (shape === 'note') type = 'g.note'; else if (shape === 'process') type = 'flow.sub'; else if ('swimlane' in s) type = 'g.frame'; else if (shape === 'cloud') type = 'g.cloud'; else if (shape === 'image') type = 'g.image';
      else if (/mxgraph\.cisco/.test(shape)) { const k = Object.entries(DIO_TYPE).find(([, v]) => v.includes(shape)); type = k ? k[0] : 'g.rect'; if (type.startsWith('net.')) pg.module = 'net'; }
      else if (s.rounded === '1' && s.arcSize === '50' && flowish) type = 'flow.term'; else if (s.rounded === '1') type = flowish ? 'flow.proc' : 'g.round'; else if (flowish) type = 'flow.proc';
      const n = KD.newNode(type, Math.round(g.x), Math.round(g.y), { w: Math.round(g.w), h: Math.round(g.h), text: stripHtml(c.getAttribute('value')) });
      if (type === 'g.image') { n.d.src = (s.image || '').replace(/^data:image\/(\w+),/, 'data:image/$1;base64,'); n.text = ''; }
      const st = {}; if (/^#[0-9a-f]{6}$/i.test(s.fillColor || '')) st.fill = s.fillColor; if (/^#[0-9a-f]{6}$/i.test(s.strokeColor || '')) st.stroke = s.strokeColor; if (/^#[0-9a-f]{6}$/i.test(s.fontColor || '')) st.color = s.fontColor; if (s.fontSize) st.fs = +s.fontSize; if (s.fontStyle) { st.bold = !!(+s.fontStyle & 1); st.italic = !!(+s.fontStyle & 2); } if (s.dashed === '1') st.dash = '6 4';
      if (type.startsWith('g.') || type.startsWith('flow.')) n.st = st;
      map[c.getAttribute('id')] = n; pg.nodes.push(n);
    }
    const REV = Object.fromEntries(Object.entries(DIO_END).map(([k, [v, f]]) => [v + f, k]));
    for (const { c, s } of all) {
      if (c.getAttribute('edge') !== '1') continue; const A = map[c.getAttribute('source')], B = map[c.getAttribute('target')]; if (!A || !B) continue;
      const ea = REV[(s.endArrow || 'classic').replace('classic', 'block') + (s.endFill === '0' ? 0 : ['open', 'none', 'cross'].includes(s.endArrow) || /^ER/.test(s.endArrow || '') ? 0 : 1)] || 'arrow';
      const sa = REV[(s.startArrow || 'none') + (s.startFill === '0' || !s.startArrow || ['open', 'none'].includes(s.startArrow) || /^ER/.test(s.startArrow || '') ? 0 : 1)] || 'none';
      const type = pg.module === 'er' && A.type === 'er.entity' ? 'er.rel' : pg.module === 'flow' && ea === 'arrow' && sa === 'none' ? 'flow.arrow' : s.dashed === '1' ? 'g.dashed' : ea === 'none' && sa === 'none' ? 'g.line' : 'g.arrow';
      const e = KD.newEdge(type, A.id, B.id, { text: stripHtml(c.getAttribute('value')) });
      if (type.startsWith('g.')) { e.d.se = sa; e.d.ee = ea; }
      if (s.edgeStyle !== 'orthogonalEdgeStyle') e.st.route = s.curved === '1' ? 'curve' : 'straight';
      pg.edges.push(e);
    }
    if (pg.nodes.length) pages.push(pg);
  }
  if (!pages.length) throw new Error(t('Plik draw.io nie zawiera rysunku.', 'The draw.io file has no drawing.'));
  return pages;
}

/* ============ GraphML (yEd) ============ */
const YSH = { rect: 'rectangle', round: 'roundrectangle', ellipse: 'ellipse', diamond: 'diamond', para: 'parallelogram', hex: 'hexagon', stadium: 'roundrectangle', tri: 'triangle', cyl: 'rectangle', note: 'rectangle', doc: 'rectangle' };
function toGraphML(pg) {
  const L = ['<?xml version="1.0" encoding="UTF-8" standalone="no"?>', '<graphml xmlns="http://graphml.graphdrawing.org/xmlns" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:y="http://www.yworks.com/xml/graphml" xsi:schemaLocation="http://graphml.graphdrawing.org/xmlns http://www.yworks.com/xml/schema/graphml/1.1/ygraphml.xsd">', '  <key id="d0" for="node" yfiles.type="nodegraphics"/>', '  <key id="d1" for="edge" yfiles.type="edgegraphics"/>', '  <key id="d2" for="node" attr.name="label" attr.type="string"/>', '  <key id="d3" for="edge" attr.name="label" attr.type="string"/>', '  <key id="d4" for="node" attr.name="kd_type" attr.type="string"/>', `  <graph id="${xesc(pg.name)}" edgedefault="directed">`];
  for (let n of pg.nodes) { const c = colors(n); const lbl = plainLabel(n); n = KD.geo(n); L.push(`    <node id="${xesc(n.id)}"><data key="d2">${xesc(lbl)}</data><data key="d4">${xesc(n.type)}</data><data key="d0"><y:ShapeNode><y:Geometry x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}"/><y:Fill color="${c.fill === 'none' ? '#FFFFFF' : c.fill.toUpperCase()}" transparent="${c.fill === 'none'}"/><y:BorderStyle color="${c.stroke.toUpperCase()}" type="${c.dash ? 'dashed' : 'line'}" width="1.5"/><y:NodeLabel alignment="center" fontFamily="Dialog" fontSize="${c.fs}" fontStyle="${c.bold ? 'bold' : 'plain'}" textColor="${c.color.toUpperCase()}">${xesc(lbl)}</y:NodeLabel><y:Shape type="${YSH[geoOf(n)] || 'rectangle'}"/></y:ShapeNode></data></node>`); }
  for (const e of pg.edges) { const st = KD.estOf(e); const [s, en] = endsOf(e); const ya = k => ({ arrow: 'standard', arrowS: 'standard', open: 'plain', tri: 'white_delta', dia: 'white_diamond', diaF: 'diamond', circ: 'transparent_circle', dot: 'circle', one: 'crows_foot_one_mandatory', zeroOne: 'crows_foot_one_optional', oneMany: 'crows_foot_many_mandatory', zeroMany: 'crows_foot_many_optional' })[k] || 'none'; L.push(`    <edge id="${xesc(e.id)}" source="${xesc(e.s.n)}" target="${xesc(e.t.n)}"><data key="d3">${xesc(e.text || '')}</data><data key="d1"><y:PolyLineEdge><y:LineStyle color="${(st.stroke[0] === '#' ? st.stroke : '#475569').toUpperCase()}" type="${st.dash || (KD.ET[e.type] || {}).dash ? 'dashed' : 'line'}" width="${st.sw}"/><y:Arrows source="${ya(s)}" target="${ya(en)}"/>${e.text ? `<y:EdgeLabel>${xesc(e.text)}</y:EdgeLabel>` : ''}</y:PolyLineEdge></data></edge>`); }
  L.push('  </graph>', '</graphml>'); return L.join('\n') + '\n';
}
function parseGraphML(src) {
  const doc = new DOMParser().parseFromString(src, 'application/xml'); if (doc.querySelector('parsererror')) throw new Error('GraphML?');
  const keys = Object.create(null); for (const k of doc.getElementsByTagName('key')) keys[k.getAttribute('id')] = k.getAttribute('attr.name') || k.getAttribute('yfiles.type');
  const pg = KD.newPage('flow', 'GraphML'); const map = Object.create(null); let hasGeo = false;
  for (const el of doc.getElementsByTagName('node')) {
    let label = '', type = null, geo = null, shape = '';
    for (const d of el.getElementsByTagName('data')) { const k = keys[d.getAttribute('key')]; if (k === 'label' || k === 'name') label = d.textContent.trim(); if (k === 'kd_type') type = d.textContent.trim(); }
    const g = el.getElementsByTagNameNS('*', 'Geometry')[0]; if (g) { geo = { x: +g.getAttribute('x'), y: +g.getAttribute('y'), w: +g.getAttribute('width'), h: +g.getAttribute('height') }; hasGeo = true; }
    const nl = el.getElementsByTagNameNS('*', 'NodeLabel')[0]; if (!label && nl) label = nl.textContent.trim(); const sh = el.getElementsByTagNameNS('*', 'Shape')[0]; if (sh) shape = sh.getAttribute('type');
    if (!type || !KD.SH[type] || /^(er|uml)\./.test(type)) type = { ellipse: 'g.ellipse', diamond: 'g.diamond', parallelogram: 'g.para', hexagon: 'g.hex', roundrectangle: 'g.round', triangle: 'g.tri' }[shape] || 'g.rect';
    const n = KD.newNode(type, geo ? geo.x : 0, geo ? geo.y : 0, { text: label || el.getAttribute('id') }); if (geo) { n.w = geo.w || n.w; n.h = geo.h || n.h; }
    map[el.getAttribute('id')] = n; pg.nodes.push(n);
  }
  for (const el of doc.getElementsByTagName('edge')) { const A = map[el.getAttribute('source')], B = map[el.getAttribute('target')]; if (!A || !B) continue; let label = ''; for (const d of el.getElementsByTagName('data')) if (keys[d.getAttribute('key')] === 'label') label = d.textContent.trim(); const el2 = el.getElementsByTagNameNS('*', 'EdgeLabel')[0]; if (!label && el2) label = el2.textContent.trim(); pg.edges.push(KD.newEdge('g.arrow', A.id, B.id, { text: label })); }
  if (!pg.nodes.length) throw new Error(t('Brak węzłów w GraphML.', 'No nodes in GraphML.'));
  if (!hasGeo) KD.autoLayout(pg, { dir: 'TB' });
  return pg;
}

/* ============ DOT (Graphviz) ============ */
const DOT_SH = { rect: 'box', round: 'box', ellipse: 'ellipse', diamond: 'diamond', para: 'parallelogram', hex: 'hexagon', stadium: 'box', cyl: 'cylinder', note: 'note', doc: 'note', folder: 'folder', cube: 'box3d', tri: 'triangle' };
function toDot(pg) {
  const q = s => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"';
  const rq = s => String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/["{}|<>]/g, '\\$&').replace(/\n/g, '\\n'); // pole w kształcie „record”
  const L = [`digraph ${q(pg.name)} {`, `  graph [rankdir=${pg.module === 'er' ? 'LR' : 'TB'}, fontname="Arial", splines=${(KD.MOD[pg.module] || {}).route === 'orth' ? 'ortho' : 'true'}];`, '  node [fontname="Arial", fontsize=11, style="filled", fillcolor="#ffffff"];', '  edge [fontname="Arial", fontsize=10];'];
  for (const n of pg.nodes) {
    const c = colors(n); const id = 'n_' + n.id.replace(/\W/g, '');
    if (n.type === 'er.entity' || /^uml\.(class|abstract|interface|enum)$/.test(n.type)) { const rec = n.type === 'er.entity' ? `{${rq(n.text)}|${(n.d.attrs || []).map(a => (a.pk ? 'PK ' : a.fk ? 'FK ' : '') + rq(a.n) + ' : ' + rq(a.t)).join('\\l')}\\l}` : `{${n.d.stereo ? '«' + rq(n.d.stereo) + '»\\n' : ''}${rq(n.text)}|${(n.d.attrs || []).map(rq).join('\\l')}\\l|${(n.d.ops || []).map(rq).join('\\l')}\\l}`; L.push(`  ${id} [shape=record, label="${rec}", fillcolor="${c.fill === 'none' ? '#ffffff' : c.fill}", color="${c.stroke}"];`); continue; }
    L.push(`  ${id} [label=${q(plainLabel(n))}, shape=${DOT_SH[geoOf(n)] || 'box'}${geoOf(n) === 'round' || geoOf(n) === 'stadium' ? ', style="filled,rounded"' : ''}, fillcolor="${c.fill === 'none' ? '#ffffff' : c.fill}", color="${c.stroke}", fontcolor="${c.color}", pos="${Math.round(n.x + n.w / 2)},${Math.round(-(n.y + n.h / 2))}!"];`);
  }
  const ar = k => ({ arrow: 'normal', arrowS: 'normal', open: 'vee', tri: 'onormal', dia: 'odiamond', diaF: 'diamond', circ: 'odot', dot: 'dot', one: 'teetee', zeroOne: 'teeodot', oneMany: 'crowtee', zeroMany: 'crowodot', none: 'none' })[k] || 'none';
  for (const e of pg.edges) { const [s, en] = endsOf(e); L.push(`  n_${e.s.n.replace(/\W/g, '')} -> n_${e.t.n.replace(/\W/g, '')} [dir=both, arrowtail=${ar(s)}, arrowhead=${ar(en)}${e.text ? ', label=' + q(e.text) : ''}${(KD.ET[e.type] || {}).dash ? ', style=dashed' : ''}];`); }
  L.push('}'); return L.join('\n') + '\n';
}
function parseDot(src) {
  const pg = KD.newPage('flow', 'Graphviz'); const map = Object.create(null);
  const s = String(src).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#[^\n]*/gm, '');
  const body = s.slice(s.indexOf('{') + 1, s.lastIndexOf('}'));
  const attrs = str => { const o = {}; if (!str) return o; const rx = /(\w+)\s*=\s*("((?:[^"\\]|\\.)*)"|[^,\];\s]+)/g; let m; while ((m = rx.exec(str))) o[m[1]] = m[3] !== undefined ? m[3].replace(/\\([^])/g, (_, c) => (/[nlr]/.test(c) ? '\n' : c)).trim() : m[2]; return o; };
  const id = x => x.trim().replace(/^"|"$/g, '');
  const node = (nid, a = {}) => { nid = id(nid); if (!map[nid]) { const ty = { diamond: 'g.diamond', ellipse: 'g.ellipse', oval: 'g.ellipse', circle: 'g.circle', parallelogram: 'g.para', hexagon: 'g.hex', cylinder: 'g.cyl', note: 'g.note', box3d: 'g.rect', doublecircle: 'g.circle' }[a.shape] || 'g.round'; map[nid] = KD.newNode(ty, 0, 0, { text: nid }); pg.nodes.push(map[nid]); } if (a.label) map[nid].text = a.label; if (a.fillcolor && /^#[0-9a-f]{6}$/i.test(a.fillcolor)) map[nid].st.fill = a.fillcolor; return map[nid]; };
  const stmts = body.split(/;|\n/).map(x => x.trim()).filter(Boolean);
  for (const st of stmts) {
    if (/^(graph|node|edge)\s*\[/.test(st) || /^(rankdir|splines|label|size|ratio)\s*=/.test(st) || /^subgraph|^\}|^\{/.test(st)) continue;
    const m = /^(.*?)(\[(.*)\])?$/.exec(st); const a = attrs(m[3]); const chain = m[1].split(/\s*-[->]\s*/);
    if (chain.length > 1) { for (let i = 0; i < chain.length - 1; i++) { const A = node(chain[i]), B = node(chain[i + 1]); pg.edges.push(KD.newEdge(/--/.test(m[1]) && !/->/.test(m[1]) ? 'g.line' : 'g.arrow', A.id, B.id, { text: a.label || '' })); } }
    else if (m[1].trim()) node(m[1], a);
  }
  if (!pg.nodes.length) throw new Error('DOT?');
  pg.nodes.forEach(n => { n.w = Math.max(n.w, Math.min(260, KD.measure(n.text, 13) + 36)); });
  KD.autoLayout(pg, { dir: /rankdir\s*=\s*"?LR/i.test(src) ? 'LR' : 'TB' });
  return pg;
}

/* ============ VSDX (Visio) ============ */
function toVsdx(pages) {
  const VNS = 'http://schemas.microsoft.com/office/visio/2012/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const files = [];
  const pageXml = pg => {
    const b = KD.pageBounds(pg); const pad = 40; const W = (b.w + pad * 2) / 96, H = (b.h + pad * 2) / 96;
    const X = x => (x - b.x + pad) / 96, Y = y => H - (y - b.y + pad) / 96; const f = v => (Math.round(v * 10000) / 10000).toString();
    const ids = {}; let k = 1; const shapes = [], connects = [];
    const color = c => (/^#[0-9a-f]{6}$/i.test(c) ? c.toUpperCase() : '#FFFFFF');
    for (const n of pg.nodes) {
      const id = k++; ids[n.id] = id; const c = colors(n); const w = n.w / 96, h = n.h / 96; const geo = geoOf(n);
      let g;
      if (geo === 'ellipse') g = `<Section N="Geometry" IX="0"><Row T="Ellipse" IX="1"><Cell N="X" V="${f(w / 2)}" F="Width*0.5"/><Cell N="Y" V="${f(h / 2)}" F="Height*0.5"/><Cell N="A" V="${f(w)}" F="Width*1"/><Cell N="B" V="${f(h / 2)}" F="Height*0.5"/><Cell N="C" V="${f(w / 2)}" F="Width*0.5"/><Cell N="D" V="${f(h)}" F="Height*1"/></Row></Section>`;
      else { const P = geo === 'diamond' ? [[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]] : geo === 'para' ? [[0.12, 0], [1, 0], [0.88, 1], [0, 1]] : geo === 'hex' ? [[0.15, 0], [0.85, 0], [1, 0.5], [0.85, 1], [0.15, 1], [0, 0.5]] : geo === 'tri' ? [[0.5, 1], [1, 0], [0, 0]] : [[0, 0], [1, 0], [1, 1], [0, 1]]; const pts = P.map(([a, bb]) => [a, geo === 'tri' ? bb : 1 - bb]); g = `<Section N="Geometry" IX="0"><Cell N="NoFill" V="${c.fill === 'none' ? 1 : 0}"/><Row T="MoveTo" IX="1"><Cell N="X" V="${f(pts[0][0] * w)}" F="Width*${pts[0][0]}"/><Cell N="Y" V="${f(pts[0][1] * h)}" F="Height*${pts[0][1]}"/></Row>${pts.slice(1).concat([pts[0]]).map((p, i) => `<Row T="LineTo" IX="${i + 2}"><Cell N="X" V="${f(p[0] * w)}" F="Width*${p[0]}"/><Cell N="Y" V="${f(p[1] * h)}" F="Height*${p[1]}"/></Row>`).join('')}</Section>`; }
      const rounding = geo === 'round' || geo === 'stadium' ? `<Cell N="Rounding" V="${f(geo === 'stadium' ? h / 2 : 0.08)}"/>` : '';
      shapes.push(`<Shape ID="${id}" NameU="${xesc(n.type)}.${id}" Name="${xesc(n.type)}.${id}" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0"><Cell N="PinX" V="${f(X(n.x + n.w / 2))}"/><Cell N="PinY" V="${f(Y(n.y + n.h / 2))}"/><Cell N="Width" V="${f(w)}"/><Cell N="Height" V="${f(h)}"/><Cell N="LocPinX" V="${f(w / 2)}" F="Width*0.5"/><Cell N="LocPinY" V="${f(h / 2)}" F="Height*0.5"/><Cell N="FillForegnd" V="${c.fill === 'none' ? '#FFFFFF' : color(c.fill)}"/><Cell N="FillPattern" V="${c.fill === 'none' ? 0 : 1}"/><Cell N="LineColor" V="${color(c.stroke)}"/><Cell N="LineWeight" V="0.01388888888888889"/>${c.dash ? '<Cell N="LinePattern" V="2"/>' : ''}${rounding}<Cell N="VerticalAlign" V="${n.type === 'er.entity' || /^uml\.(class|abstract|interface|enum|object)$/.test(n.type) ? 0 : 1}"/><Section N="Character"><Row IX="0"><Cell N="Color" V="${color(c.color)}"/><Cell N="Size" V="${f(c.fs / 72)}"/><Cell N="Style" V="${(c.bold ? 1 : 0) + (c.italic ? 2 : 0)}"/></Row></Section>${g}<Text>${xesc(plainLabel(n))}</Text></Shape>`);
    }
    const arrow = k2 => ({ arrow: 4, arrowS: 4, open: 1, tri: 9, dia: 22, diaF: 21, circ: 20, dot: 10, one: 0, zeroOne: 0, oneMany: 29, zeroMany: 29, many: 29 })[k2] || 0;
    const cache = KD.edgeCache(pg);
    for (const e of pg.edges) {
      const r = KD.route(e, pg, cache); if (!r || !ids[e.s.n] || !ids[e.t.n]) continue; const id = k++; const st = KD.estOf(e); const [s, en] = endsOf(e);
      const p0 = r.pts[0], p1 = r.pts[r.pts.length - 1]; const bx = X(p0.x), by = Y(p0.y), ex = X(p1.x), ey = Y(p1.y);
      const W1 = ex - bx, H1 = ey - by;
      const rows = r.pts.map((p, i) => `<Row T="${i ? 'LineTo' : 'MoveTo'}" IX="${i + 1}"><Cell N="X" V="${f(X(p.x) - bx)}"/><Cell N="Y" V="${f(Y(p.y) - by)}"/></Row>`).join('');
      shapes.push(`<Shape ID="${id}" NameU="Connector.${id}" Name="Connector.${id}" Type="Shape" LineStyle="0" FillStyle="0" TextStyle="0"><Cell N="PinX" V="${f(bx + W1 / 2)}"/><Cell N="PinY" V="${f(by + H1 / 2)}"/><Cell N="Width" V="${f(W1)}"/><Cell N="Height" V="${f(H1)}"/><Cell N="LocPinX" V="${f(W1 / 2)}" F="Width*0.5"/><Cell N="LocPinY" V="${f(H1 / 2)}" F="Height*0.5"/><Cell N="BeginX" V="${f(bx)}"/><Cell N="BeginY" V="${f(by)}"/><Cell N="EndX" V="${f(ex)}"/><Cell N="EndY" V="${f(ey)}"/><Cell N="ObjType" V="2"/><Cell N="LineColor" V="${st.stroke[0] === '#' ? st.stroke.toUpperCase() : '#475569'}"/><Cell N="LineWeight" V="0.01388888888888889"/>${st.dash || (KD.ET[e.type] || {}).dash ? '<Cell N="LinePattern" V="2"/>' : ''}<Cell N="TxtPinX" V="${f(W1 / 2)}" F="Width*0.5"/><Cell N="TxtPinY" V="${f(H1 / 2)}" F="Height*0.5"/><Cell N="TxtWidth" V="1.4"/><Cell N="TxtHeight" V="0.25"/><Cell N="TxtLocPinX" V="0.7" F="TxtWidth*0.5"/><Cell N="TxtLocPinY" V="0.125" F="TxtHeight*0.5"/><Cell N="TxtAngle" V="0" F="-Angle"/><Cell N="BeginArrow" V="${arrow(s)}"/><Cell N="EndArrow" V="${arrow(en)}"/><Cell N="EndArrowSize" V="2"/><Cell N="BeginArrowSize" V="2"/><Cell N="NoFill" V="1"/><Section N="Geometry" IX="0"><Cell N="NoFill" V="1"/>${rows}</Section>${e.text ? `<Text>${xesc(e.text)}</Text>` : ''}</Shape>`);
      connects.push(`<Connect FromSheet="${id}" FromCell="BeginX" FromPart="9" ToSheet="${ids[e.s.n]}" ToCell="PinX" ToPart="3"/><Connect FromSheet="${id}" FromCell="EndX" FromPart="12" ToSheet="${ids[e.t.n]}" ToCell="PinX" ToPart="3"/>`);
    }
    return { xml: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><PageContents xmlns="${VNS}" xmlns:r="${RNS}" xml:space="preserve"><Shapes>${shapes.join('')}</Shapes>${connects.length ? `<Connects>${connects.join('')}</Connects>` : ''}</PageContents>`, W, H };
  };
  const P = pages.map(pageXml);
  files.push({ name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/visio/document.xml" ContentType="application/vnd.ms-visio.drawing.main+xml"/><Override PartName="/visio/pages/pages.xml" ContentType="application/vnd.ms-visio.pages+xml"/>${P.map((_, i) => `<Override PartName="/visio/pages/page${i + 1}.xml" ContentType="application/vnd.ms-visio.page+xml"/>`).join('')}<Override PartName="/visio/windows.xml" ContentType="application/vnd.ms-visio.windows+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` });
  files.push({ name: '_rels/.rels', data: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/document" Target="visio/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` });
  files.push({ name: 'visio/document.xml', data: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><VisioDocument xmlns="${VNS}" xmlns:r="${RNS}" xml:space="preserve"><DocumentSettings TopPage="0" DefaultTextStyle="0" DefaultLineStyle="0" DefaultFillStyle="0" DefaultGuideStyle="0"><GlueSettings>9</GlueSettings><SnapSettings>65847</SnapSettings><SnapExtensions>34</SnapExtensions><DynamicGridEnabled>0</DynamicGridEnabled><ProtectStyles>0</ProtectStyles><ProtectShapes>0</ProtectShapes><ProtectMasters>0</ProtectMasters><ProtectBkgnds>0</ProtectBkgnds></DocumentSettings><Colors><ColorEntry IX="0" RGB="#000000"/><ColorEntry IX="1" RGB="#FFFFFF"/></Colors><FaceNames><FaceName NameU="Calibri" UnicodeRanges="-536859905 -1073732485 9 0" CharSets="536871423 0" Panose="2 15 5 2 2 2 4 3 2 4" Flags="325"/></FaceNames><StyleSheets><StyleSheet ID="0" NameU="No Style" Name="No Style"><Cell N="EnableLineProps" V="1"/><Cell N="EnableFillProps" V="1"/><Cell N="EnableTextProps" V="1"/><Cell N="HideForApply" V="0"/><Cell N="LineWeight" V="0.01041666666666667"/><Cell N="LineColor" V="0"/><Cell N="LinePattern" V="1"/><Cell N="Rounding" V="0"/><Cell N="EndArrowSize" V="2"/><Cell N="BeginArrow" V="0"/><Cell N="EndArrow" V="0"/><Cell N="LineCap" V="0"/><Cell N="BeginArrowSize" V="2"/><Cell N="LineColorTrans" V="0"/><Cell N="CompoundType" V="0"/><Cell N="FillForegnd" V="1"/><Cell N="FillBkgnd" V="0"/><Cell N="FillPattern" V="1"/><Cell N="ShdwForegnd" V="0"/><Cell N="ShdwPattern" V="0"/><Cell N="FillForegndTrans" V="0"/><Cell N="FillBkgndTrans" V="0"/><Cell N="ShdwForegndTrans" V="0"/><Cell N="ShapeShdwType" V="0"/><Cell N="ShapeShdwOffsetX" V="0"/><Cell N="ShapeShdwOffsetY" V="0"/><Cell N="ShapeShdwObliqueAngle" V="0"/><Cell N="ShapeShdwScaleFactor" V="1"/><Cell N="ShapeShdwBlur" V="0"/><Cell N="ShapeShdwShow" V="0"/><Cell N="LeftMargin" V="0.05555555555555555"/><Cell N="RightMargin" V="0.05555555555555555"/><Cell N="TopMargin" V="0.05555555555555555"/><Cell N="BottomMargin" V="0.05555555555555555"/><Cell N="VerticalAlign" V="1"/><Cell N="TextBkgnd" V="0"/><Cell N="DefaultTabStop" V="0.5"/><Cell N="TextDirection" V="0"/><Cell N="TextBkgndTrans" V="0"/><Section N="Character"><Row IX="0"><Cell N="Font" V="Calibri"/><Cell N="Color" V="0"/><Cell N="Style" V="0"/><Cell N="Case" V="0"/><Cell N="Pos" V="0"/><Cell N="FontScale" V="1"/><Cell N="Size" V="0.1666666666666667"/><Cell N="DblUnderline" V="0"/><Cell N="Overline" V="0"/><Cell N="Strikethru" V="0"/><Cell N="DoubleStrikethrough" V="0"/><Cell N="Letterspace" V="0"/><Cell N="ColorTrans" V="0"/><Cell N="AsianFont" V="0"/><Cell N="ComplexScriptFont" V="0"/><Cell N="ComplexScriptSize" V="-1"/><Cell N="LangID" V="${KD.lang === 'en' ? 'en-US' : 'pl-PL'}"/></Row></Section><Section N="Paragraph"><Row IX="0"><Cell N="IndFirst" V="0"/><Cell N="IndLeft" V="0"/><Cell N="IndRight" V="0"/><Cell N="SpLine" V="-1.2"/><Cell N="SpBefore" V="0"/><Cell N="SpAfter" V="0"/><Cell N="HorzAlign" V="1"/><Cell N="Bullet" V="0"/><Cell N="BulletStr" V=""/><Cell N="BulletFont" V="0"/><Cell N="BulletFontSize" V="-1"/><Cell N="TextPosAfterBullet" V="0"/><Cell N="Flags" V="0"/></Row></Section></StyleSheet></StyleSheets></VisioDocument>` });
  files.push({ name: 'visio/_rels/document.xml.rels', data: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.microsoft.com/visio/2010/relationships/pages" Target="pages/pages.xml"/><Relationship Id="rId2" Type="http://schemas.microsoft.com/visio/2010/relationships/windows" Target="windows.xml"/></Relationships>` });
  files.push({ name: 'visio/windows.xml', data: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><Windows ClientWidth="1280" ClientHeight="800" xmlns="${VNS}" xmlns:r="${RNS}" xml:space="preserve"><Window ID="0" WindowType="Drawing" WindowState="1073741824" ViewScale="-1" ViewCenterX="${(P[0] || { W: 8 }).W / 2}" ViewCenterY="${(P[0] || { H: 6 }).H / 2}" ContainerType="Page" Page="0"/></Windows>` });
  files.push({ name: 'visio/pages/pages.xml', data: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><Pages xmlns="${VNS}" xmlns:r="${RNS}" xml:space="preserve">${pages.map((pg, i) => `<Page ID="${i}" NameU="${xesc(pg.name)}" Name="${xesc(pg.name)}" ViewScale="-1" ViewCenterX="${P[i].W / 2}" ViewCenterY="${P[i].H / 2}"><PageSheet LineStyle="0" FillStyle="0" TextStyle="0"><Cell N="PageWidth" V="${P[i].W}"/><Cell N="PageHeight" V="${P[i].H}"/><Cell N="ShdwOffsetX" V="0.125"/><Cell N="ShdwOffsetY" V="-0.125"/><Cell N="PageScale" V="1" U="IN_F"/><Cell N="DrawingScale" V="1" U="IN_F"/><Cell N="DrawingSizeType" V="0"/><Cell N="DrawingScaleType" V="0"/><Cell N="InhibitSnap" V="0"/><Cell N="PageLockReplace" V="0" U="BOOL"/><Cell N="PageLockDuplicate" V="0" U="BOOL"/><Cell N="UIVisibility" V="0"/><Cell N="ShdwType" V="0"/><Cell N="ShdwObliqueAngle" V="0"/><Cell N="ShdwScaleFactor" V="1"/><Cell N="DrawingResizeType" V="1"/><Cell N="PageShapeSplit" V="1"/></PageSheet><Rel r:id="rId${i + 1}"/></Page>`).join('')}</Pages>` });
  files.push({ name: 'visio/pages/_rels/pages.xml.rels', data: `<?xml version="1.0" encoding="utf-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${P.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.microsoft.com/visio/2010/relationships/page" Target="page${i + 1}.xml"/>`).join('')}</Relationships>` });
  P.forEach((p, i) => files.push({ name: `visio/pages/page${i + 1}.xml`, data: p.xml }));
  files.push(...docProps());
  return makeZip(files, 'application/vnd.ms-visio.drawing');
}
async function parseVsdx(buf) {
  const z = await readZip(buf); const dec = u => new TextDecoder().decode(u); const pages = [];
  const names = Object.keys(z).filter(n => /^visio\/pages\/page\d+\.xml$/.test(n)).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  for (const nm of names) {
    const doc = new DOMParser().parseFromString(dec(z[nm]), 'application/xml'); const pg = KD.newPage('flow', 'Visio ' + (pages.length + 1)); const map = Object.create(null);
    const cell = (s, n) => { const c = [...s.children].find(x => x.localName === 'Cell' && x.getAttribute('N') === n); return c ? parseFloat(c.getAttribute('V')) : null; };
    const shapes = [...doc.getElementsByTagName('Shape')].filter(s => s.parentElement && s.parentElement.parentElement && s.parentElement.parentElement.localName === 'PageContents');
    let maxY = 0; shapes.forEach(s => { const y = cell(s, 'PinY'), h = cell(s, 'Height'); if (y != null) maxY = Math.max(maxY, y + (h || 0) / 2); });
    for (const s of shapes) {
      const txt = [...s.children].find(x => x.localName === 'Text'); const text = txt ? txt.textContent.trim() : '';
      if (cell(s, 'BeginX') != null) continue;
      const px = cell(s, 'PinX'), py = cell(s, 'PinY'), w = cell(s, 'Width') || 1, h = cell(s, 'Height') || 0.6; if (px == null) continue;
      const ell = !!s.getElementsByTagName('Row').length && [...s.getElementsByTagName('Row')].some(r => r.getAttribute('T') === 'Ellipse');
      const n = KD.newNode(ell ? 'g.ellipse' : 'g.rect', Math.round((px - w / 2) * 96), Math.round((maxY - py - h / 2) * 96), { w: Math.round(w * 96), h: Math.round(h * 96), text });
      map[s.getAttribute('ID')] = n; pg.nodes.push(n);
    }
    const conns = Object.create(null); for (const c of doc.getElementsByTagName('Connect')) { const f = c.getAttribute('FromSheet'); (conns[f] = conns[f] || {})[/Begin/.test(c.getAttribute('FromCell')) ? 'a' : 'b'] = c.getAttribute('ToSheet'); }
    for (const [f, ab] of Object.entries(conns)) { const A = map[ab.a], B = map[ab.b]; if (!A || !B) continue; const s = shapes.find(x => x.getAttribute('ID') === f); const tx = s && [...s.children].find(x => x.localName === 'Text'); pg.edges.push(KD.newEdge('g.arrow', A.id, B.id, { text: tx ? tx.textContent.trim() : '' })); }
    if (pg.nodes.length) pages.push(pg);
  }
  if (!pages.length) throw new Error(t('Nie znaleziono kształtów w pliku Visio.', 'No shapes found in the Visio file.'));
  return pages;
}

/* ============ Mermaid / PlantUML (wybór według modułu) ============ */
function mermaidOf(pg) { const m = KD.MOD[pg.module]; return (m.mermaid && m.mermaid(pg)) || KD.mermaidFlowchart(pg); }
function plantumlOf(pg) {
  const m = KD.MOD[pg.module]; if (m.plantuml) return m.plantuml(pg);
  if (pg.module === 'flow') return flowPlantUML(pg);
  const L = ['@startuml']; const id = n => 'n_' + n.id.replace(/\W/g, '');
  for (const n of pg.nodes) L.push(`rectangle "${plainLabel(n).replace(/"/g, "'").replace(/\n/g, '\\n')}" as ${id(n)}`);
  for (const e of pg.edges) { const A = KD.node(e.s.n, pg), B = KD.node(e.t.n, pg); if (A && B) L.push(`${id(A)} ${(KD.ET[e.type] || {}).dash ? '..>' : endsOf(e)[1] === 'none' ? '--' : '-->'} ${id(B)}${e.text ? ' : ' + one(e.text) : ''}`); }
  L.push('@enduml'); return L.join('\n') + '\n';
}
function flowPlantUML(pg) {
  let ir; try { ir = KD.flowStructure(pg).ir; } catch (e) { return `@startuml\nnote "${one(e.message).replace(/"/g, "'")}" as N\n@enduml\n`; }
  const L = ['@startuml', 'start']; const q = s => String(s).replace(/\n/g, '\\n').replace(/;/g, ',');
  const cond = c => (c.neg ? `nie (${c.n.text})` : c.n.text);
  const B = (list, d) => { const ind = '  '.repeat(d); for (const s of list) { if (s.k === 'blk') { if (s.n.type === 'flow.io') L.push(`${ind}:${q(s.n.text)}/`); else if (s.n.type === 'flow.sub') L.push(`${ind}:${q(s.n.text)}|`); else if (s.n.type !== 'flow.conn') L.push(`${ind}:${q(s.n.text)};`); } else if (s.k === 'if') { L.push(`${ind}if (${q(cond(s.c))}) then (${t('tak', 'yes')})`); B(s.then, d + 1); if (s.else.length) { L.push(`${ind}else (${t('nie', 'no')})`); B(s.else, d + 1); } L.push(`${ind}endif`); } else if (s.k === 'while') { L.push(`${ind}while (${q(cond(s.c))}) is (${t('tak', 'yes')})`); B(s.body, d + 1); L.push(`${ind}endwhile (${t('nie', 'no')})`); } else if (s.k === 'dowhile') { L.push(`${ind}repeat`); B(s.body, d + 1); L.push(`${ind}repeat while (${q(cond(s.c))})`); } else if (s.k === 'end') L.push(`${ind}stop`); } };
  B(ir, 0); if (L[L.length - 1].trim() !== 'stop') L.push('stop'); L.push('@enduml'); return L.join('\n') + '\n';
}
IO.mermaidOf = mermaidOf; IO.plantumlOf = plantumlOf;
function importMermaid(src) {
  const head = (/^\s*(\w+)/m.exec(String(src).replace(/^\s*%%.*$/gm, '').replace(/^---[\s\S]*?---/, '')) || [])[1] || '';
  if (/^erDiagram$/i.test(head)) return KD.MOD.er.parseMermaid(src);
  if (/^(classDiagram|sequenceDiagram)/i.test(head)) return KD.MOD.uml.parseMermaid(src);
  return KD.MOD.flow.parseMermaid(src);
}

/* ============ HTML i Markdown ============ */
function toHtml(pages) {
  const svgs = pages.map(pg => KD.pageSVG(pg, { bg: '#ffffff' }));
  return `<!DOCTYPE html>
<html lang="${esc(KD.lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(KD.P.title)}</title>
<style>body{margin:0;font-family:"Segoe UI",Arial,sans-serif;background:#eef2ff;color:#1e293b}header{display:flex;gap:10px;align-items:center;padding:10px 16px;background:linear-gradient(90deg,#312e81,#4f46e5);color:#fff}header h1{font-size:18px;margin:0 12px 0 0}header button{border:0;border-radius:8px;padding:6px 12px;background:rgba(255,255,255,.15);color:#fff;cursor:pointer;font:inherit}header button.on{background:#fff;color:#312e81}#view{position:absolute;top:52px;bottom:30px;left:0;right:0;overflow:hidden;cursor:grab}#view svg{position:absolute;transform-origin:0 0;box-shadow:0 6px 30px rgba(15,23,42,.15);border-radius:10px}footer{position:fixed;bottom:0;left:0;right:0;height:30px;display:flex;align-items:center;justify-content:center;font-size:12px;color:#64748b}</style></head>
<body><header><h1>${esc(KD.P.title)}</h1>${pages.length > 1 ? pages.map((p, i) => `<button data-i="${i}"${i ? '' : ' class="on"'}>${esc(p.name)}</button>`).join('') : ''}<span style="flex:1"></span><button id="fit">⤢</button></header><div id="view"></div><footer>${esc(t('Utworzono w KapiDiagram', 'Made with KapiDiagram'))} · © 2026 CappySoft.pl · ${esc(t('kółko myszy – powiększenie, przeciąganie – przesuwanie', 'wheel – zoom, drag – pan'))}</footer>
<script>const S=${JSON.stringify(svgs).replace(/</g, '\\u003c')};const v=document.getElementById('view');let z=1,x=0,y=0,cur=0,el;function show(i){cur=i;v.innerHTML=S[i];el=v.firstElementChild;fit();document.querySelectorAll('header button[data-i]').forEach(b=>b.classList.toggle('on',+b.dataset.i===i));}function ap(){el.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';}function fit(){const w=+el.getAttribute('width'),h=+el.getAttribute('height');z=Math.min((v.clientWidth-40)/w,(v.clientHeight-40)/h,1.5);x=(v.clientWidth-w*z)/2;y=(v.clientHeight-h*z)/2;ap();}v.addEventListener('wheel',e=>{e.preventDefault();const k=Math.exp(-e.deltaY*0.0015),r=v.getBoundingClientRect(),mx=e.clientX-r.left,my=e.clientY-r.top;x=mx-(mx-x)*k;y=my-(my-y)*k;z*=k;ap();},{passive:false});let d=null;v.addEventListener('pointerdown',e=>{d={sx:e.clientX,sy:e.clientY,x,y};v.setPointerCapture(e.pointerId);});v.addEventListener('pointermove',e=>{if(!d)return;x=d.x+e.clientX-d.sx;y=d.y+e.clientY-d.sy;ap();});v.addEventListener('pointerup',()=>{d=null;});document.querySelectorAll('header button[data-i]').forEach(b=>b.onclick=()=>show(+b.dataset.i));document.getElementById('fit').onclick=fit;addEventListener('resize',fit);show(0);</script></body></html>
`;
}
function toMarkdown(pages) {
  const L = [`# ${md(KD.P.title)}`, '', `> ${t('Wygenerowano w KapiDiagram', 'Generated by KapiDiagram')} · © 2026 CappySoft.pl`, ''];
  for (const pg of pages) {
    L.push(`## ${md(pg.name)}`, '', fence(mermaidOf(pg).trim(), 'mermaid'), '');
    if (pg.module === 'er') { for (const n of pg.nodes.filter(n => n.type === 'er.entity')) { L.push(`### ${md(n.text)}`, '', `| ${t('Kolumna', 'Column')} | ${t('Typ', 'Type')} | ${t('Klucz', 'Key')} | NULL |`, '|---|---|---|---|'); (n.d.attrs || []).forEach(a => L.push(`| ${md(a.n)} | ${md(a.t)} | ${[a.pk && 'PK', a.fk && 'FK', a.uq && 'UQ'].filter(Boolean).join(', ')} | ${a.nn || a.pk ? 'NOT NULL' : ''} |`)); L.push(''); } }
    if (pg.module === 'flow') L.push(`### ${t('Pseudokod', 'Pseudocode')}`, '', fence(KD.flowCode(pg, 'pseudo').trim()), '');
    if (pg.module === 'net') { const md = KD.MOD.net.exports.find(x => x.id === 'net-md').run(pg).split('\n').slice(2).join('\n'); L.push(md, ''); }
  }
  return L.join('\n');
}

/* ============ lista eksportów ============ */
IO.formats = () => {
  const P = KD.P, pg = KD.page(); const mod = KD.mod(pg); const nm = safeName(P.title);
  const scope = o => (o.all ? P.pages : [pg]);
  return [
    { id: 'kd', grp: 'proj', icon: '🦫', name: t('Projekt KapiDiagram', 'KapiDiagram project'), ext: KD.EXT, run: () => KD.app.save(true) },
    { id: 'png', grp: 'img', icon: '🖼️', name: 'PNG', ext: '.png', opts: ['scale', 'transparent', 'title'], run: async o => download(`${nm}.png`, await canvasBlob(await pageCanvas(pg, o), 'image/png')) },
    { id: 'jpg', grp: 'img', icon: '📷', name: 'JPG', ext: '.jpg', opts: ['scale', 'quality', 'title'], run: async o => download(`${nm}.jpg`, await canvasBlob(await pageCanvas(pg, { ...o, transparent: false }), 'image/jpeg', o.quality || 0.92)) },
    { id: 'webp', grp: 'img', icon: '🌐', name: 'WebP', ext: '.webp', opts: ['scale', 'transparent', 'title'], run: async o => download(`${nm}.webp`, await canvasBlob(await pageCanvas(pg, o), 'image/webp', 0.95)) },
    { id: 'bmp', grp: 'img', icon: '🎨', name: 'BMP', ext: '.bmp', opts: ['scale', 'title'], run: async o => download(`${nm}.bmp`, bmp(await pageCanvas(pg, { ...o, transparent: false }))) },
    { id: 'svg', grp: 'img', icon: '✒️', name: t('SVG (wektor)', 'SVG (vector)'), ext: '.svg', opts: ['transparent', 'title'], run: o => download(`${nm}.svg`, KD.pageSVG(pg, { bg: o.transparent ? '' : '#ffffff', title: o.title ? pg.name : '', flat: false }), 'image/svg+xml') },
    { id: 'pdf', grp: 'doc', icon: '📕', name: 'PDF', ext: '.pdf', opts: ['all', 'paper', 'orient', 'title', 'mono'], run: async o => download(`${nm}.pdf`, await makePdf(scope(o), o)) },
    { id: 'docx', grp: 'doc', icon: '📘', name: t('Word (DOCX)', 'Word (DOCX)'), ext: '.docx', opts: ['all'], run: async o => download(`${nm}.docx`, await makeDocx(scope(o))) },
    { id: 'pptx', grp: 'doc', icon: '📙', name: t('PowerPoint (PPTX)', 'PowerPoint (PPTX)'), ext: '.pptx', opts: ['all'], run: async o => download(`${nm}.pptx`, await makePptx(scope(o))) },
    { id: 'html', grp: 'doc', icon: '🌍', name: t('Strona HTML (interaktywna)', 'HTML page (interactive)'), ext: '.html', opts: ['all'], run: o => download(`${nm}.html`, toHtml(scope(o)), 'text/html') },
    { id: 'md', grp: 'doc', icon: '📝', name: 'Markdown', ext: '.md', opts: ['all'], run: o => download(`${nm}.md`, toMarkdown(scope(o)), 'text/markdown') },
    { id: 'drawio', grp: 'dia', icon: '🔷', name: 'draw.io / diagrams.net', ext: '.drawio', opts: ['all'], run: o => download(`${nm}.drawio`, toDrawio(scope(o)), 'application/xml') },
    { id: 'vsdx', grp: 'dia', icon: '🟦', name: t('Visio (VSDX, podstawowy)', 'Visio (VSDX, basic)'), ext: '.vsdx', opts: ['all'], run: o => download(`${nm}.vsdx`, toVsdx(scope(o))) },
    { id: 'graphml', grp: 'dia', icon: '🕸️', name: 'GraphML (yEd)', ext: '.graphml', run: () => download(`${nm}.graphml`, toGraphML(pg), 'application/xml') },
    { id: 'dot', grp: 'dia', icon: '🔘', name: 'DOT (Graphviz)', ext: '.dot', run: () => download(`${nm}.dot`, toDot(pg), 'text/vnd.graphviz') },
    { id: 'mmd', grp: 'dia', icon: '🧜', name: 'Mermaid', ext: '.mmd', run: () => download(`${nm}.mmd`, mermaidOf(pg), 'text/plain'), text: () => mermaidOf(pg) },
    { id: 'puml', grp: 'dia', icon: '🌱', name: 'PlantUML', ext: '.puml', run: () => download(`${nm}.puml`, plantumlOf(pg), 'text/plain'), text: () => plantumlOf(pg) },
    ...(mod.exports || []).map(x => ({ id: x.id, grp: 'mod', icon: mod.icon, name: typeof x.name === 'function' ? x.name() : x.name, ext: x.ext, run: () => download(`${nm}${x.ext}`, x.run(pg), x.mime), text: () => x.run(pg) })),
  ];
};
IO.groups = () => ({ proj: t('Projekt', 'Project'), img: t('Obrazy', 'Images'), doc: t('Dokumenty', 'Documents'), dia: t('Inne programy do diagramów', 'Other diagram tools'), mod: KD.mod().name() });

/* ============ import ============ */
IO.importFormats = () => [
  ['.KapiDiagram, .json', t('Projekt KapiDiagram', 'KapiDiagram project')], ['.drawio, .xml', 'draw.io / diagrams.net'], ['.vsdx', 'Visio'], ['.mmd, .mermaid, .md', 'Mermaid'], ['.puml, .plantuml', 'PlantUML'],
  ['.sql', t('SQL – CREATE TABLE (diagram E/R)', 'SQL – CREATE TABLE (E/R diagram)')], ['.dbml', 'DBML (dbdiagram.io)'], ['.xmi', 'XMI (UML)'], ['.graphml', 'GraphML (yEd)'], ['.dot, .gv', 'DOT (Graphviz)'], ['.png, .jpg, .svg, .webp, .gif', t('Obraz (wstawiany na stronę)', 'Image (inserted into page)')],
];
IO.accept = '.kapidiagram,.KapiDiagram,.json,.drawio,.xml,.vsdx,.mmd,.mermaid,.md,.puml,.plantuml,.pu,.iuml,.sql,.dbml,.xmi,.uml,.graphml,.dot,.gv,.txt,.png,.jpg,.jpeg,.gif,.webp,.svg';
IO.openFile = async (file, at) => {
  const name = file.name || ''; const ext = (/\.[^.]+$/.exec(name) || [''])[0].toLowerCase();
  try {
    if (/^\.(png|jpe?g|gif|webp|svg|bmp)$/.test(ext)) { const mime = { '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.bmp': 'image/bmp' }[ext]; const f2 = file.type ? file : new File([file], name, { type: mime }); IO.insertImage(await KD.readFileAs(f2, 'url'), at); return; }
    if (ext === '.vsdx') { IO.addPages(await parseVsdx(await KD.readFileAs(file, 'buf')), name); return; }
    const text = await KD.readFileAs(file, 'text');
    if (ext === '.kapidiagram' || (ext === '.json' && /"format"\s*:\s*"KapiDiagram"/.test(text))) { KD.app.loadProject(JSON.parse(text), name); return; }
    if (ext === '.drawio' || (ext === '.xml' && /<mxfile|<mxGraphModel/.test(text))) { IO.addPages(await parseDrawio(text), name); return; }
    if (ext === '.graphml') { IO.addPages([parseGraphML(text)], name); return; }
    if (ext === '.dot' || ext === '.gv') { IO.addPages([parseDot(text)], name); return; }
    if (ext === '.sql') { IO.addPages([KD.erParseSql(text)], name); return; }
    if (ext === '.dbml') { IO.addPages([KD.erParseDbml(text)], name); return; }
    if (ext === '.xmi' || ext === '.uml') { IO.addPages([KD.MOD.uml.imports.find(i => i.id === 'xmi').run(text)], name); return; }
    if (/^\.(puml|plantuml|pu|iuml)$/.test(ext)) { IO.addPages([KD.MOD.uml.imports.find(i => i.id === 'puml').run(text)], name); return; }
    if (ext === '.md') { const blocks = [...text.matchAll(/```mermaid\s*\n([\s\S]*?)```/g)].map(m => m[1]); if (!blocks.length) throw new Error(t('Brak bloków ```mermaid w pliku.', 'No ```mermaid blocks in the file.')); IO.addPages(blocks.map(importMermaid), name); return; }
    if (ext === '.mmd' || ext === '.mermaid') { IO.addPages([importMermaid(text)], name); return; }
    if (!IO.pasteText(text, name)) throw new Error(t('Nie rozpoznano formatu pliku.', 'Unrecognised file format.'));
  } catch (e) { console.error(e); KD.ui.toast('⛔ ' + (e.message || e), 'err'); }
};
/** rozpoznawanie wklejonego tekstu */
IO.pasteText = (txt, name) => {
  const s = String(txt).trim();
  try {
    if (/^\{[\s\S]*"format"\s*:\s*"KapiDiagram"/.test(s)) { KD.app.loadProject(JSON.parse(s), name); return true; }
    if (/^(flowchart|graph)\s+(TD|TB|LR|RL|BT)|^(erDiagram|classDiagram|sequenceDiagram)\b/m.test(s.replace(/^\s*%%.*$/gm, '').trim())) { IO.addPages([importMermaid(s)], name || 'Mermaid'); return true; }
    if (/^@startuml/m.test(s)) { IO.addPages([KD.MOD.uml.imports.find(i => i.id === 'puml').run(s)], name || 'PlantUML'); return true; }
    if (/CREATE\s+TABLE/i.test(s)) { IO.addPages([KD.erParseSql(s)], name || 'SQL'); return true; }
    if (/^\s*Table\s+\w+\s*\{/m.test(s)) { IO.addPages([KD.erParseDbml(s)], name || 'DBML'); return true; }
    if (/^(strict\s+)?(di)?graph\b[^{]*\{/i.test(s)) { IO.addPages([parseDot(s)], name || 'DOT'); return true; }
    if (/<mxfile|<mxGraphModel/.test(s)) { parseDrawio(s).then(p => IO.addPages(p, name)).catch(e => KD.ui.toast('⛔ ' + e.message, 'err')); return true; }
  } catch (e) { KD.ui.toast('⛔ ' + e.message, 'err'); return true; }
  return false;
};
/** dodanie stron z importu (pusta bieżąca strona zostaje zastąpiona) */
IO.addPages = (pages, src) => {
  pages = pages.map(KD.cleanPage).filter(Boolean); if (!pages.length) return;
  KD.pushHist();
  const cur = KD.page(); let idx = KD.P.cur;
  pages.forEach((pg, i) => {
    if (i === 0 && !cur.nodes.length) { pg.view = cur.view; KD.P.pages[idx] = pg; }
    else { KD.P.pages.splice(++idx, 0, pg); }
  });
  KD.P.cur = KD.P.pages.indexOf(pages[0]);
  KD.autosize(); KD.dirty(); KD.ui.renderAll(); setTimeout(() => KD.ed.fit(), 30);
  KD.ui.toast(`✅ ${t('Zaimportowano', 'Imported')}${src ? ': ' + src : ''} (${pages.reduce((s, p) => s + p.nodes.length, 0)} ${t('elementów', 'elements')})`);
};
IO.replacePage = pg => IO.addPages([pg]);
IO.insertImage = (url, at) => {
  const img = new Image(); img.onload = () => {
    let w = img.naturalWidth || 200, h = img.naturalHeight || 150; const k = Math.min(1, 360 / w, 300 / h); w = Math.round(w * k); h = Math.round(h * k);
    const sel = KD.ed.selNodes()[0];
    if (sel && sel.type === 'g.image') { KD.change(() => { sel.d.src = url; sel.h = Math.round(sel.w * h / w); }); return; }
    const n = KD.ed.addNode('g.image', at, { noEdit: true, noPick: true });
    if (n) { n.d.src = url; n.w = w; n.h = h; KD.autosize(); KD.render(); KD.dirty(); }
  };
  img.src = url;
};

/* ============ druk i schowek ============ */
IO.print = (o = {}) => {
  if (typeof o === 'boolean') o = { all: o };
  const pages = o.all ? KD.P.pages : [KD.page()];
  const paper = { a4: [210, 297], a3: [297, 420], letter: [216, 279] }[o.paper || 'a4'] || [210, 297];
  const items = pages.map(pg => { const svg = KD.pageSVG(pg, { bg: '#ffffff', mono: !!o.mono, flat: !!o.mono }); const m = /width="([\d.]+)" height="([\d.]+)"/.exec(svg); return { pg, svg, w: +m[1], h: +m[2] }; });
  const land = o.orient === 'landscape' || (o.orient !== 'portrait' && items.some(i => i.w > i.h * 1.1));
  const [PW, PH] = land ? [paper[1], paper[0]] : paper; const head = o.title === false ? 0 : 12;
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
  const d = f.contentDocument; d.open();
  d.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(KD.P.title)}</title><style>@page{size:${PW}mm ${PH}mm;margin:10mm}html,body{margin:0}body{font-family:"Segoe UI",Arial,sans-serif}section{width:${PW - 20}mm;height:${PH - 20}mm;display:flex;flex-direction:column;page-break-after:always;break-after:page;overflow:hidden}section:last-child{page-break-after:auto;break-after:auto}h2{font-size:13pt;margin:0 0 3mm;color:${o.mono ? '#000' : '#312e81'};height:${head ? 9 : 0}mm;overflow:hidden}.d{flex:1;display:flex;align-items:${o.fit === false ? 'flex-start' : 'center'};justify-content:center;min-height:0}.d svg{${o.fit === false ? '' : 'max-width:100%;max-height:100%;width:auto;height:auto'}}footer{font-size:7.5pt;color:#94a3b8;text-align:right;height:4mm}</style></head><body>${items.map(i => `<section>${head ? `<h2>${esc(KD.P.title)}${pages.length > 1 ? ' – ' + esc(i.pg.name) : ''}</h2>` : ''}<div class="d">${i.svg}</div><footer>KapiDiagram · © 2026 CappySoft.pl</footer></section>`).join('')}</body></html>`);
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 3000); }, 350);
};
IO.copyImage = async () => {
  try { const c = await pageCanvas(KD.page(), { scale: 2 }); const blob = await canvasBlob(c, 'image/png'); await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); KD.ui.toast('📋 ' + t('Obraz skopiowany do schowka', 'Image copied to clipboard')); }
  catch (e) { KD.ui.toast('⛔ ' + t('Przeglądarka nie pozwoliła skopiować obrazu.', 'The browser did not allow copying the image.'), 'err'); }
};
Object.assign(IO, { toDrawio, parseDrawio, toGraphML, parseGraphML, toDot, parseDot, toVsdx, parseVsdx, makeDocx, makePptx, toHtml, toMarkdown, importMermaid, bmp });
})();
