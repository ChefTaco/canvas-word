// Document data and pasted markup from an untrusted author against the built
// bundle in a real Chromium: what the editor exports, and how much work an
// import can ask for. Run `npm run build` first.
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';

const origin = 'http://canvas-word.test';
const dist = new URL('../../dist/', import.meta.url);
const bundle = 'canvas-word-engine.js';
const page = `<!doctype html><html><head><meta charset="utf-8"></head>
<body><div id="editor" style="width: 820px"></div>
<script type="module">
  import Editor, { ElementType, getElementListByHTML } from '/${bundle}';
  window.canvasWord = { Editor, ElementType, getElementListByHTML };
</script></body></html>`;

let browser: Browser;
let tab: Page;
const errors: string[] = [];

beforeAll(async () => {
  if (!existsSync(new URL(bundle, dist))) throw new Error('Build the engine first (npm run build).');
  browser = await chromium.launch();
  tab = await browser.newPage();
  tab.on('pageerror', (error) => errors.push(error.message));
  await tab.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: page });
    if (url.pathname === `/${bundle}`)
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL(bundle, dist), 'utf8') });
    return route.fulfill({ status: 404, body: '' });
  });
  await tab.goto(`${origin}/`);
  await tab.waitForFunction(() => 'canvasWord' in window);
});

afterAll(async () => {
  await browser?.close();
});

describe('exported link targets in Chromium', () => {
  it('getHTML keeps the text of a link with an active target and drops the target', async () => {
    const html = await tab.evaluate(() => {
      const { Editor, ElementType } = (window as any).canvasWord;
      const link = (url: string, value: string) => ({ type: ElementType.HYPERLINK, value: '', url, valueList: [{ value }] });
      const editor = new Editor(
        document.getElementById('editor') as HTMLDivElement,
        [
          link('javascript:top.__ran=1', 'active'),
          { value: '\n' },
          link('https://example.com/read?q=1#part', 'safe'),
          { value: '\n' },
          link('/relative', 'relative'),
        ],
        {},
      );
      const main = editor.command.getHTML().main as string;
      editor.destroy();
      return main;
    });
    const parsed = html.replace(/\s+/g, ' ');
    expect(parsed).not.toContain('javascript:');
    expect(parsed).toMatch(/<a[^>]*>active<\/a>/);
    expect(parsed).toContain('href="https://example.com/read?q=1#part"');
    expect(parsed).toContain('href="/relative"');
  });
});

describe('HTML import limits in Chromium', () => {
  const nestedTables = (depth: number, text: string): string => {
    let html = text;
    for (let level = 0; level < depth; level++) html = `<table><tbody><tr><td>${html}</td></tr></tbody></table>`;
    return html;
  };

  it('converts deeply nested tables without freezing the tab', async () => {
    const result = await tab.evaluate((html) => {
      const { getElementListByHTML } = (window as any).canvasWord;
      const started = performance.now();
      const list = getElementListByHTML(html, { innerWidth: 600 });
      let depth = 0;
      let rows = 0;
      for (let table = list.find((item: any) => item.type === 'table'); table; depth++) {
        rows = Math.max(rows, table.trList.length);
        table = table.trList[0].tdList[0].value.find((item: any) => item.type === 'table');
      }
      return { ms: performance.now() - started, depth, rows, text: JSON.stringify(list).includes('deep text'), left: document.body.querySelectorAll(':scope > div:not(#editor)').length };
    }, nestedTables(24, 'deep text'));
    expect(result.ms).toBeLessThan(10_000);
    // Every table has its own single row, not the rows of the tables inside it.
    expect(result).toMatchObject({ depth: 24, rows: 1, text: true, left: 0 });
  });

  it('flattens tables and lists nested beyond the depth limit to their text', async () => {
    let lists = '<ul><li>bottom item</li></ul>';
    for (let level = 39; level >= 0; level--) lists = `<ul><li>level ${level}${lists}</li></ul>`;
    const result = await tab.evaluate(
      ({ tablesHtml, lists }) => {
        const { getElementListByHTML } = (window as any).canvasWord;
        let depth = 0;
        const tableList = getElementListByHTML(tablesHtml, { innerWidth: 600 });
        for (let table = tableList.find((item: any) => item.type === 'table'); table; depth++) {
          table = table.trList[0].tdList[0].value.find((item: any) => item.type === 'table');
        }
        const [list] = getElementListByHTML(lists, { innerWidth: 600 });
        const text = list.valueList.map((item: any) => item.value).join('');
        return {
          depth,
          tableText: JSON.stringify(tableList).includes('deepest text'),
          listType: list.type,
          maxLevel: Math.max(...list.valueList.map((item: any) => item.listLevel || 0)),
          first: text.includes('level 0'),
          last: text.includes('level 39'),
          bottom: text.includes('bottom item'),
        };
      },
      { tablesHtml: nestedTables(40, 'deepest text'), lists },
    );
    expect(result).toEqual({ depth: 32, tableText: true, listType: 'list', maxLevel: 31, first: true, last: true, bottom: true });
  });

  it('imports markup with more elements than the limit as its text', async () => {
    const result = await tab.evaluate(() => {
      const { getElementListByHTML } = (window as any).canvasWord;
      const row = '<tr><td><b>cell</b></td></tr>';
      const started = performance.now();
      const big = getElementListByHTML(`<p>first line</p><table><tbody>${row.repeat(70_000)}</tbody></table><p>last line</p>`, { innerWidth: 600 });
      const ms = performance.now() - started;
      const small = getElementListByHTML(`<p>first line</p><table><tbody>${row.repeat(50)}</tbody></table>`, { innerWidth: 600 });
      return {
        ms,
        count: big.length,
        types: [...new Set(big.map((item: any) => item.type || 'text'))],
        head: big[0].value.slice(0, 22),
        tail: big[0].value.slice(-9),
        smallTable: small.some((item: any) => item.type === 'table'),
      };
    });
    expect(result.ms).toBeLessThan(15_000);
    expect(result).toMatchObject({ count: 1, types: ['text'], head: 'first line\ncell\ncell\nc', tail: 'last line', smallTable: true });
  });
});

describe('page errors', () => {
  it('raised none', () => {
    expect(errors).toEqual([]);
  });
});
