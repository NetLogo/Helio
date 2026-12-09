import { createHash } from 'node:crypto';
import { describe, it, expect } from 'vitest';

import { generateObjectKey, parseObjectKey } from '#src/modules/file/domain/object-key.ts';

const hash = createHash('sha256').update('bundle').digest('hex');

describe('parseObjectKey', () => {
  it('inverts generateObjectKey', () => {
    expect(parseObjectKey(generateObjectKey(hash))).toBe(hash);
  });

  it.each([
    'objects/sha256/',
    `objects/sha256/${hash.toUpperCase()}`,
    `objects/sha256/${hash}/extra`,
    `objects/sha256/${hash.slice(1)}`,
    `objects/md5/${hash}`,
    `public/objects/sha256/${hash}`,
    'packages/nw-ext/1.0.0/bundle.zip',
  ])('refuses %s, which generateObjectKey never produces', (key) => {
    expect(parseObjectKey(key)).toBeNull();
  });
});
