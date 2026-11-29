// Public `./exchange` entry. Exports are listed explicitly so the shared implementation's
// internal (`@internal`) helpers for the root projection stay private.
export {
  MAX_DOCUMENT_BYTES, defaultLayout, paragraphsOf, cellBlocks, allBlocks, visibleParagraph, paragraphStyle,
  paragraphBoundaryVisible, paragraphGroups, visibleRun, runStyle, logicalParagraphs, exchangeDocument,
} from './model.js'
export type {
  DocumentView, TextStyle, ParagraphStyle, WordBorder, WordBorders, TablePresentation, CellPresentation, DocumentCell,
  DocumentRun, DocumentNote, DocumentNoteParagraph, DocumentParagraph, DocumentImage, DocumentTable, DocumentBreak,
  DocumentBlock, DocumentAnchor, DocumentChange, DocumentComment, DocumentLayout, WordDocument,
} from './model.js'
export * from './errors.js'
export { exportDocx, noteSeparators, noteSettings } from './export.js'
export type { ExportMode, DocxAsset } from './export.js'
export { importDocx, UNSUPPORTED_WORD_FEATURES } from './import.js'
export type { DocxIncomingAsset, DocxSection, DocxImportOptions, DocxConversion } from './import.js'
export * from './packageValidation.js'
export * from './zipArchive.js'
export const CODEC_VERSION='1.3.0'
export { exportDocxSections } from './sections.js'
export type { WordPackageInput } from './sections.js'

export { namespaceDocument, composeWordStories } from './stories.js'
export type { WordStories } from './stories.js'
export { validateStyles, importedStyleId } from './styles.js'
export type { WordStyleDefinition, WordStyleDefinitions } from './styles.js'
export * from './fonts.js'

export { documentSchema } from './validation.js'

export { validateDocument } from './validation.js'
export { themeColorTransform } from './theme.js'
export * from './measure.js'
