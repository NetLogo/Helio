import { Section, Text } from '@react-email/components';
import * as React from 'react';
import { CTAButton } from '../../components/CTAButton.js';
import { Layout } from '../../components/Layout.js';
import { Branding, PREVIEW_BRANDING } from '../../types/branding.js';
import { SUBMISSION_STATUS_COPY, type SubmissionMailStatus } from './submissionStatusCopy.js';

export interface SubmissionStatusChangedEmailProps {
  branding: Branding;
  userName: string;
  packageName: string;
  version: string;
  status: SubmissionMailStatus;
  note?: string;
  submissionUrl: string;
}

function SubmissionStatusChangedEmail({
  branding,
  userName,
  packageName,
  version,
  status,
  note,
  submissionUrl,
}: SubmissionStatusChangedEmailProps) {
  const copy = SUBMISSION_STATUS_COPY[status];
  return (
    <Layout
      branding={branding}
      preview={copy.subject(packageName, version)}
    >
      <Text>Hi {userName},</Text>
      <Text>{copy.body(<strong>{packageName}</strong>, <strong>{version}</strong>)}</Text>
      {note ? (
        <>
          <Text>{copy.noteLabel}</Text>
          <Text style={quote}>{note}</Text>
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
  status: 'approved',
  note: 'Looks good. Thanks for the contribution.',
  submissionUrl: 'https://example.org/submissions/123',
} satisfies SubmissionStatusChangedEmailProps;

export default SubmissionStatusChangedEmail;
