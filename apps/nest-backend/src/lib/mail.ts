import { fileURLToPath } from 'node:url';
import env from '#src/config/env.ts';
import mailConfig from '#src/config/mail.ts';
import { createTransport, type Transporter } from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';

class FastifyMailerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FastifyMailerError';
  }
}

const defaults: SMTPTransport.MailOptions = {
  from: `${env.product.name} <${env.smtp.senderAddress}>`,
  attachments: [
    {
      path: fileURLToPath(new URL('../modules/mail/nlpm-wordmark.png', import.meta.url)),
      cid: mailConfig.wordmarkCid,
      contentType: 'image/png',
      contentDisposition: 'inline',
    },
  ],
};
const hasAuth = env.smtp.user.length > 0;
const transport: SMTPTransport.Options | undefined = {
  host: env.smtp.host,
  port: env.smtp.port,
  secure: env.smtp.secure,
  connectionTimeout: mailConfig.connectionTimeout,
  greetingTimeout: mailConfig.greetingTimeout,
  socketTimeout: mailConfig.socketTimeout,
  ...(hasAuth
    ? {
        auth: { user: env.smtp.user, pass: env.smtp.password },
        requireTLS: true,
      }
    : { ignoreTLS: true }),
};

let transporter: Transporter<SMTPTransport.SentMessageInfo>;

try {
  transporter = createTransport(transport, defaults);
} catch (error) {
  throw new FastifyMailerError(`Failed to create transporter: ${(error as Error).message}`);
}

export default transporter;
export { default as mailDomain, type MailContent } from '#src/modules/mail/domain/mail.domain.ts';
