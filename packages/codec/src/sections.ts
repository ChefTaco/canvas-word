// The root entry's 1.x multi-section export: the shared `./exchange/sections.ts`
// implementation run with the root profile.
import { writeDocxSections } from './exchange/sections.js';
import type { ExportMode, DocxAsset } from './exchange/export.js';
import type { WordDocument } from './model.js';
import type { WordStories } from './stories.js';
import type { WordStyleDefinitions } from './styles.js';
import { ROOT_PROFILE } from './rootProfile.js';
/** @deprecated The root entry's 1.x model is removed in 2.0; use `WordPackageInput` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface WordPackageInput {sections:Array<{title:string;startsSection?:boolean;suppressTitle?:boolean;document:WordDocument;stories?:WordStories}>;assets:Map<number,DocxAsset>;styleDefinitions?:WordStyleDefinitions}
/** Merge independently validated section packages without flattening their review,
 * assets or section stories. All part, relationship and numeric identities are rebased.
 * @deprecated The root entry's 1.x model is removed in 2.0; use `exportDocxSections` from `@hivemagnus/canvas-word-codec/exchange`. */
export async function exportDocxSections(input: WordPackageInput, mode: ExportMode): Promise<Buffer> {
  return writeDocxSections(ROOT_PROFILE, input, mode);
}
