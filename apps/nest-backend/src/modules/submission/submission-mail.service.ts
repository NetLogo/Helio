import env from '#src/config/env.ts';
import type { SubmissionStatus } from '#prisma/index';
import type { SubmissionRecord } from '#src/modules/submission/database/submission.repository.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';
import { v5 as uuidv5 } from 'uuid';

// Any fixed UUID. Changing it changes every id, so jobs queued before the change stop deduplicating.
const MAIL_ID_NAMESPACE = '6f1c2c0e-3b6a-4e1d-9a4e-0d4b2b7c1a11';

// Deterministic, so a second enqueue for the same submission, status and recipient inserts nothing in pg-boss
function generateMailJobId(submissionId: string, status: SubmissionStatus, recipient: string): string {
  return uuidv5(`${submissionId}:${status}:${recipient}`, MAIL_ID_NAMESPACE);
}

function buildSubmissionUrl(submissionId: string): string {
  return `${env.frontend.url}/submissions/${submissionId}`;
}

export default function makeSubmissionMailService({ mailService, mailDomain, userService }: Dependencies) {
  async function sendToSubmitter(record: SubmissionRecord, ctx: TransactionContext, statusWord: string): Promise<void> {
    const submitter = await userService.findById(record.authorId);
    if (!submitter.email) return;
    const content = await mailDomain.createSubmissionStatusChangedEmail(submitter.email, {
      userName: submitter.name ?? submitter.email,
      packageName: record.name,
      version: record.version,
      status: statusWord,
      ...(record.note === null ? {} : { moderatorNote: record.note }),
      submissionUrl: buildSubmissionUrl(record.id),
    });
    await mailService.enqueue(content, ctx, { id: generateMailJobId(record.id, record.status, submitter.email) });
  }

  async function sendToModerators(record: SubmissionRecord, ctx: TransactionContext): Promise<void> {
    const moderators = await userService.listModerators(ctx);
    for (const moderator of moderators) {
      if (!moderator.email) continue;
      const content = await mailDomain.createSubmissionReceivedEmail(moderator.email, {
        packageName: record.name,
        version: record.version,
        submitterName: record.author.name ?? record.authorId,
        submissionUrl: buildSubmissionUrl(record.id),
      });
      await mailService.enqueue(content, ctx, { id: generateMailJobId(record.id, record.status, moderator.email) });
    }
  }

  return {
    // No submitter-facing received template exists, so the status template carries the word "received"
    async received(record: SubmissionRecord, ctx: TransactionContext): Promise<void> {
      await sendToSubmitter(record, ctx, 'received');
    },

    async notify(record: SubmissionRecord, ctx: TransactionContext): Promise<void> {
      switch (record.status) {
        case 'in_review':
          await sendToModerators(record, ctx);
          return;
        case 'approved':
        case 'rejected':
        case 'failed':
        case 'error':
          await sendToSubmitter(record, ctx, record.status);
          return;
        case 'pending':
        case 'processing':
        case 'canceled':
          return;
      }
    },
  };
}
