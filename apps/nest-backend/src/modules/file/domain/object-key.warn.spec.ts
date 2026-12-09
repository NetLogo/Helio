import { describe, it, expect } from 'vitest';

import { generateObjectKey } from '#src/modules/file/domain/object-key.ts';

describe('object key layout', () => {
  it('keeps the layout every stored hash resolves through', () => {
    const hash = 'a'.repeat(64);

    expect(generateObjectKey(hash)).toBe(`objects/sha256/${hash}`);
  });
});
