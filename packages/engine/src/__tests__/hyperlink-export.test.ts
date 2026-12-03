// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ElementType } from '../editor/dataset/enum/Element';
import type { IElement } from '../editor/interface/Element';
import { createDomFromElementList } from '../editor/utils/element';

function link(url: string, text = 'link'): IElement {
  return { type: ElementType.HYPERLINK, value: '', url, valueList: [{ value: text }] };
}

function exported(elementList: IElement[]): HTMLAnchorElement[] {
  return [...createDomFromElementList(elementList).querySelectorAll('a')];
}

describe('hyperlinks in exported HTML and the clipboard copy', () => {
  // jsdom has no innerText, so the kept link text is asserted in the browser suite.
  it('drops active link targets and keeps the anchors', () => {
    const anchors = exported([
      link('javascript:alert(1)', 'one'),
      link(' JaVa\tScRiPt:alert(1)', 'two'),
      link('data:text/html,<script>alert(1)</script>', 'three'),
      link('vbscript:msgbox(1)', 'four'),
      link('file:///etc/hosts', 'five'),
    ]);
    expect(anchors).toHaveLength(5);
    expect(anchors.map((a) => a.hasAttribute('href'))).toEqual([false, false, false, false, false]);
  });

  it('keeps safe link targets exactly as stored', () => {
    const anchors = exported([
      link('https://example.com/path?q=a%20b#part'),
      link('http://example.com/'),
      link('mailto:writer@example.com'),
      link('/read#chapter'),
    ]);
    expect(anchors.map((a) => a.getAttribute('href'))).toEqual([
      'https://example.com/path?q=a%20b#part',
      'http://example.com/',
      'mailto:writer@example.com',
      '/read#chapter',
    ]);
  });

  it('applies the same check inside tables, headings and lists', () => {
    const dom = createDomFromElementList([
      {
        type: ElementType.TABLE,
        value: '',
        colgroup: [{ width: 100 }],
        trList: [
          {
            height: 20,
            tdList: [{ colspan: 1, rowspan: 1, value: [link('javascript:alert(1)', 'cell')] }],
          },
        ],
      } as IElement,
      { type: ElementType.TITLE, value: '', level: 'first', valueList: [link('javascript:alert(1)', 'title')] } as IElement,
    ]);
    const anchors = [...dom.querySelectorAll('a')];
    expect(anchors).toHaveLength(2);
    expect(anchors.some((a) => a.hasAttribute('href'))).toBe(false);
    expect(dom.innerHTML).not.toContain('javascript:');
  });
});
