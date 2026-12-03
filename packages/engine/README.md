# @hivemagnus/canvas-word-engine

Canvas-based Word-style document editor engine: paginated page view, rich text,
tables, images, headers/footers, review traces and read-only mode, rendered on
`<canvas>`. A maintained MIT fork of
[Hufe921/canvas-editor](https://github.com/Hufe921/canvas-editor) with stable
serialized element identities, paragraph geometry and input/selection fixes
(see [UPSTREAM.md](UPSTREAM.md)).

Browser only. One self-contained ES module with no runtime dependencies (CSS
and web workers are inlined).

## Install

```bash
npm install @hivemagnus/canvas-word-engine
```

## Usage

```ts
import Editor, { EditorMode, ElementType, type IElement } from '@hivemagnus/canvas-word-engine';

// Paragraphs are runs of text followed by a '\n' paragraph mark. Give runs and marks
// IDs (and an externalId per run) when you need to address them later, for example
// for review comments anchored to {paragraphId, start, end}.
const main: IElement[] = [
  { type: ElementType.TEXT, id: 'run-1', externalId: 'run-1', value: 'The bridge ', extension: { paragraphId: 'p1' } },
  { type: ElementType.TEXT, id: 'run-2', externalId: 'run-2', value: 'creaked', bold: true, extension: { paragraphId: 'p1' } },
  { type: ElementType.TEXT, id: 'p1-mark', value: '\n', extension: { paragraphId: 'p1' } },
];

const container = document.querySelector<HTMLDivElement>('#editor')!;
const editor = new Editor(container, { header: [], main, footer: [] }, {
  mode: EditorMode.READONLY, // read-only page view
  historyMaxRecordCount: 0, // optional: disable native undo snapshots when you keep your own history
  imageSourceAllowed: (element) => element.value.startsWith('data:'), // optional image policy
});

// Serialize. IDs are kept only when asked for; runs sharing an externalId are coalesced.
const { data } = editor.command.getValue({ extraPickAttrs: ['id'] });
// Loading `data` into a new Editor and serializing again returns the same IDs.

editor.destroy();
```

### Identity and review anchors

- `getValue({ extraPickAttrs: ['id'] })` keeps element, table, row and cell IDs.
  Without it, IDs are stripped (as upstream does for clipboard data).
- Glyphs are expanded internally; serialization merges glyphs with the same
  `externalId` back into one run and keeps the first glyph's ID, so a run's ID is
  stable across serialize → load → serialize.
- `extension` is opaque application metadata carried through unchanged; use it
  for paragraph/run membership.
- Paragraph marks stay separate elements, and a literal U+200B is ordinary text.
- `command.getRuntimeElementList()` returns a clone of the expanded runtime list
  (to map a selection back to run IDs and offsets);
  `command.executeSetExternalElementBindings([...])` binds freshly typed glyph
  spans to external runs without touching content or history.

### Paragraph layout

Elements accept an optional `paragraphLayout` (`before`, `after`, `indent`,
`firstLineIndent`, `keepWithNext`, `pageBreakBefore`) and `paragraphBreak: false`
for soft line breaks.

Version 1.1.0 also includes the preserved atomic binding/selection, exact nested
range restoration, mixed-direction story table, explicit line-height, table
padding/row-keep and paragraph-flow APIs. See [UPSTREAM.md](UPSTREAM.md) for exact
contribution heads, capability limits and validation. The original
`executeSetExternalElementBindings` and `paragraphLayout` contracts remain available.
Diagnostic fixtures may import `./testing` (`Draw`, `Previewer`,
`HyperlinkParticle`, `mergeOption`, `EDITOR_CLIPBOARD`, and the `IRow` and
`IElementPosition` types) to exercise the installed bundle; it takes the hooks
from the main bundle, so they share one module instance. Since 2.0.0 the main
entry no longer exports them, except `EDITOR_CLIPBOARD`, which is part of the
editor's public API.

### Screen readers

Canvas text is invisible to assistive technology. Pass
`accessibility: { disabled: false, textMirror: true }` to keep an off-screen
`role="document"` copy of the main text (headings, paragraphs, lists and table
text) that follows edits and marks the caret's paragraph with
`aria-current="true"`. Selection and input announcements need only
`disabled: false`. Header, footer and editing through the mirror are not
covered.

### Iframe blocks

Iframe blocks are sandboxed with `allow-scripts` only, in the editor, in print
copies and in `getHTML`/clipboard output: their script runs in an opaque
origin and cannot reach the host page, its storage or cookies.

The sandbox tokens come from the host, not the document: `iframeSandbox` lists
the tokens iframe blocks may use (default `['allow-scripts']`; `[]` is the
strictest sandbox), and a document's `iframeBlock.sandbox` can only narrow that
list. A document that lists `allow-top-navigation`, `allow-popups`,
`allow-forms` or any other token the host did not list still loads; the extra
tokens are dropped. Hosts whose embeds need more add the tokens, for example
`iframeSandbox: ['allow-scripts', 'allow-forms', 'allow-popups']`.
`allow-scripts` is never combined with `allow-same-origin`, whatever either
list says. Hosts whose documents are all trusted can restore the previous
`allow-scripts allow-same-origin` sandbox with
`unsafeIframeAllowSameOrigin: true`; document content then runs with the
host's origin and document sandbox lists are used as given.

The frame's `allow` attribute (Permissions Policy) comes from the host, not the
document: `iframeAllow` lists the features iframe blocks may use (default
`['fullscreen']`; `[]` delegates none), and a document's `iframeBlock.allow`
can only narrow that list. A document that asks for `camera`, `microphone` or
`geolocation` gets nothing unless the host lists the feature, for example
`iframeAllow: ['fullscreen', 'camera']`. Print copies delegate no features.

For documents from untrusted authors, `blockEmbedDisabled: true` loads no
iframe or video block at all: no frame or video element is created in the
editor, in print output or in `getHTML`/clipboard output, and nothing is
fetched from their sources. The blocks keep their place (an empty box marked
`data-embed-disabled`) and stay in the document data. The option is read when
the editor is created and is off by default.

### Bundles

`dist/canvas-word-engine.js` is the readable bundle (`.`). The same module is
also published minified, with a source map, as
`@hivemagnus/canvas-word-engine/min` (`dist/canvas-word-engine.min.js`), for
pages that load the engine directly instead of through a bundler. Both are
recorded with their SHA-256 in `dist/build-manifest.json`.

The rest of the API (commands, events, options, plugins) is upstream
canvas-editor's; see its [documentation](https://hufe.club/canvas-editor-docs/).

## License

MIT. Upstream copyright is retained in [LICENSE](LICENSE); embedded build
helper notices are in [NOTICES.md](NOTICES.md).

Since 1.2.0 the engine also preserves the generic section-layout candidate,
including continuous columns, page-owned stories/fields, paragraph boxes and
section table flow. See [UPSTREAM.md](UPSTREAM.md).
