// HTML import of the built bundle in a real Chromium: the conversion measures
// its nodes in the live document, so a node whose handlers survived sanitizing
// and that is left attached runs in the host origin. A form hides its own
// attributes behind a control named "attributes", and an attribute name that
// setAttribute refuses used to abort the conversion before the nodes were
// detached. Run `npm run build` first.
import { existsSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { chromium, type Browser, type Page } from 'playwright';

const origin = 'http://canvas-word.test';
const dist = new URL('../../dist/', import.meta.url);
const bundle = 'canvas-word-engine.js';
const page = `<!doctype html><html><head><meta charset="utf-8"></head><body>
<script type="module">
  import { getElementListByHTML } from '/${bundle}';
  window.canvasWord = { getElementListByHTML };
</script></body></html>`;

const handler = 'top.__ran=(top.__ran||0)+1';
const keyframes = '<style>@keyframes k{from{opacity:.9}to{opacity:1}}</style>';
// A control named after a DOM property replaces that property on its form.
const CLOBBERED = ['attributes', 'getAttributeNames', 'removeAttribute', 'tagName', 'namespaceURI', 'children', 'remove'];
const FORMS = CLOBBERED.map(
  (name) => `${keyframes}<form style="animation:k 1s" onanimationstart="${handler}"><input name="${name}">text</form>`,
);
// The HTML parser accepts these attribute names; setAttribute does not.
const ABORTS = ['<h1 =a>heading</h1>', '<h2 "x>heading</h2>', '<table><tr><td><h3 =a>cell</h3></td></tr></table>'];
const DOCUMENTS = FORMS.flatMap((form) => ABORTS.map((abort) => `<p>before</p>${form}${abort}<p>after</p>`));

let browser: Browser;
let tab: Page;

beforeAll(async () => {
  if (!existsSync(new URL(bundle, dist))) throw new Error('Build the engine first (npm run build).');
  browser = await chromium.launch();
  tab = await browser.newPage();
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

describe('HTML import against handlers left in the live document in Chromium', () => {
  it('the handler runs when such a form stays attached', async () => {
    const fired = await tab.evaluate(async (html) => {
      (window as any).__ran = 0;
      const template = document.createElement('template');
      template.innerHTML = html;
      const host = document.createElement('div');
      document.body.append(host);
      host.attachShadow({ mode: 'open' }).append(template.content);
      await new Promise((resolve) => setTimeout(resolve, 500));
      host.remove();
      return (window as any).__ran;
    }, FORMS[0]);
    expect(fired).toBeGreaterThan(0);
  });

  it('never runs it through getElementListByHTML, and leaves nothing attached', async () => {
    const result = await tab.evaluate(async (documents) => {
      const { getElementListByHTML } = (window as any).canvasWord;
      (window as any).__ran = 0;
      const before = document.body.childElementCount;
      let converted = 0;
      let thrown = 0;
      for (const html of documents) {
        for (const options of [{ innerWidth: 500 }, { innerWidth: 500, imageSourceAllowed: () => true }]) {
          try {
            converted += getElementListByHTML(html, options).length;
          } catch {
            thrown++;
          }
        }
      }
      await new Promise((resolve) => setTimeout(resolve, 1500));
      return { fired: (window as any).__ran, converted, thrown, left: document.body.childElementCount - before };
    }, DOCUMENTS);
    expect(result.fired).toBe(0);
    expect(result.left).toBe(0);
    expect(result.thrown).toBe(0);
    expect(result.converted).toBeGreaterThan(0);
  });

  it('keeps the text of a pasted form', async () => {
    const values = await tab.evaluate(() => {
      const { getElementListByHTML } = (window as any).canvasWord;
      const list = getElementListByHTML('<form id="f"><input name="attributes"><p>kept text</p></form>', { innerWidth: 500 });
      return JSON.stringify(list);
    });
    expect(values).toContain('kept text');
  });
});
