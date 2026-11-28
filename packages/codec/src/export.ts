// The root entry's 1.x DOCX export: the shared `./exchange/export.ts` implementation run with
// the root profile, which writes this entry's established package.
import { writeDocx, type ExportMode, type DocxAsset } from './exchange/export.js';
import type { WordDocument } from './model.js';
import type { WordStyleDefinitions } from './styles.js';
import type { WordStories } from './stories.js';
import { ROOT_PROFILE } from './rootProfile.js';
export type { ExportMode, DocxAsset } from './exchange/export.js';
/** Headless OOXML generation. No DOM, download, browser cookies or remote fetches.
 * @deprecated The root entry's 1.x model is removed in 2.0; use `exportDocx` from `@hivemagnus/canvas-word-codec/exchange`. */
export async function exportDocx(raw: WordDocument, mode: ExportMode, assets: Map<number, DocxAsset> = new Map(), ownedStories?:WordStories, definitions:WordStyleDefinitions={}): Promise<Buffer> {
  return writeDocx(ROOT_PROFILE, raw, mode, assets, ownedStories, definitions);
}
