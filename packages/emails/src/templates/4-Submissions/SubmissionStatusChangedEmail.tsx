import { Section, Text } from '@react-email/components';
import * as React from 'react';
import { CTAButton } from '../../components/CTAButton.js';
import { Layout } from '../../components/Layout.js';
import { Branding, PREVIEW_BRANDING } from '../../types/branding.js';

export interface SubmissionStatusChangedEmailProps {
  branding: Branding;
  userName: string;
  packageName: string;
  version: string;
  status: string;
  moderatorNote?: string;
  submissionUrl: string;
}

function SubmissionStatusChangedEmail({
  branding,
  userName,
  packageName,
  version,
  status,
  moderatorNote,
  submissionUrl,
}: SubmissionStatusChangedEmailProps) {
  return (
    <Layout
      branding={branding}
      preview={`Your submission of ${packageName} ${version} is now ${status}`}
    >
      <Text>Hi {userName},</Text>
      <Text>
        The status of your submission of <strong>{packageName}</strong> version{' '}
        <strong>{version}</strong> is now <strong>{status}</strong>.
      </Text>
      {moderatorNote ? (
        <>
          <Text>Note from the moderator:</Text>
          <Text style={quote}>{moderatorNote}</Text>
        </>
      ) : null}
      <Section style={buttonRow}>
        <CTAButton href={submissionUrl} brandColor={branding.brandColor}>
          View submission
        </CTAButton>
      </Section>
      <Text>
        Best regards,
        <br />
        The {branding.productName} Team
      </Text>
    </Layout>
  );
}

const quote: React.CSSProperties = {
  borderLeft: '3px solid #e5e7eb',
  paddingLeft: '12px',
  color: '#374151',
  fontStyle: 'italic',
  margin: '8px 0 16px',
};

const buttonRow: React.CSSProperties = {
  textAlign: 'center',
  margin: '24px 0',
};

SubmissionStatusChangedEmail.PreviewProps = {
  branding: PREVIEW_BRANDING,
  userName: 'Jane',
  packageName: 'example-package',
  version: '1.2.0',
  status: 'Approved',
  moderatorNote: 'Looks good. Thanks for the contribution.',
  submissionUrl: 'https://example.org/submissions/123',
} satisfies SubmissionStatusChangedEmailProps;

export default SubmissionStatusChangedEmail;
