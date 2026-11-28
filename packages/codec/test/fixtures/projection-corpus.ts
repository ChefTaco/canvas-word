// Synthetic, seeded fixtures for the root-projection golden test: documents for the root and
// ./exchange models and DOCX packages that exercise the features the two models treat
// differently. Everything is built in code; nothing here comes from a real document.
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';

export type Call = { fn: 'validateDocument' | 'exportDocx' | 'exportDocxSections' | 'importDocx'; args: unknown[] };
export type Case = { id: string; call: Call };

/** Minimal valid 2x2 RGBA PNG. */
export function png(): Buffer {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (bytes: Buffer) => { let c = 0xffffffff; for (const byte of bytes) c = table[(c ^ byte) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const length = Buffer.alloc(4); length.writeUInt32BE(data.length);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(2, 0); header.writeUInt32BE(2, 4); header.set([8, 6, 0, 0, 0], 8);
  const pixels = Buffer.from([0, 255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 255]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}
const image = png();
const imageSha = createHash('sha256').update(image).digest('hex');
export const assets = new Map([[1, { bytes: image, mediaType: 'image/png' as const }]]);

/**
 * Seeded documents. `exchange` adds the features only the ./exchange model has. Paragraphs never
 * combine a heading with a named style (that combination changed on purpose; see the
 * dedicated test), so every case must match 1.2.0 exactly.
 */
export function generatedCases(count: number, exchange: boolean): Case[] {
  let seed = exchange ? 424242 : 12345;
  const rnd = () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rnd() * items.length)]!;
  const chance = (p: number) => rnd() < p;
  const words = ['Alpha', 'beta', 'gamma ', ' delta', 'tab\there', 'line\nbreak', 'Ünïcödé', '文字', '😀', '', 'x & <y>', "quote's"];
  const date = '2026-01-02T03:04:05.000Z';
  const build = (n: number) => {
    let next = 0; const id = (prefix: string) => `${prefix}${n}-${++next}`;
    const defs: Record<string, any> = {};
    if (chance(0.4)) {
      defs.CharA = { kind: 'character', paragraph: {}, run: { bold: chance(0.5), color: '#112233' }, label: 'Char A' };
      if (chance(0.5)) defs.CharB = { kind: 'character', paragraph: {}, run: { italic: true, characterStyleId: 'CharA' } };
      defs.ParaA = { paragraph: { alignment: pick(['left', 'center', 'justify']), after: 4, ...(chance(0.3) ? { heading: 2 } : {}), ...(chance(0.3) ? { list: 'bullet' } : {}) }, run: { font: 'Liberation Sans', ...(chance(0.5) ? { size: 13 } : {}), ...(chance(0.3) ? { characterStyleId: 'CharA' } : {}) }, label: pick(['Para A', 'Überschrift']) };
      if (exchange && chance(0.5)) defs.ParaB = { paragraph: { after: 2 }, run: { italic: true }, basedOn: 'ParaA', label: 'Para B' };
    }
    const characterStyles = Object.keys(defs).filter((key) => defs[key].kind === 'character');
    const style = () => {
      const s: any = {};
      if (chance(0.2)) s.bold = chance(0.7); if (chance(0.2)) s.italic = chance(0.7); if (chance(0.1)) s.underline = chance(0.7); if (chance(0.1)) s.strikeout = chance(0.5);
      if (chance(0.1)) s.color = '#AA2244'; if (chance(0.1)) s.highlight = '#FFFF00'; if (chance(0.1)) s.font = pick(['Arial', 'Georgia']); if (chance(0.1)) s.size = pick([8, 11, 12.5, 20]);
      if (chance(0.08)) s.hyperlink = 'https://example.com/p?a=1&b=2';
      if (exchange && chance(0.1)) s.characterSpacing = pick([0.5, -1, 2]); if (exchange && chance(0.1)) s.smallCaps = chance(0.5); if (exchange && chance(0.1)) s.allCaps = chance(0.5);
      if (exchange && chance(0.1)) s.verticalAlignment = pick(['baseline', 'superscript', 'subscript']);
      if (characterStyles.length && chance(0.15)) s.characterStyleId = pick(characterStyles);
      return s;
    };
    const paragraphStyle = () => {
      const s: any = {};
      if (chance(0.15)) s.heading = pick([1, 2, 3, 6]); if (chance(0.15)) s.alignment = pick(['left', 'center', 'right', 'justify']); if (chance(0.1)) s.lineSpacing = pick([1, 1.15, 2]);
      if (chance(0.1)) s.before = 6; if (chance(0.1)) s.after = 12; if (chance(0.1)) s.indent = 24; if (chance(0.1)) s.firstLineIndent = pick([-12, 18]);
      if (chance(0.1)) s.keepWithNext = chance(0.5); if (chance(0.05)) s.pageBreakBefore = true; if (chance(0.15)) s.list = pick(['bullet', 'number']);
      if (exchange && chance(0.1)) { s.lineRule = pick(['exact', 'atLeast']); s.lineSpacing = 18; }
      if (exchange && chance(0.1)) s.rightIndent = 12; if (exchange && chance(0.1)) s.keepTogether = true; if (exchange && chance(0.1)) s.widowControl = chance(0.5);
      if (exchange && chance(0.08)) s.shading = '#EEEEEE'; if (exchange && chance(0.08)) s.borders = { top: { style: 'single', color: 'auto', width: 0.5, space: 1 } };
      if (exchange && chance(0.08)) s.tabs = [{ alignment: 'left', position: 48 }, { alignment: 'right', position: 96, leader: 'dot' }];
      if (!s.heading && defs.ParaA && chance(0.3)) s.name = defs.ParaB && chance(0.5) ? 'ParaB' : 'ParaA';
      return s;
    };
    const changes: any[] = []; const comments: any[] = [];
    const runs = () => Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => {
      const run: any = { id: id('r'), text: pick(words), style: style() };
      if (exchange && chance(0.04)) { run.text = ''; run.field = 'pageNumber'; }
      else if (exchange && chance(0.05)) { run.text = ''; run.style = {}; run.note = { kind: pick(['footnote', 'endnote']), paragraphs: [{ type: 'paragraph', id: id('np'), style: {}, runs: [{ id: id('nr'), text: `Note text ${n}`, style: chance(0.5) ? { italic: true } : {} }] }] }; }
      else if (chance(0.06)) { run.text = ''; run.style = {}; run.inlineImage = { assetId: 1, sha256: imageSha, alt: 'img', width: 30, height: 20 }; }
      return run;
    });
    const paragraph = (): any => ({ type: 'paragraph', id: id('p'), style: paragraphStyle(), runs: runs() });
    const cell = () => exchange && chance(0.2)
      ? { id: id('cell'), paragraphs: [], blocks: [paragraph(), { type: 'table', id: id('t'), widths: [60], rows: [{ id: id('row'), cells: [{ id: id('cell'), paragraphs: [paragraph()] }] }] }, paragraph()], ...(chance(0.5) ? { presentation: { shading: '#DDEEFF', verticalAlignment: 'center', width: { type: 'absolute', value: 100 } } } : {}) }
      : { id: id('cell'), paragraphs: Array.from({ length: 1 + Math.floor(rnd() * 2) }, paragraph) };
    const blocks: any[] = [];
    for (let index = 0; index < 1 + Math.floor(rnd() * 6); index++) {
      const kind = rnd();
      if (kind < 0.75) blocks.push(paragraph());
      else if (kind < 0.85) blocks.push({ type: 'table', id: id('t'), widths: [100, 140], rows: [0, 1].map(() => ({ id: id('row'), ...(exchange && chance(0.3) ? { repeatHeader: true, keepTogether: chance(0.5) } : {}), cells: [0, 1].map(cell) })), ...(exchange && chance(0.3) ? { presentation: { alignment: 'center', layout: 'fixed', borders: { insideHorizontal: { style: 'single', color: '000000', width: 0.5, space: 0 } } } } : {}) });
      else if (kind < 0.93) blocks.push({ type: 'pageBreak', id: id('b') });
      else blocks.push({ type: 'image', id: id('img'), assetId: 1, sha256: imageSha, alt: 'block image', width: 50, height: 50 });
    }
    const layout: any = {
      preset: 'manuscript', width: pick([794, 1123]), height: pick([1123, 794]), margins: [76, 76, 76, 76], font: pick(['Georgia', 'Liberation Serif']), fontSize: pick([16, 14]),
      pageNumbers: chance(0.5), header: chance(0.3) ? [paragraph()] : [], footer: chance(0.3) ? [paragraph()] : [],
      ...(exchange && chance(0.2) ? { columns: { count: 2, gap: 24 } } : {}), ...(exchange && chance(0.2) ? { headerDistance: 30, footerDistance: 20, gutter: 6 } : {}),
    };
    for (const story of [...layout.header, ...layout.footer]) for (const run of story.runs) delete run.note;
    const paragraphs = blocks.flatMap((block) => block.type === 'paragraph' ? [block] : block.type === 'table' ? block.rows.flatMap((row: any) => row.cells.flatMap((item: any) => item.paragraphs)) : []);
    for (const block of paragraphs) {
      if (chance(0.12)) { const run = pick(block.runs) as any; if (!run.inlineImage && !run.changeId) { const change = id('c'); run.changeId = change; changes.push({ id: change, kind: pick(['insertion', 'deletion']), authorName: 'Reviewer', createdAt: date, status: pick(['pending', 'pending', 'accepted', 'rejected']), targetRunIds: [run.id] }); } }
      if (chance(0.08)) { const run = pick(block.runs) as any; if (!run.inlineImage && !changes.some((change) => change.kind === 'format' && change.targetRunIds.includes(run.id))) changes.push({ id: id('c'), kind: 'format', authorName: 'Fmt', createdAt: date, status: 'pending', targetRunIds: [run.id], beforeStyle: { bold: false }, afterStyle: run.style }); }
      if (chance(0.06)) changes.push({ id: id('c'), kind: 'paragraphFormat', authorName: 'PF', createdAt: date, status: 'pending', targetRunIds: [], targetBlockIds: [block.id], beforeParagraphStyle: { alignment: 'right' }, afterParagraphStyle: block.style });
      if (chance(0.06) && !block.changeId) { const change = id('c'); block.changeId = change; changes.push({ id: change, kind: pick(['paragraphInsertion', 'paragraphDeletion']), authorName: 'PI', createdAt: date, status: 'pending', targetRunIds: [], targetBlockIds: [block.id] }); }
      if (chance(0.1)) { const run = pick(block.runs) as any; if (!run.inlineImage && run.text.length) comments.push({ id: id('m'), authorName: 'Commenter', createdAt: date, text: `Note ${n}`, anchors: [{ blockId: block.id, runId: run.id, start: 0, end: run.text.length, sourceText: run.text }], resolved: false }); }
    }
    for (let index = 1; index < blocks.length; index++) if (blocks[index - 1].type === 'paragraph' && blocks[index].type === 'paragraph' && chance(0.08) && !blocks[index - 1].boundaryChangeId) { const change = id('c'); blocks[index - 1].boundaryChangeId = change; changes.push({ id: change, kind: pick(['paragraphSplit', 'paragraphJoin']), authorName: 'B', createdAt: date, status: pick(['pending', 'accepted']), targetRunIds: [], targetBlockIds: [blocks[index - 1].id, blocks[index].id] }); }
    const extra = exchange ? { ...(chance(0.3) ? { defaults: { paragraph: { after: 8 }, run: { font: 'Arial', size: 11 } } } : {}), ...(chance(0.2) ? { compatibilityMode: pick([12, 15]) } : {}) } : {};
    return { doc: { schemaVersion: 1, ...extra, blocks, changes, comments, layout } as any, defs };
  };
  const cases: Case[] = [];
  const add = (fn: Call['fn'], args: unknown[]) => cases.push({ id: `${exchange ? 'exchange' : 'root'}-${cases.length}-${fn}`, call: { fn, args } });
  for (let n = 0; n < count; n++) {
    const { doc, defs } = build(n);
    const mode = pick(['final', 'original', 'retain-review']);
    const stories = chance(0.15) ? { header: build(n + 10000).doc, ...(chance(0.5) ? { footer: build(n + 20000).doc } : {}) } : undefined;
    add('validateDocument', [doc]);
    add('exportDocx', [doc, mode, assets, stories, defs]);
    if (chance(0.15)) {
      const second = build(n + 30000).doc;
      add('exportDocxSections', [{ sections: [{ title: 'One', startsSection: true, document: doc }, { title: 'Two', startsSection: chance(0.5), suppressTitle: chance(0.3), ...(exchange && chance(0.4) ? { breakAfter: pick(['continuous', 'nextPage']) } : {}), document: { ...second, ...(doc.compatibilityMode ? { compatibilityMode: doc.compatibilityMode } : {}), ...(doc.defaults ? { defaults: doc.defaults } : {}) }, stories }], assets, styleDefinitions: defs }, mode]);
    }
    // Invalid or borderline variants, so both models' rejections are compared too.
    const variant = structuredClone(doc); const first = variant.blocks[0]?.type === 'paragraph' ? variant.blocks[0] : undefined;
    switch (n % 8) {
      case 0: if (first) first.runs[0].style.size = 4; break;
      case 1: if (first) first.style.indent = -10; break;
      case 2: variant.changes.push({ id: 'fx', kind: 'format', authorName: 'a', createdAt: date, status: 'pending', targetRunIds: first ? [first.runs[0].id] : [] }); break;
      case 3: if (first) first.runs[0].style.characterSpacing = 1; break;
      case 4: if (first) { first.runs[0].changeId = 'cx'; variant.changes.push({ id: 'cx', kind: 'format', authorName: 'a', createdAt: date, status: 'pending', targetRunIds: [first.runs[0].id], beforeStyle: {}, afterStyle: first.runs[0].style }); } break;
      case 5: if (first) first.style.lineSpacing = 7; break;
      case 6: variant.changes.push({ id: 'ins-empty', kind: 'insertion', authorName: 'a', createdAt: date, status: 'pending', targetRunIds: [] }); break;
      case 7: if (first) first.runs[0].text = 'bad\u0000'; break;
    }
    add('validateDocument', [variant]);
    add('exportDocx', [variant, mode, assets, undefined, defs]);
  }
  return cases;
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing';
const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture';
type Parts = { styles?: string; numbering?: string; settings?: string; header?: string; footer?: string; footnotes?: string; endnotes?: string; comments?: string; media?: boolean };
/** A minimal DOCX package from body XML and optional part contents (inner XML of each part's root). */
export function packageEntries(body: string, parts: Parts = {}): Array<{ name: string; content: string | Buffer }> {
  const rels: string[] = []; const overrides: string[] = []; const entries: Array<{ name: string; content: string | Buffer }> = [];
  const part = (name: string, type: string, contentType: string, root: string, inner: string, extraNs = '') => {
    rels.push(`<Relationship Id="rId${rels.length + 1}" Type="${R}/${type}" Target="${name}.xml"/>`);
    overrides.push(`<Override PartName="/word/${name}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${contentType}+xml"/>`);
    entries.push({ name: `word/${name}.xml`, content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:${root} xmlns:w="${W}" xmlns:r="${R}"${extraNs}>${inner}</w:${root}>` });
    return `rId${rels.length}`;
  };
  if (parts.styles !== undefined) part('styles', 'styles', 'styles', 'styles', parts.styles);
  if (parts.numbering !== undefined) part('numbering', 'numbering', 'numbering', 'numbering', parts.numbering);
  if (parts.settings !== undefined) part('settings', 'settings', 'settings', 'settings', parts.settings);
  if (parts.footnotes !== undefined) part('footnotes', 'footnotes', 'footnotes', 'footnotes', parts.footnotes);
  if (parts.endnotes !== undefined) part('endnotes', 'endnotes', 'endnotes', 'endnotes', parts.endnotes);
  if (parts.comments !== undefined) part('comments', 'comments', 'comments', 'comments', parts.comments);
  const header = parts.header !== undefined ? part('header1', 'header', 'header', 'hdr', parts.header) : undefined;
  const footer = parts.footer !== undefined ? part('footer1', 'footer', 'footer', 'ftr', parts.footer) : undefined;
  if (parts.media) { rels.push(`<Relationship Id="rIdImage" Type="${R}/image" Target="media/image1.png"/>`); entries.push({ name: 'word/media/image1.png', content: image }); }
  const section = `<w:sectPr>${header ? `<w:headerReference w:type="default" r:id="${header}"/>` : ''}${footer ? `<w:footerReference w:type="default" r:id="${footer}"/>` : ''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>`;
  entries.push(
    { name: '[Content_Types].xml', content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${overrides.join('')}</Types>` },
    { name: '_rels/.rels', content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>` },
    { name: 'word/_rels/document.xml.rels', content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>` },
    { name: 'word/document.xml', content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:wp="${WP}" xmlns:a="${A}" xmlns:pic="${PIC}"><w:body>${body}${body.includes('<w:sectPr') ? '' : section}</w:body></w:document>` },
  );
  return entries;
}

const p = (inner: string, properties = '') => `<w:p>${properties ? `<w:pPr>${properties}</w:pPr>` : ''}${inner}</w:p>`;
const t = (text: string, properties = '') => `<w:r>${properties ? `<w:rPr>${properties}</w:rPr>` : ''}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const page = (cached: string) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${t(cached)}<w:r><w:fldChar w:fldCharType="end"/></w:r>`;
const drawing = (inlineAttributes: string, extra = '') => `<w:r><w:drawing><wp:inline${inlineAttributes}><wp:extent cx="190500" cy="190500"/>${extra}<wp:docPr id="1" name="Picture" descr="Pixel"/><a:graphic><a:graphicData uri="${PIC}"><pic:pic><pic:nvPicPr><pic:cNvPr id="1" name="image1.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImage"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="190500" cy="190500"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
const tc = (inner: string, properties = '') => `<w:tc>${properties ? `<w:tcPr>${properties}</w:tcPr>` : ''}${inner}</w:tc>`;
const table = (rows: string, properties = '<w:tblW w:w="0" w:type="auto"/>', columns = 1) => `<w:tbl><w:tblPr>${properties}</w:tblPr><w:tblGrid>${'<w:gridCol w:w="2000"/>'.repeat(columns)}</w:tblGrid>${rows}</w:tbl>`;
const review = 'w:author="Reviewer" w:date="2026-01-02T03:04:05Z"';

/** DOCX packages (as ZIP entries) for features the root and ./exchange models convert differently. */
export const packageCases: Array<[string, Array<{ name: string; content: string | Buffer }>]> = [
  ['page field in body text', packageEntries(p(t('Page ') + page('7')))],
  ['page field in header and footer', packageEntries(p(t('Body')), { header: p(t('Header ') + page('3')), footer: p(page('3'), '<w:jc w:val="center"/>') })],
  ['footer page field beside text', packageEntries(p(t('Body')), { footer: p(t('Page ') + page('2'), '<w:jc w:val="right"/>') + p(t('Footer text')) })],
  ['other field instructions', packageEntries(p(`<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>DATE</w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${t('1 Jan')}<w:r><w:fldChar w:fldCharType="end"/></w:r>`) + p('<w:fldSimple w:instr="AUTHOR"><w:r><w:t>Someone</w:t></w:r></w:fldSimple>'))],
  ['line height rules', packageEntries(p(t('Exact'), '<w:spacing w:line="360" w:lineRule="exact"/>') + p(t('At least'), '<w:spacing w:line="300" w:lineRule="atLeast"/>') + p(t('Odd'), '<w:spacing w:line="300" w:lineRule="other"/>') + p(t('Auto'), '<w:spacing w:line="360" w:lineRule="auto"/>'))],
  ['print columns', packageEntries(p(t('Two columns')) + `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/><w:cols w:num="2" w:space="720"/></w:sectPr>`)],
  ['unequal print columns', packageEntries(p(t('Unequal')) + `<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/><w:cols w:num="2" w:equalWidth="0"><w:col w:w="3000" w:space="500"/><w:col w:w="5000"/></w:cols></w:sectPr>`)],
  ['section break types', packageEntries(p(t('First'), `<w:sectPr><w:type w:val="oddPage"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>`) + p(t('Second'), `<w:sectPr><w:type w:val="continuous"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="400" w:gutter="100"/></w:sectPr>`) + p(t('Third')))],
  ['nested cell content', packageEntries(table(`<w:tr>${tc(p(t('Outer')) + table(`<w:tr>${tc(p(t('Inner')))}</w:tr>`) + p(t('After')))}</w:tr><w:tr>${tc('<w:sdt><w:sdtContent>' + p(t('Control')) + '</w:sdtContent></w:sdt>' + p('<w:r><w:br w:type="page"/></w:r>'))}</w:tr>`))],
  ['table presentation', packageEntries(table(`<w:tr><w:trPr><w:trHeight w:val="400"/><w:cantSplit/><w:tblHeader/></w:trPr>${tc(p(t('A')), '<w:tcW w:w="2000" w:type="dxa"/><w:shd w:val="clear" w:fill="DDEEFF"/><w:vAlign w:val="center"/>')}${tc(p(t('B')))}</w:tr>`, '<w:tblW w:w="5000" w:type="pct"/><w:jc w:val="center"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tblBorders><w:tblLayout w:type="fixed"/>', 2))],
  ['footnotes and endnotes', packageEntries(p(t('Noted') + '<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="1"/></w:r>' + t(' and ') + '<w:r><w:endnoteReference w:id="1"/></w:r>'), {
    footnotes: '<w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:id="1">' + p('<w:r><w:footnoteRef/></w:r>' + t(' A footnote.')) + '</w:footnote>',
    endnotes: '<w:endnote w:id="1">' + p(t('An endnote.', '<w:i/>')) + '</w:endnote>',
  })],
  ['style graph and defaults', packageEntries(p(t('Body text')) + p(t('Quoted', '<w:rStyle w:val="Emphasis"/>'), '<w:pStyle w:val="Quote"/>') + p(t('Heading text'), '<w:pStyle w:val="Heading2"/>'), {
    styles: '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160"/></w:pPr></w:pPrDefault></w:docDefaults>'
      + '<w:style w:type="paragraph" w:default="1" w:styleId="BodyText"><w:name w:val="Body Text"/><w:pPr><w:jc w:val="both"/></w:pPr><w:rPr><w:sz w:val="24"/></w:rPr></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="BodyText"/><w:pPr><w:ind w:left="720"/></w:pPr><w:rPr><w:i/></w:rPr></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/></w:rPr></w:style>'
      + '<w:style w:type="character" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/></w:style>'
      + '<w:style w:type="character" w:styleId="Strong"><w:name w:val="Strong"/><w:basedOn w:val="DefaultParagraphFont"/><w:rPr><w:b/></w:rPr></w:style>'
      + '<w:style w:type="character" w:styleId="Emphasis"><w:name w:val="Emphasis"/><w:basedOn w:val="Strong"/><w:rPr><w:i/></w:rPr></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Orphan"><w:name w:val="Orphan"/><w:basedOn w:val="Missing"/></w:style>',
  })],
  ['run typography', packageEntries(p(t('Small caps', '<w:smallCaps/>') + t('Caps', '<w:caps w:val="1"/>') + t('Raised', '<w:vertAlign w:val="superscript"/>') + t('Odd', '<w:vertAlign w:val="other"/>') + t('Spaced', '<w:spacing w:val="30"/>') + t('Toggle', '<w:smallCaps w:val="maybe"/>')))],
  ['paragraph presentation', packageEntries(p(t('Boxed'), '<w:keepLines/><w:widowControl w:val="0"/><w:pBdr><w:top w:val="single" w:sz="4" w:space="1" w:color="auto"/></w:pBdr><w:shd w:val="clear" w:fill="EEEEEE"/><w:tabs><w:tab w:val="left" w:pos="720"/><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs><w:ind w:left="360" w:right="360"/>'))],
  ['image presentation', packageEntries(p(drawing('')) + p(drawing(' distT="0" distB="0" distL="0" distR="0"', '<wp:effectExtent t="0" r="0" b="0" l="0"/>')) + p(drawing(' distT="10" distB="0" distL="0" distR="0"', '<wp:effectExtent t="5" r="0" b="0" l="0"/>')), { media: true })],
  ['compatibility settings', packageEntries(p(t('Settings')), { settings: '<w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/><w:compatSetting w:name="overrideTableStyleFontSizeAndJustification" w:uri="http://schemas.microsoft.com/office/word" w:val="1"/><w:doNotExpandShiftReturn/></w:compat>' })],
  ['font smaller than the root model allows', packageEntries(p(t('Tiny', '<w:sz w:val="4"/>')))],
  ['negative left indent', packageEntries(p(t('Outdented'), '<w:ind w:left="-240"/>'))],
  ['formatting revision without a snapshot', packageEntries(p(t('Changed'), `<w:jc w:val="center"/><w:pPrChange w:id="1" ${review}/>`))],
  ['deeply nested content controls', packageEntries('<w:sdt><w:sdtContent>'.repeat(10) + p(t('Deep')) + '</w:sdtContent></w:sdt>'.repeat(10))],
  ['numbering definitions', packageEntries(p(t('One'), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>') + p(t('Two'), '<w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr>') + p(t('Lettered'), '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr>'), {
    numbering: '<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="multilevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/></w:lvl><w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%2)"/><w:lvlJc w:val="left"/></w:lvl></w:abstractNum>'
      + '<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:start w:val="3"/><w:numFmt w:val="upperLetter"/><w:lvlText w:val="%1."/><w:lvlJc w:val="start"/></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>',
  })],
  ['tracked and commented image', packageEntries(p(`<w:ins w:id="1" ${review}>${drawing(' distT="0" distB="0" distL="0" distR="0"')}</w:ins>`) + p(`<w:commentRangeStart w:id="0"/>${drawing(' distT="0" distB="0" distL="0" distR="0"')}<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r>`), {
    media: true, comments: `<w:comment w:id="0" ${review}>${p(t('About the picture'))}</w:comment>`,
  })],
];
