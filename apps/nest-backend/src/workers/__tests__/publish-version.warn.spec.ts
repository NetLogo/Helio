import { describe, it, expectTypeOf } from 'vitest';

import type { PublishVersionJob } from '#src/modules/package/domain/package.types.ts';

describe('publish version job', () => {
  it('keeps the shape queued jobs were sent with', () => {
    expectTypeOf<PublishVersionJob>().toEqualTypeOf<{ versionId: string }>();
  });
});
