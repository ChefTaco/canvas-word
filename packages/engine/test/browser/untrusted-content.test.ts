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

describe('page errors', () => {
  it('raised none', () => {
    expect(errors).toEqual([]);
  });
});
