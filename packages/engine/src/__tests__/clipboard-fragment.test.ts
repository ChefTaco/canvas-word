// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EDITOR_CLIPBOARD } from '../editor/dataset/constant/Editor';
import { ElementType } from '../editor/dataset/enum/Element';
import type { IElement } from '../editor/interface/Element';
import { getClipboardData, removeClipboardData, setClipboardData } from '../editor/utils/clipboard';

const store = (value: unknown): void =>
  localStorage.setItem(EDITOR_CLIPBOARD, typeof value === 'string' ? value : JSON.stringify(value));

const RICH: IElement[] = [
  { value: 'plain', bold: true },
  { type: ElementType.TITLE, value: '', level: 'first', valueList: [{ value: 'heading' }] } as IElement,
  { type: ElementType.HYPERLINK, value: '', url: 'https://example.com/', valueList: [{ value: 'link' }] },
  { type: ElementType.CONTROL, value: '', control: { type: 'text', value: [{ value: 'filled' }] } } as unknown as IElement,
  { type: ElementType.CONTROL, value: '', control: { type: 'text', value: null } } as unknown as IElement,
  {
    type: ElementType.TABLE,
    value: '',
    colgroup: [{ width: 100 }],
    trList: [{ height: 20, tdList: [{ colspan: 1, rowspan: 1, value: [{ value: 'cell' }] }] }],
  } as IElement,
];

describe('the copied fragment kept for pasting into another editor', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('returns a stored fragment unchanged, including nested structures', () => {
    setClipboardData({ text: 'plain heading', elementList: RICH });
    expect(getClipboardData()).toEqual({ text: 'plain heading', elementList: RICH });
  });

  it('ignores and clears a stored value that is not JSON instead of failing the paste', () => {
    store('{"text":"a","elementList":[');
    expect(getClipboardData()).toBeNull();
    expect(localStorage.getItem(EDITOR_CLIPBOARD)).toBeNull();
  });

  it('ignores stored values that are not a text and a list of elements', () => {
    const malformed: unknown[] = [
      null,
      7,
      'text',
      [],
      { text: 'a' },
      { text: 7, elementList: [] },
      { text: 'a', elementList: {} },
      { text: 'a', elementList: [null] },
      { text: 'a', elementList: ['a'] },
      { text: 'a', elementList: [{ value: 7 }] },
      { text: 'a', elementList: [{ type: 'text' }] },
      { text: 'a', elementList: [{ value: '', valueList: {} }] },
      { text: 'a', elementList: [{ value: '', valueList: [{ value: [] }] }] },
      { text: 'a', elementList: [{ value: '', control: 'text' }] },
      { text: 'a', elementList: [{ value: '', control: { value: [{}] } }] },
      { text: 'a', elementList: [{ value: '', trList: [{ tdList: [{ value: 'cell' }] }] }] },
      { text: 'a', elementList: [{ value: '', trList: [{}] }] },
      { text: 'a', elementList: [{ value: '', trList: [{ tdList: [null] }] }] },
    ];
    for (const value of malformed) {
      store(value);
      expect(getClipboardData(), JSON.stringify(value)).toBeNull();
      expect(localStorage.getItem(EDITOR_CLIPBOARD)).toBeNull();
    }
  });

  it('ignores a fragment nested deeper than any document', () => {
    const nest = (depth: number): IElement => {
      let element: IElement = { value: 'x' };
      for (let level = 0; level < depth; level++) element = { value: '', valueList: [element] };
      return element;
    };
    store({ text: 'x', elementList: [nest(10)] });
    expect(getClipboardData()?.elementList).toHaveLength(1);
    store({ text: 'x', elementList: [nest(200)] });
    expect(getClipboardData()).toBeNull();
  });

  it('drops prototype keys from a stored fragment', () => {
    store('{"text":"a","elementList":[{"value":"a","__proto__":{"polluted":true},"extension":{"__proto__":{"polluted":true}}}]}');
    const [element] = getClipboardData()!.elementList as unknown as Array<Record<string, unknown>>;
    expect(element.value).toBe('a');
    expect(Object.keys(element)).not.toContain('__proto__');
    expect(element.polluted).toBeUndefined();
    expect((element.extension as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('copies and pastes without the fragment when storage is unavailable', () => {
    const denied = (): never => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(denied);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(denied);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(denied);
    expect(() => setClipboardData({ text: 'a', elementList: [{ value: 'a' }] })).not.toThrow();
    expect(getClipboardData()).toBeNull();
    expect(() => removeClipboardData()).not.toThrow();
  });

  it('does not leave an older fragment behind when the new one cannot be stored', () => {
    setClipboardData({ text: 'old', elementList: [{ value: 'old' }] });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    setClipboardData({ text: 'new', elementList: [{ value: 'new' }] });
    expect(getClipboardData()).toBeNull();
  });
});
