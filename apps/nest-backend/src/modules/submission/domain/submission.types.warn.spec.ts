import { describe, it, expectTypeOf } from 'vitest';

import type { ProcessSubmissionJob } from '#src/modules/submission/domain/submission.types.ts';

describe('process submission job', () => {
  it('keeps the shape queued jobs were sent with', () => {
    expectTypeOf<ProcessSubmissionJob>().toEqualTypeOf<{ submissionId: string }>();
  });
});
