import type { WordDocument } from './model.js'
import { validateDocument } from './validation.js'

/**
 * @internal Which public model a shared implementation serves. The `./exchange` entry is the
 * full model; the root entry is a projection of the same implementation onto its narrower 1.x
 * model (`root: true`), which reads, writes and validates only what that model represents and
 * keeps its established output. The root projection is removed in 2.0.
 */
export interface CodecProfile {
  readonly root: boolean
  readonly validateDocument: (raw: unknown) => WordDocument
}

/** @internal The `./exchange` entry's profile. */
export const EXCHANGE_PROFILE: CodecProfile = Object.freeze({ root: false, validateDocument })
