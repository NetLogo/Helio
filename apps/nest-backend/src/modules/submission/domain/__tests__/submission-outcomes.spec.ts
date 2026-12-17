import { describe, it, expect } from 'vitest';

import { SubmissionStatus } from '#prisma/index';
import {
  processingGaveUp,
  readyForReview,
  rejectedByScanner,
  rejectedByValidator,
} from '#src/modules/submission/domain/submission-outcomes.ts';
import { canTransition } from '#src/modules/submission/domain/submission-state.ts';

describe('rejectedByScanner', () => {
  it('lands failed with the verdict and an automated note, without a processing result', () => {
    const verdict = { infected: true as const, signature: 'Eicar-Test-Signature' };

    const outcome = rejectedByScanner(verdict);

    expect(outcome.to).toBe('failed');
    expect(outcome.data.scanResult).toEqual(verdict);
    expect(outcome.data.note).toBe('Rejected by the virus scanner: Eicar-Test-Signature');
    expect(outcome.data.processingResult).toBeUndefined();
    expect(outcome.data.decidedById).toBeUndefined();
  });
});

describe('rejectedByValidator', () => {
  it('uses the verifier rejection as the automated note', () => {
    const outcome = rejectedByValidator('missing extension.conf');

    expect(outcome).toEqual({
      to: 'failed',
      data: {
        processingResult: 'missing extension.conf',
        note: 'missing extension.conf',
      },
    });
  });

  it('uses a generic note if the verifier sends a blank rejection', () => {
    expect(rejectedByValidator('  \n').data.note).toBe('Rejected by the validator');
  });
});

describe('readyForReview', () => {
  it('lands in_review with only the lockfile hash', () => {
    const outcome = readyForReview('b'.repeat(64));

    expect(outcome).toEqual({
      to: 'in_review',
      data: { lockfileHash: 'b'.repeat(64) },
    });
  });
});

describe('processingGaveUp', () => {
  it('lands error with an automated note', () => {
    expect(processingGaveUp()).toEqual({
      to: 'error',
      data: { note: 'Processing gave up after repeated failures' },
    });
  });

  it('applies only to a pending or processing submission', () => {
    const { to } = processingGaveUp();
    const movable = Object.values(SubmissionStatus).filter((status) => canTransition(status, to));

    expect(movable.sort()).toEqual(['pending', 'processing']);
  });
});
