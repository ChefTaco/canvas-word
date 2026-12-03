// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ElementType } from '../editor/dataset/enum/Element';
import type { IElement } from '../editor/interface/Element';
import { getElementListByHTML } from '../editor/utils/element';

const OPTIONS = { innerWidth: 600 };

function nestedTables(depth: number, text: string): string {
  let html = text;
  for (let level = 0; level < depth; level++) html = `<table><tbody><tr><td>${html}</td></tr></tbody></table>`;
  return html;
}

const tables = (list: IElement[]): IElement[] => list.filter((element) => element.type === ElementType.TABLE);

// The number of tables on the path from the outermost table to the innermost one.
function tableDepth(list: IElement[]): number {
  const [table] = tables(list);
  return table ? 1 + tableDepth(table.trList![0].tdList[0].value) : 0;
}

function textOf(list: IElement[]): string {
  return list
    .map((element) =>
      element.type === ElementType.TABLE
        ? element.trList!.map((tr) => tr.tdList.map((td) => textOf(td.value)).join('|')).join('/')
        : element.valueList
          ? textOf(element.valueList)
          : element.value,
    )
    .join('');
}

describe('HTML import of nested structures', () => {
  it('gives a table only its own rows and cells; a nested table is converted once, in its cell', () => {
    const list = getElementListByHTML(
      '<table><tbody>' +
        '<tr><td>a</td><td><table><tbody><tr><td>inner 1</td><td>inner 2</td></tr><tr><td>inner 3</td><td>inner 4</td></tr></tbody></table></td></tr>' +
        '<tr><td>b</td><td>c</td></tr>' +
        '</tbody></table>',
      OPTIONS,
    );
    const [outer] = tables(list);
    expect(tables(list)).toHaveLength(1);
    expect(outer.trList!.map((tr) => tr.tdList.length)).toEqual([2, 2]);
    expect(outer.colgroup).toHaveLength(2);
    const [inner] = tables(outer.trList![0].tdList[1].value);
    expect(inner.trList!.map((tr) => tr.tdList.length)).toEqual([2, 2]);
    expect(textOf(list)).toBe('a|inner 1|inner 2/inner 3|inner 4/b|c');
  });

  it('still reads header, body and footer rows, th cells and the table\'s own column widths', () => {
    const list = getElementListByHTML(
      '<table><colgroup><col width="120"><col width="80"></colgroup>' +
        '<thead><tr><th>h1</th><th>h2</th></tr></thead>' +
        '<tbody><tr><td>b1</td><td><table><colgroup><col width="11"></colgroup><tbody><tr><td>n</td></tr></tbody></table></td></tr></tbody>' +
        '<tfoot><tr><td>f1</td><td>f2</td></tr></tfoot></table>',
      OPTIONS,
    );
    const [outer] = tables(list);
    expect(outer.trList).toHaveLength(3);
    expect(outer.colgroup).toEqual([{ width: 120 }, { width: 80 }]);
    expect(textOf(list)).toBe('h1|h2/b1|n/f1|f2');
    expect(tables(outer.trList![1].tdList[1].value)[0].colgroup).toEqual([{ width: 11 }]);
  });

  it('converts deeply nested tables in time that grows with their depth, not exponentially', () => {
    const started = performance.now();
    const list = getElementListByHTML(nestedTables(24, 'deep text'), OPTIONS);
    expect(performance.now() - started).toBeLessThan(10_000);
    expect(tables(list)).toHaveLength(1);
    expect(tableDepth(list)).toBe(24);
    expect(textOf(list)).toBe('deep text');
  });

  // Nested lists are covered in the browser suite: jsdom does not match `:scope` in a shadow tree.
  it('keeps the text of tables and headings nested beyond the depth limit and drops their structure', () => {
    const list = getElementListByHTML(nestedTables(40, 'deepest text'), OPTIONS);
    expect(tableDepth(list)).toBe(32);
    expect(textOf(list)).toBe('deepest text');

    let headings = 'heading text';
    for (let level = 0; level < 40; level++) headings = `<h2><div>${headings}</div></h2>`;
    expect(JSON.stringify(getElementListByHTML(headings, OPTIONS))).toContain('heading text');
  });
});
