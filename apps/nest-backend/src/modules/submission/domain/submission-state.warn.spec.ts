import { describe, it, expect } from 'vitest';

import { submissionTransitions } from '#src/modules/submission/domain/submission-state.ts';

describe('submission transition table', () => {
  it('keeps the transitions workers, mail and the frontend switch on', () => {
    expect(submissionTransitions).toEqual({
      pending: [],
      processing: ['pending', 'processing'],
      in_review: ['processing'],
      failed: ['processing'],
      error: ['pending', 'processing'],
      approved: ['in_review'],
      rejected: ['in_review'],
      canceled: ['pending', 'processing', 'in_review'],
    });
  });
});
