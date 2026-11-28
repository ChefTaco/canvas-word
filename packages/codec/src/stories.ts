// The root entry's 1.x header/footer stories: a projection of `./exchange/stories.ts`.
import { composeWordStoriesWith, namespaceDocumentWith } from './exchange/stories.js';
import type { WordDocument, DocumentBlock } from './model.js';
import { ROOT_PROFILE } from './rootProfile.js';
/** @deprecated The root entry's 1.x model is removed in 2.0; use `WordStories` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface WordStories {header?:WordDocument;footer?:WordDocument}
/** Part namespaces isolate neutral document identities without application knowledge.
 * @deprecated The root entry's 1.x model is removed in 2.0; use `namespaceDocument` from `@hivemagnus/canvas-word-codec/exchange`. */
export function namespaceDocument(raw:WordDocument, part:string):WordDocument { return namespaceDocumentWith(raw, part, ROOT_PROFILE) as WordDocument; }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `composeWordStories` from `@hivemagnus/canvas-word-codec/exchange`. */
export function composeWordStories(raw:WordDocument, stories?:WordStories):{document:WordDocument;headerBlocks:DocumentBlock[];footerBlocks:DocumentBlock[]} {
 return composeWordStoriesWith(raw, stories, ROOT_PROFILE) as {document:WordDocument;headerBlocks:DocumentBlock[];footerBlocks:DocumentBlock[]};
}
