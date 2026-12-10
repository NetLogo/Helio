import { createHash } from 'node:crypto';
import { ID_LENGTH } from '#src/shared/utils/id.ts';

const SEED_NAMESPACE = 'nest:seed';
const NANOID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

/**
 * Deterministic, NanoID-shaped id derived from a stable natural key, so every record is upserted by id and the seed
 * can run again. `byte & 63` maps each digest byte into the 64-character alphabet without modulo bias.
 */
export function seedId(...parts: Array<string | number>): string {
  const name = `${SEED_NAMESPACE}:${parts.join(':')}`;
  const bytes = createHash('sha256').update(name).digest().subarray(0, ID_LENGTH);

  let id = '';
  for (const byte of bytes) {
    id += NANOID_ALPHABET[byte & 63];
  }
  return id;
}

/** Deterministic PRNG (mulberry32) seeded from a string, so generated data is the same on every run. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
