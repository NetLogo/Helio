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
  });
});
