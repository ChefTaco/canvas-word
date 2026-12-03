// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getElementListByHTML, replaceHTMLElementTag, sanitizeClipboardHTML } from '../editor/utils/element';
import { ElementType } from '../editor/dataset/enum/Element';

function parse(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.firstElementChild as HTMLElement;
}

describe('clipboard HTML conversion in the live document', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('turns forms into plain blocks and keeps their contents', () => {
    const output = document.createElement('div');
    output.append(
      sanitizeClipboardHTML(
        '<form style="color:red" onanimationstart="x()" action="javascript:x()"><input name="attributes"><input name="remove"><p>kept text</p></form>',
      ),
    );
    expect(output.querySelector('form')).toBeNull();
    const block = output.firstElementChild as HTMLElement;
    expect(block.tagName).toBe('DIV');
    expect(block.getAttribute('style')).toBe('color:red');
    expect(block.hasAttribute('onanimationstart')).toBe(false);
    expect(block.hasAttribute('action')).toBe(false);
    expect(block.textContent).toBe('kept text');
    expect(block.querySelectorAll('input')).toHaveLength(2);
  });

  it('replaces a form nested in another element, and every form of several', () => {
    const output = document.createElement('div');
    output.append(sanitizeClipboardHTML('<div><form onclick="x()">one</form></div><form onclick="x()">two</form>'));
    expect(output.querySelector('form')).toBeNull();
    expect(output.querySelector('[onclick]')).toBeNull();
    expect(output.textContent).toBe('onetwo');
  });

  it('drops attribute names the DOM cannot set instead of throwing', () => {
    const heading = parse('<h1 =a class="title" style="color:red">heading</h1>');
    expect(heading.getAttributeNames()).toContain('=a');
    const block = replaceHTMLElementTag(heading, 'div');
    expect(block.tagName).toBe('DIV');
    expect(block.getAttributeNames().sort()).toEqual(['class', 'style']);
    expect(block.textContent).toBe('heading');
  });

  it('converts a heading that carries such an attribute and leaves nothing attached', () => {
    const before = document.body.childElementCount;
    const elements = getElementListByHTML('<p>before</p><h1 =a>heading</h1><p>after</p>', { innerWidth: 500 });
    expect(document.body.childElementCount).toBe(before);
    const title = elements.find(element => element.type === ElementType.TITLE);
    expect(title?.valueList?.map(element => element.value).join('')).toBe('heading');
  });

  it('detaches the measured nodes when the conversion throws', () => {
    const before = document.body.childElementCount;
    vi.spyOn(window, 'getComputedStyle').mockImplementation(() => {
      throw new Error('conversion failed');
    });
    expect(() => getElementListByHTML('<p>text</p>', { innerWidth: 500 })).toThrow('conversion failed');
    expect(document.body.childElementCount).toBe(before);
  });
});
