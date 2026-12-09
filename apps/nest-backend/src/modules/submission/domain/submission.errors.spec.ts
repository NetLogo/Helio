import { describe, it, expect } from 'vitest';

import {
  SubmissionConflictError,
  SubmissionNotFoundError,
  ignoreConflict,
} from '#src/modules/submission/domain/submission.errors.ts';

describe('SubmissionConflictError', () => {
  it('is a 409 naming the submission and the target status', () => {
    const error = new SubmissionConflictError('sub-1', 'approved');

    expect(error.statusCode).toBe(409);
    expect(error.message).toBe('Submission sub-1 cannot move to approved');
    expect(error.metadata).toEqual({ submissionId: 'sub-1', to: 'approved' });
  });
});

describe('SubmissionNotFoundError', () => {
  it('is a 404 naming the submission', () => {
    const error = new SubmissionNotFoundError('sub-1');

    expect(error.statusCode).toBe(404);
    expect(error.metadata).toEqual({ submissionId: 'sub-1' });
  });
});

describe('ignoreConflict', () => {
  it('swallows a submission conflict', () => {
    expect(() => ignoreConflict(new SubmissionConflictError('sub-1', 'in_review'))).not.toThrow();
  });

  it('rethrows any other error unchanged', () => {
    const error = new Error('network down');

    expect(() => ignoreConflict(error)).toThrow(error);
  });

  it('rethrows a non error value', () => {
    expect(() => ignoreConflict('boom')).toThrow('boom');
  });
});
