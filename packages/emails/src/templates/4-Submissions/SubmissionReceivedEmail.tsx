import { Section, Text } from '@react-email/components';
import * as React from 'react';
import { CTAButton } from '../../components/CTAButton.js';
import { Layout } from '../../components/Layout.js';
import { Branding, PREVIEW_BRANDING } from '../../types/branding.js';

export interface SubmissionReceivedEmailProps {
  branding: Branding;
  packageName: string;
  version: string;
  submitterName: string;
  submissionUrl: string;
}

function SubmissionReceivedEmail({
  branding,
  packageName,
  version,
  submitterName,
  submissionUrl,
}: SubmissionReceivedEmailProps) {
  return (
    <Layout
      branding={branding}
      preview={`${submitterName} submitted ${packageName} ${version} for review`}
    >
      <Text>Hello,</Text>
      <Text>
        <strong>{submitterName}</strong> submitted <strong>{packageName}</strong> version{' '}
        <strong>{version}</strong> for review.
      </Text>
      <Section style={buttonRow}>
        <CTAButton href={submissionUrl} brandColor={branding.brandColor}>
          Review submission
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

const buttonRow: React.CSSProperties = {
  textAlign: 'center',
  margin: '24px 0',
};

SubmissionReceivedEmail.PreviewProps = {
  branding: PREVIEW_BRANDING,
  packageName: 'example-package',
  version: '1.2.0',
  submitterName: 'Sam',
  submissionUrl: 'https://example.org/submissions/123',
} satisfies SubmissionReceivedEmailProps;

export default SubmissionReceivedEmail;
