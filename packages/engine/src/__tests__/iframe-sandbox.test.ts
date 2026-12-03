// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockType } from '../editor/dataset/enum/Block';
import { ElementType } from '../editor/dataset/enum/Element';
import { IFrameBlock } from '../editor/core/draw/particle/block/modules/IFrameBlock';
import type { IRowElement } from '../editor/interface/Row';
import { createDomFromElementList } from '../editor/utils/element';
import {
  DEFAULT_IFRAME_SANDBOX,
  resolveIframeSandbox,
  UNSAFE_LEGACY_IFRAME_SANDBOX,
} from '../editor/utils/iframeSandbox';
import { mergeOption } from '../editor/utils/option';
import { print } from '../editor/utils/print';

const SRCDOC = '<!doctype html><html><body><p>chart</p></body></html>';
const UNSAFE = { unsafeIframeAllowSameOrigin: true };

function iframeElement(iframeBlock: Record<string, unknown>): IRowElement {
  return {
    id: 'block-1',
    value: '',
    type: ElementType.BLOCK,
    block: { type: BlockType.IFRAME, iframeBlock },
  } as unknown as IRowElement;
}

describe('iframe block sandbox policy', () => {
  it('defaults to scripts in an opaque origin', () => {
    expect(DEFAULT_IFRAME_SANDBOX).toEqual(['allow-scripts']);
    expect(IFrameBlock.sandbox).toEqual(['allow-scripts']);
    expect(mergeOption({}).unsafeIframeAllowSameOrigin).toBe(false);
    expect(resolveIframeSandbox(undefined, undefined)).toEqual(['allow-scripts']);
    expect(resolveIframeSandbox({}, { sandbox: undefined })).toEqual(['allow-scripts']);
  });

  it('takes the tokens from the host list; document data can only narrow it', () => {
    expect(mergeOption({}).iframeSandbox).toEqual(['allow-scripts']);
    // A document cannot grant itself top navigation, popups, forms or downloads.
    const asks = {
      sandbox: [
        'allow-scripts',
        'allow-top-navigation',
        'allow-top-navigation-by-user-activation',
        'allow-popups',
        'allow-popups-to-escape-sandbox',
        'allow-forms',
        'allow-modals',
        'allow-downloads',
      ],
    };
    expect(resolveIframeSandbox({}, asks)).toEqual(['allow-scripts']);
    expect(resolveIframeSandbox(mergeOption({}), asks)).toEqual(['allow-scripts']);
    expect(resolveIframeSandbox({ iframeSandbox: [] }, asks)).toEqual([]);
    // The host decides which tokens exist at all.
    const host = { iframeSandbox: ['allow-scripts', 'allow-forms', 'allow-popups'] };
    expect(resolveIframeSandbox(host, asks)).toEqual(['allow-scripts', 'allow-popups', 'allow-forms']);
    expect(resolveIframeSandbox(host, { sandbox: ['allow-forms'] })).toEqual(['allow-forms']);
    expect(resolveIframeSandbox(host, undefined)).toEqual(['allow-scripts', 'allow-forms', 'allow-popups']);
    // An empty list is the strictest sandbox, not "no sandbox".
    expect(resolveIframeSandbox(host, { sandbox: [] })).toEqual([]);
    expect(resolveIframeSandbox({}, { sandbox: [] })).toEqual([]);
  });

  it('still loads a document that lists more tokens: the extra ones are dropped', () => {
    expect(resolveIframeSandbox({}, { sandbox: ['allow-scripts', 'allow-same-origin', 'allow-forms'] })).toEqual([
      'allow-scripts',
    ]);
    expect(resolveIframeSandbox({}, { sandbox: ['ALLOW-SAME-ORIGIN', ' allow-scripts '] })).toEqual(['allow-scripts']);
    expect(resolveIframeSandbox({}, { sandbox: ['allow-same-origin'] })).toEqual([]);
  });

  it('never combines allow-scripts with allow-same-origin without the unsafe option, whatever the host list says', () => {
    const host = { iframeSandbox: ['allow-scripts', 'allow-same-origin', 'allow-forms'] };
    expect(resolveIframeSandbox(host, undefined)).toEqual(['allow-scripts', 'allow-forms']);
    expect(resolveIframeSandbox(host, { sandbox: ['allow-same-origin', 'allow-scripts'] })).toEqual(['allow-scripts']);
    // Without scripts the frame cannot act on its origin, so the token is kept.
    expect(resolveIframeSandbox(host, { sandbox: ['allow-same-origin', 'allow-forms'] })).toEqual([
      'allow-same-origin',
      'allow-forms',
    ]);
  });

  it('ignores malformed sandbox values from document data and from the host', () => {
    expect(
      resolveIframeSandbox({}, { sandbox: 'allow-scripts allow-same-origin' as unknown as string[] }),
    ).toEqual(['allow-scripts']);
    expect(
      resolveIframeSandbox({}, { sandbox: ['allow-scripts', 7, 'allow same-origin', 'allow-scripts'] as unknown as string[] }),
    ).toEqual(['allow-scripts']);
    // A malformed host list falls back to the default; bad entries are dropped.
    expect(resolveIframeSandbox({ iframeSandbox: 'allow-forms' as unknown as string[] }, undefined)).toEqual([
      'allow-scripts',
    ]);
    expect(
      resolveIframeSandbox({ iframeSandbox: ['allow-forms allow-top-navigation', ' Allow-Forms '] }, { sandbox: ['allow-forms'] }),
    ).toEqual(['allow-forms']);
  });

  it('restores the previous attribute only when the host opts in', () => {
    expect(UNSAFE_LEGACY_IFRAME_SANDBOX).toEqual(['allow-scripts', 'allow-same-origin']);
    expect(resolveIframeSandbox(UNSAFE, undefined)).toEqual(['allow-scripts', 'allow-same-origin']);
    expect(resolveIframeSandbox(UNSAFE, { sandbox: ['allow-scripts', 'allow-same-origin'] })).toEqual([
      'allow-scripts',
      'allow-same-origin',
    ]);
    // With the unsafe option, document lists are used as given, as before.
    expect(resolveIframeSandbox(UNSAFE, { sandbox: ['allow-scripts', 'allow-forms', 'allow-top-navigation'] })).toEqual([
      'allow-scripts',
      'allow-forms',
      'allow-top-navigation',
    ]);
    expect(resolveIframeSandbox({ unsafeIframeAllowSameOrigin: 'yes' as unknown as boolean }, undefined)).toEqual([
      'allow-scripts',
    ]);
  });
});

describe('iframe block rendering', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('renders editor frames with the safe sandbox, or the old one when opted in', () => {
    const container = document.createElement('div');
    document.body.append(container);
    const element = iframeElement({ srcdoc: SRCDOC, sandbox: ['allow-scripts', 'allow-same-origin'] });

    const safe = new IFrameBlock(element);
    safe.render(container);
    expect(safe.getIframe()!.getAttribute('sandbox')).toBe('allow-scripts');

    const legacy = new IFrameBlock(iframeElement({ srcdoc: SRCDOC }), UNSAFE);
    legacy.render(container);
    expect(legacy.getIframe()!.getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
  });

  it('sandboxes iframes in exported HTML and the clipboard copy', () => {
    const html = (options?: Record<string, unknown>) =>
      createDomFromElementList(
        [iframeElement({ srcdoc: SRCDOC, sandbox: ['allow-scripts', 'allow-same-origin'] })],
        options,
      ).querySelector('iframe')!;
    expect(html().getAttribute('sandbox')).toBe('allow-scripts');
    expect(createDomFromElementList([iframeElement({ srcdoc: SRCDOC, sandbox: [] })]).querySelector('iframe')!.hasAttribute('sandbox')).toBe(true);
    expect(html(UNSAFE).getAttribute('sandbox')).toBe('allow-scripts allow-same-origin');
  });

  it('exports the host list, narrowed by the document, in HTML and the clipboard copy', () => {
    const html = (sandbox: string[] | undefined, options?: Record<string, unknown>) =>
      createDomFromElementList([iframeElement({ srcdoc: SRCDOC, ...(sandbox ? { sandbox } : {}) })], options)
        .querySelector('iframe')!
        .getAttribute('sandbox');
    expect(html(['allow-scripts', 'allow-top-navigation', 'allow-popups'])).toBe('allow-scripts');
    expect(html(['allow-scripts', 'allow-top-navigation', 'allow-popups'], { iframeSandbox: ['allow-scripts', 'allow-popups'] })).toBe(
      'allow-scripts allow-popups',
    );
    expect(html(undefined, { iframeSandbox: [] })).toBe('');
  });

  it('exports no iframe or video when embedded blocks are disabled', () => {
    const video = {
      id: 'block-2',
      value: '',
      type: ElementType.BLOCK,
      width: 300,
      height: 150,
      block: { type: BlockType.VIDEO, videoBlock: { src: 'https://example.com/clip.mp4' } },
    } as unknown as IRowElement;
    const list = [iframeElement({ srcdoc: SRCDOC }), iframeElement({ src: 'https://example.com/embed' }), video];
    expect(mergeOption({}).blockEmbedDisabled).toBe(false);
    expect(createDomFromElementList(list).querySelectorAll('iframe, video')).toHaveLength(3);
    const disabled = createDomFromElementList(list, { blockEmbedDisabled: true });
    expect(disabled.querySelectorAll('iframe, video')).toHaveLength(0);
    expect(disabled.innerHTML).not.toContain('example.com');
  });

  it('sandboxes print copies of iframe blocks', async () => {
    const printPromise = print(['data:image/png;base64,page'], {
      width: 794,
      height: 1123,
      iframeInfoList: [
        [
          { x: 0, y: 0, width: 100, height: 100, srcdoc: SRCDOC },
          { x: 0, y: 0, width: 100, height: 100, src: 'https://example.com/embed', sandbox: [] },
          { x: 0, y: 0, width: 100, height: 100, srcdoc: SRCDOC, sandbox: ['allow-scripts', 'allow-same-origin'] },
        ],
      ],
    });
    const printFrame = document.body.querySelector('iframe')!;
    const printWindow = printFrame.contentWindow!;
    printWindow.print = vi.fn();
    const frames = [...printWindow.document.querySelectorAll('iframe')];
    expect(frames.map((frame) => frame.getAttribute('sandbox'))).toEqual([
      'allow-scripts',
      '',
      'allow-scripts allow-same-origin',
    ]);
    // The load signal reaches the print document from the framed content.
    for (const frame of frames.filter((candidate) => candidate.srcdoc)) {
      expect(frame.srcdoc).toContain('window.parent.postMessage');
      printWindow.dispatchEvent(
        new MessageEvent('message', { data: { type: '__LOADED_TO_CANVAS_EDITOR__' }, source: frame.contentWindow }),
      );
    }
    printWindow.document.querySelector('img')!.dispatchEvent(new Event('load'));
    await printPromise;
    await new Promise((resolve) => setTimeout(resolve));
    expect(printWindow.print).toHaveBeenCalledOnce();
  });
});
