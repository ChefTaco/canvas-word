// The root entry's 1.x schema. Its review-graph and identity checks are the shared
// `./exchange` implementation (`checkDocumentGraph`), run with the root model's rules.
import { z } from 'zod';
import { MAX_DOCUMENT_BYTES, type WordDocument } from './model.js';
import { checkDocumentGraph, codecDocumentCheck, requireDocumentSize } from './exchange/validation.js';
const identifier = z.string().min(1).max(128).regex(/^[a-zA-Z0-9_.:-]+$/);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const textStyle = z.object({
  characterStyleId:identifier.optional(),
  font: z.string().min(1).max(100).optional(), size: z.number().min(6).max(144).optional(),
  bold: z.boolean().optional(), italic: z.boolean().optional(), underline: z.boolean().optional(), strikeout: z.boolean().optional(),
  color: color.optional(), highlight: color.optional(), hyperlink: z.string().max(2048).url().refine((value) => /^https?:\/\//i.test(value), 'Only HTTP(S) hyperlinks are supported').optional(),
}).strict();
const paragraphStyle = z.object({ name: z.string().max(100).optional(), alignment: z.enum(['left', 'center', 'right', 'justify']).optional(), lineSpacing: z.number().min(0.5).max(5).optional(), before: z.number().min(0).max(500).optional(), after: z.number().min(0).max(500).optional(), indent: z.number().min(0).max(500).optional(), firstLineIndent: z.number().min(-500).max(500).optional(), keepWithNext: z.boolean().optional(), pageBreakBefore: z.boolean().optional(), heading: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]).optional(), list: z.enum(['bullet', 'number']).optional() }).strict();
const inlineImage = z.object({ assetId: z.number().int().positive(), sha256: z.string().regex(/^[a-f0-9]{64}$/), alt: z.string().max(2000), width: z.number().positive().max(16384), height: z.number().positive().max(16384) }).strict();
const paragraph = z.object({
  type: z.literal('paragraph'), id: identifier, changeId: identifier.optional(), boundaryChangeId: identifier.optional(),
  style: paragraphStyle,
  runs: z.array(z.object({ id: identifier, text: z.string().max(MAX_DOCUMENT_BYTES), style: textStyle, changeId: identifier.optional(), inlineImage: inlineImage.optional() }).strict()).min(1).max(20000),
}).strict();
/** @deprecated The root entry's 1.x model is removed in 2.0; use `documentSchema` from `@hivemagnus/canvas-word-codec/exchange`. */
export const documentSchema = z.object({
  schemaVersion: z.literal(1),
  blocks: z.array(z.discriminatedUnion('type', [paragraph,
    z.object({ type: z.literal('image'), id: identifier, assetId: z.number().int().positive(), sha256: z.string().regex(/^[a-f0-9]{64}$/), alt: z.string().max(2000), width: z.number().positive().max(16384), height: z.number().positive().max(16384) }).strict(),
    z.object({ type: z.literal('table'), id: identifier, widths: z.array(z.number().positive().max(2000)).min(1).max(100), rows: z.array(z.object({ id: identifier, cells: z.array(z.object({ id: identifier, paragraphs: z.array(paragraph).min(1).max(1000) }).strict()).min(1).max(100) }).strict()).min(1).max(100) }).strict(),
    z.object({ type: z.literal('pageBreak'), id: identifier }).strict(),
  ])).max(20000),
  changes: z.array(z.object({ id: identifier, kind: z.enum(['insertion', 'deletion', 'format', 'paragraphInsertion', 'paragraphDeletion', 'paragraphFormat', 'paragraphSplit', 'paragraphJoin']), authorId: z.number().int().nonnegative().optional(), authorName: z.string().max(200), createdAt: z.string().datetime(), status: z.enum(['pending', 'accepted', 'rejected']), origin: z.string().max(200).optional(), importedAuthor: z.string().max(200).optional(), targetRunIds: z.array(identifier).max(20000), targetBlockIds: z.array(identifier).max(20000).optional(), beforeStyle: textStyle.optional(), afterStyle: textStyle.optional(), beforeParagraphStyle: paragraphStyle.optional(), afterParagraphStyle: paragraphStyle.optional() }).strict()).max(10000),
  comments: z.array(z.object({ id: identifier, authorId: z.number().int().nonnegative().optional(), authorName: z.string().max(200), createdAt: z.string().datetime(), text: z.string().max(10000), anchors: z.array(z.object({ blockId: identifier, runId: identifier, start: z.number().int().nonnegative(), end: z.number().int().nonnegative(), sourceText: z.string().max(20000) }).strict()).min(1).max(1000), resolved: z.boolean(), importedAuthor: z.string().max(200).optional() }).strict()).max(10000),
  layout: z.object({ preset: z.string().max(200).optional(), width: z.number().min(100).max(2000), height: z.number().min(100).max(3000), margins: z.tuple([z.number().nonnegative(), z.number().nonnegative(), z.number().nonnegative(), z.number().nonnegative()]), font: z.string().min(1).max(100), fontSize: z.number().min(6).max(144), pageNumbers: z.boolean(), header: z.array(paragraph).max(100), footer: z.array(paragraph).max(100) }).strict(),
}).strict();
/**
 * @deprecated The root entry's 1.x model is removed in 2.0; use `validateDocument` from
 * `@hivemagnus/canvas-word-codec/exchange`, which also requires matching links and exact
 * snapshots for run revisions and rejects review of images.
 */
export function validateDocument(raw: unknown): WordDocument {
  return codecDocumentCheck(() => { requireDocumentSize(raw); return checkDocumentGraph(documentSchema.parse(raw), false); }) as WordDocument;
}
