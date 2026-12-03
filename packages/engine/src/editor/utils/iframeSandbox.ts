import { IIFrameBlock } from '../interface/Block'
import { IEditorOption } from '../interface/Editor'

// Scripts run in an opaque origin: no access to the host page, its storage or cookies.
export const DEFAULT_IFRAME_SANDBOX: readonly string[] = Object.freeze([
  'allow-scripts'
])

// The previous default. Together, these two tokens let same-origin content
// (`srcdoc`, same-origin URLs) script the host page, which removes the sandbox.
export const UNSAFE_LEGACY_IFRAME_SANDBOX: readonly string[] = Object.freeze([
  'allow-scripts',
  'allow-same-origin'
])

const SANDBOX_TOKEN = /^[a-z-]+$/

function sandboxTokenList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  return [
    ...new Set(
      value
        .filter((token): token is string => typeof token === 'string')
        .map(token => token.trim().toLowerCase())
        .filter(token => SANDBOX_TOKEN.test(token))
    )
  ]
}

/**
 * Returns the sandbox tokens for an iframe block. The host's `iframeSandbox`
 * option is the allowlist (`DEFAULT_IFRAME_SANDBOX` when unset or malformed);
 * a document's `iframeBlock.sandbox` can only narrow it, so a document cannot
 * give itself `allow-top-navigation`, `allow-popups` or any other token the
 * host did not list. Tokens outside the list are dropped, not rejected.
 * `allow-scripts` is never combined with `allow-same-origin`. Only
 * `unsafeIframeAllowSameOrigin` restores the previous behaviour: that pair by
 * default and document lists used as given.
 */
export function resolveIframeSandbox(
  options:
    | Pick<IEditorOption, 'unsafeIframeAllowSameOrigin' | 'iframeSandbox'>
    | undefined,
  iframeBlock?: Pick<IIFrameBlock, 'sandbox'> | null
): string[] {
  const requested = sandboxTokenList(iframeBlock?.sandbox)
  if (options?.unsafeIframeAllowSameOrigin === true) {
    return requested ?? [...UNSAFE_LEGACY_IFRAME_SANDBOX]
  }
  const permitted = sandboxTokenList(options?.iframeSandbox) ?? [
    ...DEFAULT_IFRAME_SANDBOX
  ]
  const tokens = requested
    ? requested.filter(token => permitted.includes(token))
    : permitted
  if (tokens.includes('allow-scripts')) {
    return tokens.filter(token => token !== 'allow-same-origin')
  }
  return tokens
}

// Permissions Policy features delegated to iframe blocks when the host sets no
// `iframeAllow`. Fullscreen only: no camera, microphone, geolocation or other
// powerful features.
export const DEFAULT_IFRAME_ALLOW: readonly string[] = Object.freeze([
  'fullscreen'
])

const PERMISSION_FEATURE = /^[a-z][a-z0-9-]*$/

function featureList(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null
  return [
    ...new Set(
      value
        .filter((feature): feature is string => typeof feature === 'string')
        .map(feature => feature.trim().toLowerCase())
        .filter(feature => PERMISSION_FEATURE.test(feature))
    )
  ]
}

/**
 * Returns the Permissions Policy features an iframe block may use. The host's
 * `iframeAllow` option is the allowlist (`DEFAULT_IFRAME_ALLOW` when unset or
 * malformed); a document's `iframeBlock.allow` can only narrow it.
 */
export function resolveIframeAllow(
  options: Pick<IEditorOption, 'iframeAllow'> | undefined,
  iframeBlock?: Pick<IIFrameBlock, 'allow'> | null
): string[] {
  const permitted = featureList(options?.iframeAllow) ?? [...DEFAULT_IFRAME_ALLOW]
  const requested = featureList(iframeBlock?.allow)
  if (!requested) return permitted
  return requested.filter(feature => permitted.includes(feature))
}

/**
 * Serializes features as an iframe `allow` attribute (`feature1; feature2`);
 * each feature uses the attribute's default allowlist, the frame's own origin.
 */
export function serializeIframeAllow(features: readonly string[]): string {
  return features.join('; ')
}

/** Sets or removes the `allow` attribute of an iframe block's frame. */
export function applyIframeAllow(
  iframe: HTMLIFrameElement,
  options: Pick<IEditorOption, 'iframeAllow'> | undefined,
  iframeBlock?: Pick<IIFrameBlock, 'allow'> | null
) {
  const allow = serializeIframeAllow(resolveIframeAllow(options, iframeBlock))
  if (allow) iframe.setAttribute('allow', allow)
  else iframe.removeAttribute('allow')
}
