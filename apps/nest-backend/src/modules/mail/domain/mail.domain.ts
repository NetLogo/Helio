import env from '#src/config/env.ts';
import mailConfig from '#src/config/mail.ts';
import { createRenderer, type EmailRenderer, type SubmissionMailStatus } from '@repo/emails';

let _renderer: EmailRenderer | null = null;
function getRenderer(): EmailRenderer {
  if (_renderer) return _renderer;
  _renderer = createRenderer({
    branding: {
      productName: env.product.name,
      lightHeader: true,
      brandColor: '#183553',
      linkColor: '#285F87',
      logoUrl: `cid:${mailConfig.wordmarkCid}`,
      supportEmail: env.product.supportEmail,
    },
  });
  return _renderer;
}

export type MailContent = {
  subject: string;
  html: string;
  text: string;
};

export default function mailDomain() {
  const sender = `${env.product.name} <${env.smtp.senderAddress}>`;
  const renderer = getRenderer();

  const wrap =
    (to: string) =>
    async <T extends MailContent>(rendered: Promise<T>) => {
      const { subject, html, text } = await rendered;
      return { from: sender, to, subject, html, text };
    };

  return {
    async createVerificationEmail(userEmail: string, userName: string, verificationLink: string) {
      return wrap(userEmail)(renderer.renderVerifyEmail({ userName, verificationLink }));
    },

    async createPasswordResetEmail(userEmail: string, userName: string, resetLink: string) {
      return wrap(userEmail)(renderer.renderPasswordResetEmail({ userName, resetLink }));
    },

    async createAccountEmailChangeRequestEmail(
      userEmail: string,
      userName: string,
      newEmail: string,
      approveLink: string,
    ) {
      return wrap(userEmail)(
        renderer.renderAccountEmailChangeRequestEmail({ userName, newEmail, approveLink }),
      );
    },

    async createSubmissionReceivedEmail(
      moderatorEmail: string,
      args: { packageName: string; version: string; submitterName: string; submissionUrl: string },
    ) {
      return wrap(moderatorEmail)(renderer.renderSubmissionReceivedEmail(args));
    },

    async createSubmissionStatusChangedEmail(
      userEmail: string,
      args: {
        userName: string;
        packageName: string;
        version: string;
        status: SubmissionMailStatus;
        note?: string;
        submissionUrl: string;
      },
    ) {
      return wrap(userEmail)(renderer.renderSubmissionStatusChangedEmail(args));
    },
  };
}
