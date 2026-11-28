/**
 * The root entry's 1.x Word exchange model: a projection of the `./exchange` model
 * (`./exchange/model.ts`) onto the types this entry has always had. The helpers below run the
 * shared `./exchange` implementation. Deprecated: removed in 2.0; use `./exchange`.
 * Neutral Word exchange AST; no application, database, auth, persistence or network authority.
 */
import * as exchange from './exchange/model.js';
/** @deprecated The root entry's 1.x model is removed in 2.0; use `MAX_DOCUMENT_BYTES` from `@hivemagnus/canvas-word-codec/exchange`. */
export const MAX_DOCUMENT_BYTES: number = exchange.MAX_DOCUMENT_BYTES;
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentView` from `@hivemagnus/canvas-word-codec/exchange`. */
export type DocumentView='final'|'original'|'markup';
/** @deprecated The root entry's 1.x model is removed in 2.0; use `TextStyle` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface TextStyle {
  characterStyleId?: string;
  font?: string;
  size?: number;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strikeout?: boolean;
  color?: string;
  highlight?: string;
  hyperlink?: string;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `ParagraphStyle` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface ParagraphStyle {
  name?: string;
  alignment?: 'left' | 'center' | 'right' | 'justify';
  lineSpacing?: number;
  before?: number;
  after?: number;
  indent?: number;
  firstLineIndent?: number;
  keepWithNext?: boolean;
  pageBreakBefore?: boolean;
  heading?: 1 | 2 | 3 | 4 | 5 | 6;
  list?: 'bullet' | 'number';
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentRun` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentRun {
  id: string;
  text: string;
  style: TextStyle;
  changeId?: string;
  inlineImage?: Omit<DocumentImage, 'type' | 'id'>;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentParagraph` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentParagraph {
  type: 'paragraph';
  id: string;
  style: ParagraphStyle;
  runs: DocumentRun[];
  changeId?: string;
  /** Review of the paragraph mark following this physical paragraph. */
  boundaryChangeId?: string;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentImage` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentImage {
  type: 'image';
  id: string;
  assetId: number;
  sha256: string;
  alt: string;
  width: number;
  height: number;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentTable` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentTable {
  type: 'table';
  id: string;
  widths: number[];
  rows: Array<{ id: string; cells: Array<{ id: string; paragraphs: DocumentParagraph[] }> }>;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentBreak` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentBreak { type: 'pageBreak'; id: string }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentBlock` from `@hivemagnus/canvas-word-codec/exchange`. */
export type DocumentBlock = DocumentParagraph | DocumentImage | DocumentTable | DocumentBreak;
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentAnchor` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentAnchor {
  blockId: string;
  runId: string;
  start: number;
  end: number;
  sourceText: string;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentChange` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentChange {
  id: string;
  kind: 'insertion' | 'deletion' | 'format' | 'paragraphInsertion' | 'paragraphDeletion' | 'paragraphFormat' | 'paragraphSplit' | 'paragraphJoin';
  authorId?: number;
  authorName: string;
  createdAt: string;
  status: 'pending' | 'accepted' | 'rejected';
  origin?: string;
  importedAuthor?: string;
  targetRunIds: string[];
  targetBlockIds?: string[];
  beforeStyle?: TextStyle;
  afterStyle?: TextStyle;
  beforeParagraphStyle?: ParagraphStyle;
  afterParagraphStyle?: ParagraphStyle;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentComment` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentComment {
  id: string;
  authorId?: number;
  authorName: string;
  createdAt: string;
  text: string;
  anchors: DocumentAnchor[];
  resolved: boolean;
  importedAuthor?: string;
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `DocumentLayout` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface DocumentLayout {
  preset?: string;
  width: number;
  height: number;
  margins: [number, number, number, number];
  font: string;
  fontSize: number;
  pageNumbers: boolean;
  header: DocumentParagraph[];
  footer: DocumentParagraph[];
}
/** @deprecated The root entry's 1.x model is removed in 2.0; use `WordDocument` from `@hivemagnus/canvas-word-codec/exchange`. */
export interface WordDocument {
  schemaVersion: 1;
  blocks: DocumentBlock[];
  changes: DocumentChange[];
  comments: DocumentComment[];
  layout: DocumentLayout;
}

/** @deprecated The root entry's 1.x model is removed in 2.0; use `defaultLayout` from `@hivemagnus/canvas-word-codec/exchange`. */
export function defaultLayout(): DocumentLayout { return exchange.defaultLayout(); }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `paragraphsOf` from `@hivemagnus/canvas-word-codec/exchange`. */
export function paragraphsOf(document: WordDocument, includeStories = false): DocumentParagraph[] { return exchange.paragraphsOf(document, includeStories); }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `visibleParagraph` from `@hivemagnus/canvas-word-codec/exchange`. */
export function visibleParagraph(block: DocumentParagraph, changes: DocumentChange[], view: DocumentView): boolean { return exchange.visibleParagraph(block, changes, view); }
/**
 * @deprecated The root entry's 1.x model is removed in 2.0; use `paragraphStyle` from `@hivemagnus/canvas-word-codec/exchange`,
 * which throws when a pending formatting revision has no previous properties. This one returns the current properties then.
 */
export function paragraphStyle(block: DocumentParagraph, changes: DocumentChange[], view: DocumentView): ParagraphStyle { return exchange.projectedParagraphStyle(block, changes, view, false); }
/** Physical identities remain stable even when a projected paragraph mark is absent.
 * @deprecated The root entry's 1.x model is removed in 2.0; use `paragraphBoundaryVisible` from `@hivemagnus/canvas-word-codec/exchange`. */
export function paragraphBoundaryVisible(left: DocumentParagraph, right: DocumentParagraph, changes: DocumentChange[], view: DocumentView): boolean { return exchange.paragraphBoundaryVisible(left, right, changes, view); }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `paragraphGroups` from `@hivemagnus/canvas-word-codec/exchange`. */
export function paragraphGroups(paragraphs: DocumentParagraph[], changes: DocumentChange[], view: DocumentView): DocumentParagraph[][] { return exchange.paragraphGroups(paragraphs, changes, view); }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `visibleRun` from `@hivemagnus/canvas-word-codec/exchange`. */
export function visibleRun(run: DocumentRun, changes: DocumentChange[], view: DocumentView): boolean { return exchange.visibleRun(run, changes, view); }
/**
 * @deprecated The root entry's 1.x model is removed in 2.0; use `runStyle` from `@hivemagnus/canvas-word-codec/exchange`,
 * which throws when a pending formatting revision has no previous properties. This one returns the current properties then.
 */
export function runStyle(run: DocumentRun, changes: DocumentChange[], view: DocumentView): TextStyle { return exchange.projectedRunStyle(run, changes, view, false); }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `logicalParagraphs` from `@hivemagnus/canvas-word-codec/exchange`. */
export function logicalParagraphs(paragraphs:DocumentParagraph[],changes:DocumentChange[],view:DocumentView):DocumentParagraph[]{ return exchange.projectedLogicalParagraphs(paragraphs, changes, view, false); }
/** @deprecated The root entry's 1.x model is removed in 2.0; use `exchangeDocument` from `@hivemagnus/canvas-word-codec/exchange`. */
export function exchangeDocument(value:unknown):string{ return exchange.exchangeDocument(value); }
