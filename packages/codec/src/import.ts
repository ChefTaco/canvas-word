// The root entry's 1.x DOCX import: the shared `./exchange/import.ts` implementation run with
// the root profile, which converts only what the root model represents.
import { readDocx, type DocxImportOptions } from './exchange/import.js';
import type { WordDocument } from './model.js';
import type { WordStyleDefinitions } from './styles.js';
import type { DocxIncomingAsset } from './exchange/import.js';
import { ROOT_PROFILE } from './rootProfile.js';
export type { DocxIncomingAsset, DocxImportOptions } from './exchange/import.js';
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocxSection` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocxSection { start: number; end: number; document: WordDocument; stories?: {header?:WordDocument;footer?:WordDocument} }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocxConversion` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocxConversion { document:WordDocument; sections: DocxSection[]; styleDefinitions:WordStyleDefinitions; assets:DocxIncomingAsset[]; losses:Array<{code:string;count:number;message:string}>; detected:Array<{feature:string;count:number}> }
/** Authoritative bounded conversion reads only validated local package parts.
 * No browser ZIP loader, network fetch, scripts, fields or external images run.
 * @deprecated The root entry's 1.x model is removed in 2.0; use `importDocx` from `@hivemagnus/canvas-word-codec/exchange`. */
export async function importDocx(bytes: Buffer, options: DocxImportOptions = {}): Promise<DocxConversion> {
  return readDocx(ROOT_PROFILE, bytes, options) as Promise<DocxConversion>;
}
