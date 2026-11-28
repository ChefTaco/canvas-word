// The root entry is a projection of the ./exchange implementation onto its 1.x model. This
// golden test proves that both entries still behave as the published 1.2.0 package did:
// every seeded document and synthetic DOCX package in test/fixtures/projection-corpus.ts is
// validated, exported (and the export re-imported) or imported through each entry, and a
// digest of the outcome (documents, losses, package parts, or the error) must match
// test/golden/codec-1.2.0.json.
//
// Every digest is the 1.2.0 outcome except the cases listed under `updated`: those changed on
// purpose (the reason names the fix in test/root-divergences.test.ts), and their digests are
// taken from this source when the file is regenerated. Regenerate it only from the published
// 1.2.0 package:
//   npm pack @hivemagnus/canvas-word-codec@1.2.0 && mkdir -p .golden-source && tar -xzf hivemagnus-canvas-word-codec-1.2.0.tgz -C .golden-source
//   CODEC_GOLDEN_FROM=.golden-source/package npx vitest run test/root-projection.test.ts
// (run in packages/codec; .golden-source sits inside the workspace so its dependencies resolve).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as root from '../src/index.js';
import * as exchange from '../src/exchange/index.js';
import { generatedCases, packageCases, type Case } from './fixtures/projection-corpus.js';

type Api = Record<string, (...args: unknown[]) => unknown>;
const goldenPath = new URL('./golden/codec-1.2.0.json', import.meta.url);
const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
/** Canonical JSON with the importer's random UUIDs numbered by first appearance. */
const canonical = (value: unknown) => {
  const ids = new Map<string, string>();
  return JSON.stringify(value, (_key, item) => item === undefined ? '$undefined' : item).replace(uuid, (match) => {
    if (!ids.has(match)) ids.set(match, `U${ids.size}`);
    return ids.get(match)!;
  });
};
/**
 * Intended changes since 1.2.0, applied to both sides so they cannot hide anything else (see
 * test/root-divergences.test.ts): the root export now marks landscape pages, and both
 * entries report the same source property-order message.
 */
const intended = (entry: 'root' | 'exchange', text: string) => (entry === 'root' ? text.replaceAll(' w:orient="landscape"', '') : text)
  .replaceAll('and Exported DOCX is rebuilt in canonical order', 'and codec output is rebuilt in canonical order');
const error = (caught: unknown) => {
  const value = caught as { name?: string; code?: string; status?: number; message?: string; details?: unknown };
  return { error: { name: value?.name, code: value?.code, status: value?.status, message: value?.message, details: value?.details } };
};

async function outcome(entry: 'root' | 'exchange', api: Api, { fn, args }: Case['call']): Promise<string> {
  let result: unknown;
  try {
    const value = await api[fn]!(...args);
    if (Buffer.isBuffer(value)) {
      // Compare part contents: ZIP entry timestamps differ between runs.
      const parts = [...await root.readDocumentPackage(value)].map(([name, content]) => [name, createHash('sha256').update(intended(entry, content.toString('latin1'))).digest('hex')]);
      let reimport: unknown;
      try { reimport = await api.importDocx!(value); } catch (caught) { reimport = error(caught); }
      result = { parts, reimport: canonical(reimport) };
    } else result = { value: canonical(value) };
  } catch (caught) { result = error(caught); }
  return createHash('sha256').update(intended(entry, canonical(result))).digest('hex').slice(0, 16);
}

async function cases(): Promise<Case[]> {
  const packages: Case[] = [];
  for (const [name, entries] of packageCases) packages.push({ id: `package-${name}`, call: { fn: 'importDocx', args: [await root.createZipBuffer(entries)] } });
  return [...generatedCases(150, false), ...generatedCases(150, true), ...packages];
}

type Digests = { ids: string[]; root: string[]; exchange: string[] };
type Golden = { cases: number; updated: Record<'root' | 'exchange', Record<string, string>>; root: string; exchange: string };
async function digests(apis: { root: Api; exchange: Api }): Promise<Digests> {
  const result: Digests = { ids: (await cases()).map((item) => item.id), root: [], exchange: [] };
  for (const entry of ['root', 'exchange'] as const) for (const item of await cases()) result[entry].push(await outcome(entry, apis[entry], item.call));
  return result;
}

describe('root projection over ./exchange', () => {
  it('matches the published 1.2.0 outcomes for every fixture, through both entries', async () => {
    const source = process.env.CODEC_GOLDEN_FROM;
    if (source) {
      const base = pathToFileURL(resolve(source, 'dist')).href;
      const golden = await digests({ root: await import(`${base}/index.js`), exchange: await import(`${base}/exchange/index.js`) });
      const { updated } = JSON.parse(readFileSync(goldenPath, 'utf8')) as Golden;
      const current = await digests({ root: root as unknown as Api, exchange: exchange as unknown as Api });
      for (const entry of ['root', 'exchange'] as const) for (const id of Object.keys(updated[entry])) {
        const index = golden.ids.indexOf(id); if (index < 0) throw new Error(`Unknown updated case ${id}`);
        golden[entry][index] = current[entry][index]!;
      }
      writeFileSync(goldenPath, JSON.stringify({ source: '@hivemagnus/canvas-word-codec@1.2.0', cases: golden.ids.length, updated, root: golden.root.join(' '), exchange: golden.exchange.join(' ') }, null, 1).replace(/\n {2,}/g, ' ') + '\n');
    }
    const golden = JSON.parse(readFileSync(goldenPath, 'utf8')) as Golden;
    const actual = await digests({ root: root as unknown as Api, exchange: exchange as unknown as Api });
    expect(actual.ids.length).toBe(golden.cases);
    const mismatches = (entry: 'root' | 'exchange') => { const expected = golden[entry].split(' '); return actual[entry].flatMap((digest, index) => digest === expected[index] ? [] : [actual.ids[index]]); };
    expect({ root: mismatches('root'), exchange: mismatches('exchange') }).toEqual({ root: [], exchange: [] });
  }, 300_000);
});
