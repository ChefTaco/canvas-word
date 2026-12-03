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

async function openTab(collectErrors: boolean): Promise<Page> {
  const opened = await browser.newPage();
  if (collectErrors) opened.on('pageerror', (error) => errors.push(error.message));
  await opened.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: page });
    if (url.pathname === `/${bundle}`)
      return route.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL(bundle, dist), 'utf8') });
    return route.fulfill({ status: 404, body: '' });
  });
  await opened.goto(`${origin}/`);
  await opened.waitForFunction(() => 'canvasWord' in window);
  return opened;
}

beforeAll(async () => {
  if (!existsSync(new URL(bundle, dist))) throw new Error('Build the engine first (npm run build).');
  browser = await chromium.launch();
  tab = await openTab(true);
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

describe('the copied fragment shared between tabs in Chromium', () => {
  // Two tabs of one origin share localStorage, as two editors of one application do.
  async function twoTabs(): Promise<{ first: Page; second: Page; pageErrors: string[]; close: () => Promise<void> }> {
    const context = await browser.newContext();
    const pageErrors: string[] = [];
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: page });
      if (url.pathname === `/${bundle}`)
        return route.fulfill({ contentType: 'text/javascript', body: readFileSync(new URL(bundle, dist), 'utf8') });
      return route.fulfill({ status: 404, body: '' });
    });
    const open = async (): Promise<Page> => {
      const opened = await context.newPage();
      opened.on('pageerror', (error) => pageErrors.push(error.message));
      await opened.goto(`${origin}/`);
      await opened.waitForFunction(() => 'canvasWord' in window);
      return opened;
    };
    return { first: await open(), second: await open(), pageErrors, close: () => context.close() };
  }

  // Pastes `text` as the system clipboard's plain text into a new editor and returns its content.
  const pasteInto = (target: Page, text: string): Promise<string> =>
    target.evaluate(async (text) => {
      const { Editor } = (window as any).canvasWord;
      const container = document.getElementById('editor') as HTMLDivElement;
      container.replaceChildren();
      const editor = new Editor(container, [{ value: 'start' }], {});
      editor.command.executeSetRange(5, 5);
      const data = new DataTransfer();
      data.setData('text/plain', text);
      container.querySelector('textarea')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 300));
      const value = JSON.stringify(editor.command.getValue().data.main);
      editor.destroy();
      return value;
    }, text);

  it('a copy in one tab still pastes with its structure in another', async () => {
    const { first, second, pageErrors, close } = await twoTabs();
    const copied = await first.evaluate(async () => {
      const { Editor, ElementType } = (window as any).canvasWord;
      const cell = (value: string) => ({ colspan: 1, rowspan: 1, value: [{ value }] });
      const editor = new Editor(
        document.getElementById('editor') as HTMLDivElement,
        [
          { type: ElementType.TITLE, value: '', level: 'first', valueList: [{ value: 'Heading' }] },
          { value: '\nintro' },
          { type: ElementType.TABLE, value: '', colgroup: [{ width: 200 }, { width: 200 }], trList: [{ height: 30, tdList: [cell('left'), cell('right')] }] },
          { type: ElementType.HYPERLINK, value: '', url: 'https://example.com/', valueList: [{ value: 'link' }] },
        ],
        {},
      );
      editor.command.executeSelectAll();
      await editor.command.executeCopy();
      return JSON.parse(localStorage.getItem('ce-clipboard') || 'null');
    });
    expect(copied.elementList.length).toBeGreaterThan(2);
    const pasted = JSON.parse(await pasteInto(second, copied.text));
    const table = pasted.find((element: any) => element.type === 'table');
    expect(JSON.stringify(table.trList[0].tdList.map((td: any) => td.value))).toBe('[[{"value":"left"}],[{"value":"right"}]]');
    // The heading keeps its formatting, which plain text or HTML from the system clipboard would not carry here.
    expect(pasted.some((element: any) => element.value === 'Heading' && element.size === 26 && element.bold)).toBe(true);
    expect(pasted.some((element: any) => element.type === 'hyperlink' && element.url === 'https://example.com/')).toBe(true);
    expect(pageErrors).toEqual([]);
    await close();
  });

  it('a stored value that is not a fragment is ignored: the paste uses the system clipboard', async () => {
    const { first, second, pageErrors, close } = await twoTabs();
    for (const stored of ['{"text":"typed","elementList":[', '{"text":"typed","elementList":[{"value":7,"type":"table","trList":"x"}]}', '{"text":"typed","elementList":{"length":1}}']) {
      await first.evaluate((stored) => localStorage.setItem('ce-clipboard', stored), stored);
      const pasted = await pasteInto(second, 'typed');
      expect(pasted, stored).toContain('starttyped');
      expect(await second.evaluate(() => localStorage.getItem('ce-clipboard')), stored).toBeNull();
    }
    expect(pageErrors).toEqual([]);
    await close();
  });
});

describe('saving an image in Chromium', () => {
  // An image that cannot load rejects in the page; that is not what these tests look at.
  let saveTab: Page;
  beforeAll(async () => {
    saveTab = await openTab(false);
  });

  const save = (value: string): Promise<{ ran: unknown; path: string }> =>
    saveTab.evaluate(async (value) => {
      const w = window as any;
      const { Editor, ElementType } = w.canvasWord;
      w.__saved = undefined;
      const container = document.getElementById('editor') as HTMLDivElement;
      container.replaceChildren();
      const editor = new Editor(container, [{ type: ElementType.IMAGE, value, width: 40, height: 40 }], {});
      editor.command.executeSetRange(1, 1);
      editor.command.executeSaveAsImageElement();
      await new Promise((resolve) => setTimeout(resolve, 500));
      editor.destroy();
      return { ran: w.__saved, path: location.pathname };
    }, value);

  it('an image whose source is a script URL runs nothing when it is saved', async () => {
    expect(await save('javascript:window.__saved=1')).toEqual({ ran: undefined, path: '/' });
    expect(await save(' JaVaScRiPt:window.__saved=1')).toEqual({ ran: undefined, path: '/' });
  });

  it('an image from a data URL is still saved as a download', async () => {
    const download = saveTab.waitForEvent('download', { timeout: 10_000 });
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    await save(pixel);
    expect((await download).suggestedFilename()).toMatch(/\.png$/);
  });
});

describe('page errors', () => {
  it('raised none', () => {
    expect(errors).toEqual([]);
  });
});
