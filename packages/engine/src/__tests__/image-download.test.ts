// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadFile } from '../editor/utils';

describe('saving an image from document data', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function clicked(href: string): string[] {
    const followed: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      followed.push(`${this.getAttribute('href')} -> ${this.download}`);
    });
    downloadFile(href, 'image.png');
    vi.restoreAllMocks();
    return followed;
  }

  it('never follows a source that would run script or is not a file', () => {
    for (const href of [
      'javascript:alert(1)',
      ' JaVaScRiPt:alert(1)',
      'java\nscript:alert(1)',
      'vbscript:msgbox(1)',
      'data:text/html,<script>alert(1)</script>',
      'data:application/xhtml+xml,<html/>',
      'file:///etc/hosts',
      'about:blank',
      '',
    ]) {
      expect(clicked(href), href).toEqual([]);
    }
  });

  it('still saves images from data, blob, http(s) and relative sources', () => {
    for (const href of [
      'data:image/png;base64,iVBORw0KGgo=',
      'DATA:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22/%3E',
      'blob:https://example.com/0b1f6f5e-6a0f-4f0e-9d0a-1c2d3e4f5a6b',
      'https://example.com/picture.png',
      'http://example.com/picture.png',
      '/assets/picture.png',
      'picture.png',
    ]) {
      expect(clicked(href), href).toEqual([`${href} -> image.png`]);
    }
  });
});
