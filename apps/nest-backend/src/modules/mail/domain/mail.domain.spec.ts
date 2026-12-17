import { describe, it, expect } from 'vitest';
import mailDomain from '#src/modules/mail/domain/mail.domain.ts';

describe('mailDomain createVerificationEmail', () => {
  const domain = mailDomain();

  it('addresses the recipient and links the verification URL', async () => {
    const email = await domain.createVerificationEmail(
      'owner@example.test',
      'Owner',
      'https://example.test/verify?token=abc',
    );

    expect(email.to).toBe('owner@example.test');
    expect(email.text).toContain('https://example.test/verify?token=abc');
    expect(email.html).toContain('href="https://example.test/verify?token=abc"');
    expect(email.html).toContain('src="cid:nlpm-wordmark@netlogo.org"');
    expect(email.html).toContain('background-color:#183553');
    expect(email.html).toContain('color:#285F87');
  });
});

describe('mailDomain submission emails', () => {
  const domain = mailDomain();
  const submissionUrl = 'https://example.test/submissions/sub-1';

  it('addresses the review request to the moderator and links the submission', async () => {
    const email = await domain.createSubmissionReceivedEmail('moderator@example.test', {
      packageName: 'gis',
      version: '1.2.0',
      submitterName: 'Author',
      submissionUrl,
    });

    expect(email.to).toBe('moderator@example.test');
    expect(email.subject).toContain('gis 1.2.0');
    expect(email.html).toContain(`href="${submissionUrl}"`);
    expect(email.html).toContain('src="cid:nlpm-wordmark@netlogo.org"');
    expect(email).not.toHaveProperty('attachments');
    expect(email.html).not.toContain('data:image');
  });

  it('tells the submitter the new status with the note and links the submission', async () => {
    const email = await domain.createSubmissionStatusChangedEmail('author@example.test', {
      userName: 'Author',
      packageName: 'gis',
      version: '1.2.0',
      status: 'rejected',
      note: 'Missing license file',
      submissionUrl,
    });

    expect(email.to).toBe('author@example.test');
    expect(email.subject).toBe('Your submission of gis 1.2.0 was rejected');
    expect(email.text).toContain('Note from the moderator:');
    expect(email.text).toContain('Missing license file');
    expect(email.html).toContain(`href="${submissionUrl}"`);
  });

  it('labels the note as automated check results when the check failed', async () => {
    const email = await domain.createSubmissionStatusChangedEmail('author@example.test', {
      userName: 'Author',
      packageName: 'gis',
      version: '1.2.0',
      status: 'failed',
      note: 'manifest.json is missing',
      submissionUrl,
    });

    expect(email.subject).toBe('Your submission of gis 1.2.0 failed the automated check');
    expect(email.text).toContain('Automated check results:');
    expect(email.text).not.toContain('Note from the moderator');
  });
});
