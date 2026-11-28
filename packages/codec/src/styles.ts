// The root entry's 1.x named styles: a projection of `./exchange/styles.ts` without `basedOn`.
import { importedStyleId as exchangeImportedStyleId, validateStylesWith } from './exchange/styles.js';
import type { ParagraphStyle, TextStyle } from './model.js';
import { ROOT_PROFILE } from './rootProfile.js';
/** @deprecated The root entry's 1.x model is removed in 2.0; use `WordStyleDefinition` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface WordStyleDefinition {kind?:'paragraph'|'character';paragraph:ParagraphStyle;run:TextStyle;label?:string}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `WordStyleDefinitions` from `@hivemagnus/canvas-word-codec/exchange`. */
export type WordStyleDefinitions=Record<string,WordStyleDefinition>;
/** @deprecated The root entry's 1.x model is removed in 2.0; use `validateStyles` from `@hivemagnus/canvas-word-codec/exchange`. */
export function validateStyles(raw:WordStyleDefinitions):WordStyleDefinitions { return validateStylesWith(raw, ROOT_PROFILE); }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `importedStyleId` from `@hivemagnus/canvas-word-codec/exchange`. */
export const importedStyleId=(definition:WordStyleDefinition):string=>exchangeImportedStyleId(definition);
