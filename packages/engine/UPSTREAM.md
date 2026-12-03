# Upstream and fork lineage

`@hivemagnus/canvas-word-engine` is a maintained MIT fork of
[Hufe921/canvas-editor](https://github.com/Hufe921/canvas-editor), the
canvas-based rich-text editor with Word-style page layout. The upstream MIT
license and copyright are retained in [LICENSE](LICENSE).

| | |
| --- | --- |
| Upstream repository | <https://github.com/Hufe921/canvas-editor> |
| Upstream source pin | commit `948e6ac583f63efc48403e2a63a32456ee9c274c`, plus the six exact contribution heads listed below |
| Closest published upstream | `@hufe921/canvas-editor` 1.0.5, base commit `f8435acb98badcc831174055e9001d42fe51bb0f` |
| Original fork base | 1.0.4, commit `9af964c2f920da1fcc7d541fae4ab781fcd3bf02` |
| Current source candidate | 2.0.0 |

The scheduled `Upstream watch` workflow (`scripts/check-upstream.mjs`) compares
these pins with upstream every week and keeps an issue open while upstream has
moved. Keep the table rows above in this format; `scripts/test-upstream-watch.mjs`
parses them.

The source pin includes merged PR 1492, which is not yet verified in a published
upstream package. The complete runtime source delta from the 1.0.4 base is
integrated, including incremental row computation, per-control background
properties, disabled-history allocation, caret toggles, the selection
anchor/table-crossing/scroll fixes of issue 1489 and opt-in table identities.

The runtime has no third-party package dependencies. Build tooling (TypeScript,
Vite/Rolldown, Vitest) is development-only; see [NOTICES.md](NOTICES.md) for the
two build helpers embedded in the bundle. Upstream source keeps its original
formatting (including its Chinese comments).

## Preserved contributions (1.1.0)

The following contributions were closed without merging when their source fork
was deleted. This package ports their final submitted changes and regression
fixtures; it does not claim that the contributions were accepted upstream.

| PR | Final submitted commit | Retained behavior |
| --- | --- | --- |
| [1495](https://github.com/Hufe921/canvas-editor/pull/1495) | `6d7d1e2f0cf3690547fd57e191e36c805f325b63` | Atomic external bindings, atomic replacement and exact Unicode selection |
| [1496](https://github.com/Hufe921/canvas-editor/pull/1496) | `03a8142224596b4aadb11159a5ae9120a2f075e2` | Validated nested range restoration and element rectangles |
| [1505](https://github.com/Hufe921/canvas-editor/pull/1505) | `3674cc71f402998ba7fe73553092de61d843532e` | Header/footer table geometry across portrait and landscape pages |
| [1506](https://github.com/Hufe921/canvas-editor/pull/1506) | `a6a27023ce69d5a73aa0cb7ea05d08b991e24dad` | Explicit paragraph line heights, leading paragraphs and column geometry |
| [1508](https://github.com/Hufe921/canvas-editor/pull/1508) | `f96d3d58d942ecb825dba6031cbcbe8fb3c85296` | Cell padding, kept table rows, continuation sizing and bounded resizing |
| [1509](https://github.com/Hufe921/canvas-editor/pull/1509) | `580a705ed3d6eda071203350d2aae6fcd5bf0831` | Opt-in paragraph keeps, widow control and explicit paragraph page breaks |

PR 1508 includes PR 1506; PR 1509 includes both. Their changes are integrated once.
The shared upstream layout engine and optional SVG backend are retained. Existing
identity, image-source, literal zero-width-space, touch, caret and paragraph-layout
patches remain supported. The earlier glyph-ID binding command is retained as
`executeSetExternalElementBindings`; the new ownership-path API is
`setExternalElementBindings`. Legacy paragraph metadata maps to the common row
computation without changing serialized document properties. Selection rectangles
exclude its trailing paragraph spacing.

Validation lives in `test/upstream/`, the existing fork tests and
`test/browser/contributions.test.ts`. The browser suite runs the retained
paragraph, table and flow probes on Canvas and SVG at their specified zooms.
The upstream spellcheck demo is outside the runtime package; object identity
regressions use the existing assertions adapted for persistent glyph IDs.
Native device, actual screen-reader and application release acceptance remain
separate from these package checks.

The `./testing` export (`dist/testing.js`) takes the diagnostic hooks from the
main runtime bundle's internal `__canvasWordTesting` binding (`src/bundle.ts`, not
in the public types), so fixtures share its module instance. Since 2.0.0 the main
entry no longer re-exports `Draw`, `Previewer`, `HyperlinkParticle`, `mergeOption`,
`IRow` or `IElementPosition`. A minified build with a
source map (`./min`) is published beside the readable bundle.
Applications use the main entry; integration fixtures can exercise the installed
package without reaching into a second source checkout.

## Section-layout source candidate (1.2.0)

The shared source also retains the generic section-layout candidate from
original development commit `1a156d313cc9965418431c84078537fc0a8c93bb`: continuous
column sections, page-owned stories and PAGE fields, section table flow,
paragraph borders/boxes and collapsed spacing, hard line breaks, native scalar
indent alignment, terminal cell paragraphs and section-leading space. It keeps
the existing root paragraph metadata and glyph binding command compatible.
Terminal cell validation uses the shared internal paragraph marker and rejects
authored literal zero-width-space text as nonempty. The nested-table regression
in `test/upstream/core/layout/ParagraphBox.test.ts` covers both cases.
This work was not submitted upstream; no upstream acceptance is claimed.

The retained source tests include `continuousSections`, `moduleSections`,
`nativeIndentAlignment` and `ParagraphBox`. The shared suite covers these
alongside the six submitted PRs and the earlier compatibility patches. Tests
use this fork's NUL sentinel while literal zero-width spaces remain authored
text. Deferred visibility callbacks also stop after destruction or DOM teardown.
Actual illustrated-document, device and screen-reader acceptance remains an
application concern; capability negotiation must not be treated as certification.

## Fork changes

Each entry lists the change, its test coverage in this repository, and its
upstream status. Patches keep the original 1.0.4 development base noted above
unless stated otherwise. Several were developed against native-browser
fixtures (Chromium and WebKit) that are not part of this repository; the unit
tests under `src/__tests__/` and `test/` plus the headless render smoke test
cover them here.

### 1. Serialized object identity

Element, table row and cell IDs are retained only when the caller requests
`getValue({ extraPickAttrs: ['id'] })`. Default serialization and internal
clipboard data strip them, so pasted objects receive fresh identities. Extra
cell attributes cannot overwrite the recursively serialized `value`.
Adopted from merged upstream [PR 1492](https://github.com/Hufe921/canvas-editor/pull/1492)
with its ten regression cases adapted for glyph identities
(`src/__tests__/stable-object-identities.test.ts`).

### 2. Identity before history

Persistent element IDs are assigned during expansion and insertion, before
history captures them, so new runs and paragraph fragments have deterministic
identities. IDs are excluded from input's style-copy attributes. Covered by
`test/unit/serialization-identity.test.ts` and the browser smoke test.
Upstream status: not submitted.

### 3. Unicode search boundaries

Search maps UTF-16 and case-fold expansion offsets to grapheme elements,
rejects partial grapheme matches, preserves text after the final table and
uses the cursor-before-selection range convention. Upstream status: not
submitted.

### 4. Disable native history allocation

`historyMaxRecordCount: 0` opts out of cloning body/header/footer elements for
native undo snapshots, for callers that keep their own operation journal.
Positive counts keep upstream behavior; content-change events still fire.
Upstream status: merged October 7, 2026 in
[PR 1488](https://github.com/Hufe921/canvas-editor/pull/1488).

### 5. Coalesce externally owned glyph runs

During serialization, differing runtime glyph IDs do not prevent merging
fragments with the same non-empty `externalId`. The first glyph ID is retained;
distinct external IDs, styles, traces and extension metadata stay separate, and
unbound explicit IDs keep their separation. This avoids exporting one record per
character when external IDs represent text runs
(`src/__tests__/external-run-serialization.test.ts`). Upstream status: not
submitted.

### 6. Expanded runtime query for selection

Exposes a cloned current-container element list for computing transient render
ranges from external identities. The query mutates no editor state. Upstream
status: not submitted.

### 7. Focus input within pointer activation

An editable canvas click focuses the input agent synchronously on every
platform, so the first typed characters after a click are not dropped and touch
keyboards activate inside a trusted event. Upstream status: not submitted.

### 8. Compact snapshots and reused font metrics

Shallow element records are coalesced before cloning the serialized snapshot;
table row/cell arrays are copied first so runtime topology is untouched. Basis
glyph metrics are reused per computed CSS font
(`src/__tests__/font-metrics-cache.test.ts`). Upstream status: not submitted.

### 9. Stable external bindings, native focus and touch selection

An application-neutral command binds freshly created glyph spans to external
run metadata without resetting content or adding native history. All spans are
validated before any is mutated, including table cells and grapheme-relative
offsets. Explicit focus commands focus the input agent synchronously. An opt-in
touch selection command captures pointer drags on the canvas without replacing
normal page scrolling. Upstream status: not submitted.

### 10. Visual image fitting preserves serialized dimensions

Oversized inline images are fitted through row metrics instead of mutating
their stored width and height during layout; explicit resizing still changes
dimensions. Upstream status: not submitted.

### 11. Literal zero-width space preservation

U+0000 is the transient paragraph sentinel instead of U+200B, so legitimate
zero-width spaces keep their exact content and UTF-16 offsets. Serialization
translates only the sentinel to a newline; text metrics treat it as zero-width
and drawing never paints it (`src/__tests__/external-run-serialization.test.ts`,
`test/unit/serialization-identity.test.ts`). Upstream status: not submitted.

### 12. Hyperlink navigation safety and visual defaults

Popup anchors and native open actions reject active protocols and
control-character obfuscation; HTTP(S), `mailto:` and relative navigation open
with opener/referrer protection. Hyperlink painting resolves inherited color and
underline without mutating stored formatting
(`src/__tests__/hyperlink-safety.test.ts`). Upstream status: not submitted.

### 13. Visible selection controls formatting toggles

Bold, italic, underline and strikeout toggles ignore internal paragraph
sentinels when deciding the toggle state over a selection
(`src/__tests__/formatting-selection.test.ts`). Upstream status: not submitted.

### 14. Paragraph geometry and pagination

Optional paragraph layout/group metadata (`paragraphLayout`) and soft line
breaks: left/first-line insets are computed during the existing glyph layout
pass; before/after spacing, collapsed adjacent margins, explicit page breaks and
keep-with-next are honored in body, table cells, header and footer
(`src/__tests__/paragraph-layout.test.ts`). No second layout pass is added.
Upstream status: not submitted.

### 15. Application-controlled image loading

An optional image-source predicate is checked before document image, drag
image, resizer and preview construction, including cached and history-restored
images. Restricted HTML paste parses in an inert template and removes
active/resource-bearing markup. Denied images render a placeholder without
fetching their source. Runtime predicates are never serialized
(`src/__tests__/image-source.test.ts`). Upstream status: not submitted.

### 16. Toggle the effective caret formatting

At a collapsed caret, explicit pending insertion formatting takes precedence
over the preceding glyph, so toggling bold/italic/underline/strikeout off and on
restores the insertion style. Upstream status: merged October 7, 2026 in
[PR 1487](https://github.com/Hufe921/canvas-editor/pull/1487); the inherited
hyperlink underline rule remains local.

### 17. Keyboardless edit intentions and soft Enter

Cancelable `beforeinput` deletion and paragraph/line-break intentions are
handled through the existing keyboard handlers, for software keyboards that send
no meaningful keydown. Shift+Enter inserts a soft break and keeps the heading or
list container. See the
[Input Events specification](https://www.w3.org/TR/input-events-2/).
Upstream status: not submitted.

### 18. Touch selection cancellation preserves content

Pointer cancellation, lost capture and disabling touch selection restore the
initial range without applying a drop. Live composition fences touch selection.
Upstream status: not submitted.

### 19. Cursor visibility respects the visual viewport

Cursor scrolling bounds intersect the visual viewport, so the caret stays
visible when a software keyboard shrinks it. Upstream status: not submitted.

### 20. Deferred cursor focus respects later user navigation

A deferred focus request is dropped when focus has moved elsewhere (for example
to a toolbar) or the editor was destroyed in the meantime. Upstream status: not
submitted.

### 21. Sanitized HTML paste and `setHTML` (1.2.1)

Pasted and `setHTML` markup is always parsed in an inert `<template>` before it
is connected to the document, whatever the options. Script-bearing and
active-content elements, inline event handlers, `srcdoc`/`formaction` and
attributes carrying `javascript:`-style or HTML `data:` URLs are removed first.
The image-source predicate still decides only whether image sources stay live
(`src/__tests__/clipboard-html-sanitize.test.ts`). Upstream status: not
submitted.

### 22. Off-screen text mirror for screen readers (1.3.0)

With `accessibility: { disabled: false, textMirror: true }` the existing
off-screen accessibility region also holds a `role="document"` copy of the
main text: headings as `h1`-`h6`, paragraphs, ordered and unordered lists, and
table cell text. It is rebuilt shortly after each content change, and the block
holding the caret carries `aria-current="true"`. Blank lines are not mirrored.
The option is off by default (`test/browser/render.test.ts`). Upstream status:
not submitted.

### 23. HTML import never reparses sanitized markup (1.2.2)

Sanitized markup is converted from its nodes: headings, list items and table
cells recurse with copies of their child nodes (`replaceHTMLElementTag` copies
nodes too), never by assigning their serialized HTML to a live element, which
could rebuild handlers the sanitizer removed. The sanitizer also drops SVG,
MathML, `template` and raw-text elements (`xmp`, `noembed`, `noframes`,
`plaintext`) and repeats until its output is stable under an inert
serialize-and-parse round, returning nothing for markup that never settles.
`createDomFromElementList` and the clipboard fallback no longer parse HTML
strings in the live document either
(`src/__tests__/clipboard-html-reparse.test.ts`,
`test/browser/clipboard-reparse.test.ts`). Upstream status: not submitted.

### 24. Iframe blocks run in an opaque origin (2.0.0)

`IFrameBlock.sandbox` defaults to `allow-scripts` instead of
`allow-scripts allow-same-origin`, which let `srcdoc` and same-origin content
from document data script the host page. `resolveIframeSandbox`
(`src/editor/utils/iframeSandbox.ts`) applies the policy in the editor, the
print copy (previously unsandboxed) and `createDomFromElementList`: document
lists cannot combine `allow-scripts` with `allow-same-origin`, malformed lists
fall back to the default, and an empty list keeps an empty `sandbox`
attribute. The print load script posts to its parent so the wait crosses the
sandbox, and each frame is given up after 10 seconds. Redefining the frame's
window is skipped when it is cross-origin. The `unsafeIframeAllowSameOrigin`
option restores the old behaviour
(`src/__tests__/iframe-sandbox.test.ts`, `test/browser/iframe-sandbox.test.ts`).
Upstream status: not submitted.

### 25. Host-controlled iframe permissions policy (2.0.0)

The iframe `allow` attribute was built as `[allow || ['fullscreen']].join(' ')`
from document data, which joined the list with commas (not the Permissions
Policy `;` separator) and let a document delegate any feature, such as camera,
microphone or geolocation. `resolveIframeAllow`
(`src/editor/utils/iframeSandbox.ts`) now takes the features from the new
`iframeAllow` option (default `['fullscreen']`); a document's
`iframeBlock.allow` can only narrow it, malformed entries are dropped, and the
attribute is serialized as `feature1; feature2` (omitted when empty) in the
editor and in `createDomFromElementList`
(`src/__tests__/iframe-allow.test.ts`, `test/browser/iframe-sandbox.test.ts`).
Upstream status: not submitted.

### 25. HTML import keeps nothing live that it did not check (unreleased)

The conversion measures sanitized nodes in the live document, so three gaps
that chained into script execution are closed. A `form` replaces its own
members with controls named after them (`<input name="attributes">` hid every
attribute of the form from the sanitizer), so each form becomes a plain `div`
with the same children before anything is checked, and the sanitizer reads
attributes through `Element.prototype`. The measured nodes are detached in a
`finally`, whatever the conversion throws. `replaceHTMLElementTag` drops
attribute names that the HTML parser accepts and `setAttribute` refuses (such
as `=a`) instead of throwing
(`src/__tests__/clipboard-html-live-attach.test.ts`,
`test/browser/clipboard-live-attach.test.ts`). Upstream status: not submitted.

### 26. Exported links carry only targets the editor would open (unreleased)

`createDomFromElementList` (`getHTML` and the clipboard copy) wrote a
hyperlink's stored `url` into `href` unchecked, so a document could export a
`javascript:` or HTML `data:` link that runs wherever the markup is rendered.
The target now passes the same `safeHyperlink` check as the editor's own link
actions: HTTP(S), `mailto:` and relative targets are written exactly as
stored, any other target is left out and the link text stays
(`src/__tests__/hyperlink-export.test.ts`,
`test/browser/untrusted-content.test.ts`). Upstream status: not submitted.

### 27. Host-controlled iframe sandbox tokens and an embed switch (unreleased)

A document's `iframeBlock.sandbox` list was used as given apart from the
`allow-scripts` + `allow-same-origin` pair, so a document could give its frame
`allow-top-navigation` and move the viewer's tab, or open popups and submit
forms. `resolveIframeSandbox` (`src/editor/utils/iframeSandbox.ts`) now takes
the tokens from the new `iframeSandbox` option (default `['allow-scripts']`),
the same design as `iframeAllow`: a document's list can only narrow it, tokens
outside it are dropped rather than rejected, a malformed host list falls back
to the default, and the pair above is still never combined. The editor, the
print copy and `createDomFromElementList` share the function.
`unsafeIframeAllowSameOrigin` keeps its previous meaning. The new
`blockEmbedDisabled` option (default `false`) creates no iframe or video
element for block elements in the editor, print output or exported HTML and
fetches nothing from their sources; the blocks keep their place and data
(`src/__tests__/iframe-sandbox.test.ts`, `test/browser/iframe-sandbox.test.ts`).
Upstream status: not submitted.

### 28. Bounded HTML import of nested tables, lists and headings (unreleased)

The table conversion read every `tr`, `th` and `td` below a table, including
those of nested tables, and converted each cell again in its own measuring
pass, so the work grew exponentially with nesting depth: a few dozen nested
tables in pasted or `setHTML` markup froze the tab. A table now reads only its
own rows (`rows`), cells (`cells`) and columns, and a nested table is
converted once, with the cell that holds it (it used to appear twice, as
extra rows of the outer table and inside the cell). Two limits bound the rest:
tables, lists and headings nested more than 32 deep keep their text and lose
their structure, and markup with more than 200,000 elements is imported as
its text, one line per block, without being measured
(`src/__tests__/clipboard-html-nesting.test.ts`,
`test/browser/untrusted-content.test.ts`). Upstream status: not submitted.

### 29. The stored copy fragment is read as untrusted data (unreleased)

A copy also stores its elements under the `EDITOR_CLIPBOARD` key in
`localStorage`, so a paste in another tab of the same origin keeps their
structure; that upstream feature is kept. Anything on the origin can write the
key, and the paste handlers used the parsed value as an element list without
looking at it: a value that was not JSON threw inside the paste handler and
blocked pasting until the key was removed, and other values were inserted as
elements. `getClipboardData` now returns a fragment only when it is a text
and a list of elements (string values, well-formed `valueList`, control
values and table rows and cells, at most 64 levels deep) and drops
`__proto__` keys; any other value is removed and the paste continues with
the system clipboard. Reads and writes tolerate unavailable or full storage,
and a copy that cannot be stored clears the older fragment
(`src/__tests__/clipboard-fragment.test.ts`,
`test/browser/untrusted-content.test.ts`). Upstream status: not submitted.

### 30. Saving an image follows only file sources (unreleased)

`executeSaveAsImageElement` and the previewer's download button click an
anchor whose `href` is the image element's stored value. A browser runs a
`javascript:` URL in the page when such an anchor is clicked, with or without
the `download` attribute, so an image whose source was a script URL ran it
when the user saved the image. `downloadFile` now follows only HTTP(S), blob
and `data:image/` sources and relative sources that resolve to them; anything
else does nothing (`src/__tests__/image-download.test.ts`,
`test/browser/untrusted-content.test.ts`). Upstream status: not submitted.

### Packaging changes in this repository (1.0.0)

- Published as an ES module bundle (`dist/canvas-word-engine.js`, CSS and
  workers inlined) with declarations in `dist/types` and an `exports` map.
- Declarations are post-processed (`scripts/finalize-types.mjs`) to drop the
  stylesheet side-effect import and add explicit `.js` extensions, so they
  type-check under `NodeNext` without `skipLibCheck`.
- The one `@/` path-alias import was replaced with a relative import.

## Maintenance policy

Upgrade only to an exact upstream commit after serialization, Unicode, table
identity, review, touch and performance regressions pass. Keep patches small and
propose generic changes upstream once their fixtures pass. Review upstream
monthly; security advisories trigger immediate review.

## Layout target hardening (1.2.0)

Layout requires owned array entries and refuses prototype objects before writing computed
metrics, while preserving the element identity needed by incremental layout. Regression tests
exercise inherited entries, built-in prototype targets and ordinary record identity. This fork
change has not been submitted upstream.
