// The root entry's profile of the shared `./exchange` implementation (see `exchange/profile.ts`).
// Not exported from the package.
import type { CodecProfile } from './exchange/profile.js';
import { validateDocument } from './validation.js';

export const ROOT_PROFILE: CodecProfile = Object.freeze({ root: true, validateDocument });
