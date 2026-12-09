import { describe, it, expect } from 'vitest';

import { SubmissionStatus } from '#prisma/index';
import {
  canTransition,
  submissionTransitions,
} from '#src/modules/submission/domain/submission-state.ts';

const statuses = Object.values(SubmissionStatus);
const sources = new Set(Object.values(submissionTransitions).flat());

describe('submissionTransitions', () => {
  it('has every status as a key', () => {
    expect(Object.keys(submissionTransitions).sort()).toEqual([...statuses].sort());
  });

  it('never moves out of approved or rejected', () => {
    expect(sources.has('approved')).toBe(false);
    expect(sources.has('rejected')).toBe(false);
  });

  it('has exactly approved, rejected, failed, error and canceled as final statuses', () => {
    const finals = statuses.filter((status) => !sources.has(status));

    expect(finals.sort()).toEqual(['approved', 'canceled', 'error', 'failed', 'rejected']);
  });
});

describe('canTransition', () => {
  it('lets in_review move to approved', () => {
    expect(canTransition('in_review', 'approved')).toBe(true);
  });

  it('refuses approved moving back to in_review', () => {
    expect(canTransition('approved', 'in_review')).toBe(false);
  });

  it.each(statuses)('lets %s move to itself only when it is processing', (status) => {
    expect(canTransition(status, status)).toBe(status === 'processing');
  });
});
