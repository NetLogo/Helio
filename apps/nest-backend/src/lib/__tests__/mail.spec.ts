import { createTransport } from 'nodemailer';
import { describe, expect, it } from 'vitest';
import transporter, { mailDomain } from '#src/lib/mail.ts';

describe('NLPM mail delivery', () => {
  it('embeds the wordmark as an inline PNG when composing the message', async () => {
    const delivery = createTransport(
      { streamTransport: true, buffer: true },
      transporter._defaults,
    );
    const email = await mailDomain().createVerificationEmail(
      'owner@example.test',
      'Owner',
      'https://example.test/verify',
    );

    const { message } = await delivery.sendMail(email);
    const mime = message.toString();

    expect(mime).toContain('multipart/related');
    expect(mime).toContain('Content-Type: image/png');
    expect(mime).toMatch(/Content-ID: <nlpm-wordmark@netlogo\.org>/i);
    expect(mime).toContain('Content-Disposition: inline');
    expect(mime).toContain('iVBORw0KGgo');
  });
});
