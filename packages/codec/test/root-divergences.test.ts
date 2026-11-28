// Where the root and ./exchange copies diverged before they were merged into one
// implementation: the behaviour each entry now has. Fixes apply to both entries; model
// differences stay with the root entry's 1.x model until it is removed in 2.0. The golden
// test (root-projection.test.ts) proves everything else is unchanged from 1.2.0.
import { describe, expect, it } from 'vitest';
import * as root from '../src/index.js';
import * as exchange from '../src/exchange/index.js';
import { packageEntries } from './fixtures/projection-corpus.js';

const at = '2026-01-02T03:04:05.000Z';
const paragraph = (id: string, text: string, style: root.ParagraphStyle = {}): root.DocumentParagraph => ({ type: 'paragraph', id, style, runs: [{ id: `${id}-r`, text, style: {} }] });
const document = (blocks: root.DocumentBlock[], layout: Partial<root.DocumentLayout> = {}): root.WordDocument => ({ schemaVersion: 1, blocks, changes: [], comments: [], layout: { ...root.defaultLayout(), ...layout } });
const importPackage = async (api: typeof root | typeof exchange, body: string, parts = {}) => api.importDocx(await root.createZipBuffer(packageEntries(body, parts)));
const part = async (bytes: Buffer, name: string) => (await root.validateDocxPackage(bytes)).get(name)!.toString();

describe.each([['root', root], ['exchange', exchange]] as const)('%s entry', (_name, api) => {
  it('reports separate script fonts only when they differ from the Latin font', async () => {
    const same = await importPackage(api, '<w:p><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/></w:rPr><w:t>Same</w:t></w:r></w:p>');
    expect(same.losses.map((loss) => loss.code)).not.toContain('MULTISCRIPT_FONT_MAPPING');
    expect(root.paragraphsOf(same.document)[0]!.runs[0]!.style.font).toBe('Arial');
    const different = await importPackage(api, '<w:p><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="SimSun"/></w:rPr><w:t>Different</w:t></w:r></w:p>');
    expect(different.losses.map((loss) => loss.code)).toContain('MULTISCRIPT_FONT_MAPPING');
  });

  it('does not report bidirectional or story-variant switches that are turned off', async () => {
    const off = await importPackage(api, '<w:p><w:pPr><w:bidi w:val="0"/></w:pPr><w:r><w:rPr><w:rtl w:val="false"/></w:rPr><w:t>Left to right</w:t></w:r></w:p>');
    expect(off.losses.map((loss) => loss.code)).toEqual([]);
    expect(off.detected).toEqual([]);
    const on = await importPackage(api, '<w:p><w:pPr><w:bidi/></w:pPr><w:r><w:rPr><w:rtl/></w:rPr><w:t>Right to left</w:t></w:r></w:p>');
    expect(on.losses.map((loss) => loss.code)).toEqual(['bidi', 'rtl']);
    expect(on.detected).toEqual([{ feature: 'bidi', count: 1 }, { feature: 'rtl', count: 1 }]);
  });

  it('keeps a paragraph in a footer whose paragraphs are all hidden in the exported view', async () => {
    const inserted = paragraph('footer-p', 'Inserted footer');
    inserted.changeId = 'footer-ins';
    const source = document([paragraph('body', 'Body')], { pageNumbers: false, footer: [inserted] });
    source.changes.push({ id: 'footer-ins', kind: 'paragraphInsertion', authorName: 'Reviewer', createdAt: at, status: 'pending', targetRunIds: [], targetBlockIds: ['footer-p'] });
    const footer = await part(await api.exportDocx(source, 'original'), 'word/footer1.xml');
    expect(footer).toMatch(/<w:ftr [^>]*><w:p\/><\/w:ftr>$/);
    expect(await part(await api.exportDocx(source, 'final'), 'word/footer1.xml')).toContain('Inserted footer');
  });

  it('keeps a paragraph in a table cell whose paragraphs are all hidden in the exported view', async () => {
    const inserted = paragraph('cell-p', 'Inserted cell text');
    inserted.changeId = 'cell-ins';
    const source = document([{ type: 'table', id: 't', widths: [100, 100], rows: [{ id: 'row', cells: [{ id: 'c1', paragraphs: [paragraph('kept', 'Kept')] }, { id: 'c2', paragraphs: [inserted] }] }] }]);
    source.changes.push({ id: 'cell-ins', kind: 'paragraphInsertion', authorName: 'Reviewer', createdAt: at, status: 'pending', targetRunIds: [], targetBlockIds: ['cell-p'] });
    const original = await api.exportDocx(source, 'original');
    const cells = (await part(original, 'word/document.xml')).match(/<w:tc>.*?<\/w:tc>/g)!;
    expect(cells).toHaveLength(2);
    expect(cells[1]).toMatch(/<\/w:tcPr><w:p\/><\/w:tc>$/);
    expect(root.paragraphsOf((await api.importDocx(original)).document).map((block) => block.runs.map((run) => run.text).join(''))).toEqual(['Kept', '']);
    expect(await part(await api.exportDocx(source, 'final'), 'word/document.xml')).toContain('Inserted cell text');
  });

  it('keeps both the named style and the outline level of a named heading paragraph', async () => {
    const definitions = { ParaA: { paragraph: { after: 4 }, run: { italic: true }, label: 'Para A' } };
    const bytes = await api.exportDocx(document([paragraph('named', 'Named heading', { name: 'ParaA', heading: 2 }), paragraph('plain', 'Plain heading', { heading: 3 })]), 'final', new Map(), undefined, definitions);
    const xml = await part(bytes, 'word/document.xml');
    expect(xml).toContain('<w:pStyle w:val="ParaA"/>');
    expect(xml).toContain('<w:outlineLvl w:val="1"/>');
    expect(xml).toContain('<w:pStyle w:val="Heading3"/>');
    const [named, plain] = root.paragraphsOf((await api.importDocx(bytes)).document);
    expect(named!.style.heading).toBe(2);
    expect(named!.style.name).toMatch(/^word-style-/);
    expect(plain!.style.heading).toBe(3);
  });

  it('marks landscape pages as landscape', async () => {
    const landscape = await part(await api.exportDocx(document([paragraph('p', 'Wide')], { width: 1123, height: 794 }), 'final'), 'word/document.xml');
    expect(landscape).toContain('<w:pgSz w:w="16845" w:h="11910" w:orient="landscape"/>');
    const portrait = await part(await api.exportDocx(document([paragraph('p', 'Tall')]), 'final'), 'word/document.xml');
    expect(portrait).toContain('<w:pgSz w:w="11910" w:h="16845"/>');
  });

  it('reports out-of-order source paragraph properties with one message', async () => {
    const imported = await importPackage(api, '<w:p><w:pPr><w:jc w:val="left"/><w:ind w:left="120"/></w:pPr><w:r><w:t>Out of order</w:t></w:r></w:p>');
    expect(imported.losses.find((loss) => loss.code === 'SOURCE_OOXML_PROPERTY_ORDER')?.message).toBe('Source paragraph property ordering is not schema-valid; supported values are converted, original XML is retained, and codec output is rebuilt in canonical order.');
  });
});

describe('content-control nesting', () => {
  const nested = '<w:sdt><w:sdtContent>'.repeat(10) + '<w:p><w:r><w:t>Deep</w:t></w:r></w:p>' + '</w:sdtContent></w:sdt>'.repeat(10);
  it('./exchange names content controls in its nesting limit error', async () => {
    await expect(importPackage(exchange, nested)).rejects.toMatchObject({ code: 'DOCUMENT_NESTING_LIMIT', message: 'Nested tables and content controls exceed eight levels.' });
  });
  it('the root model, which does not nest cell content, has no such limit', async () => {
    const imported = await importPackage(root, nested);
    expect(root.paragraphsOf(imported.document).map((block) => block.runs[0]!.text)).toEqual(['Deep']);
    expect(imported.losses.map((loss) => loss.code)).toEqual(['sdt']);
  });
});

describe('root 1.x model differences kept until 2.0', () => {
  it('shows the current properties in the original view when a run formatting revision has no snapshot', () => {
    const run = { id: 'r', text: 'Bold', style: { bold: true } };
    const changes: root.DocumentChange[] = [{ id: 'f', kind: 'format', authorName: 'Reviewer', createdAt: at, status: 'pending', targetRunIds: ['r'] }];
    expect(root.runStyle(run, changes, 'original')).toEqual({ bold: true });
    expect(() => exchange.runStyle(run, changes, 'original')).toThrow('Run formatting revision has no previous property snapshot');
  });

  it('accepts the looser 1.x review graph that ./exchange rejects', async () => {
    const source = document([paragraph('p', 'Text')]);
    source.changes.push({ id: 'orphan', kind: 'insertion', authorName: 'Reviewer', createdAt: at, status: 'pending', targetRunIds: [] });
    expect(root.validateDocument(source).changes).toHaveLength(1);
    expect(() => exchange.validateDocument(source)).toThrow('Run revisions require nonempty run targets and no paragraph targets');
    await expect(root.exportDocx(source, 'retain-review')).resolves.toBeInstanceOf(Buffer);
  });

  it('maps only a footer PAGE field to the page counter and keeps other PAGE text', async () => {
    const field = '<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>7</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>';
    const rootImport = await importPackage(root, `<w:p><w:r><w:t>Page </w:t></w:r>${field}</w:p>`, { footer: `<w:p><w:pPr><w:jc w:val="center"/></w:pPr>${field}</w:p>` });
    expect(root.paragraphsOf(rootImport.document)[0]!.runs.map((run) => run.text).join('')).toBe('Page 7');
    expect(rootImport.document.layout.pageNumbers).toBe(true);
    expect(rootImport.document.layout.footer).toEqual([]);
    expect(rootImport.losses.map((loss) => loss.code)).toContain('PAGE_FIELD_POSITION');
    const exchangeImport = await importPackage(exchange, `<w:p><w:r><w:t>Page </w:t></w:r>${field}</w:p>`);
    expect(exchange.paragraphsOf(exchangeImport.document)[0]!.runs.map((run) => run.field ?? run.text)).toEqual(['Page ', 'pageNumber']);
  });
});
