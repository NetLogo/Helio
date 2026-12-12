import * as React from 'react';

export type SubmissionMailStatus = 'received' | 'approved' | 'rejected' | 'failed' | 'error';

type Subject = (packageName: string, version: string) => string;
type Body = (packageName: React.ReactNode, version: React.ReactNode) => React.ReactNode;

interface StatusCopy {
  subject: Subject;
  body: Body;
  noteLabel: string;
}

const moderatorNoteLabel = 'Note from the moderator:';
const automatedNoteLabel = 'Automated check results:';

export const SUBMISSION_STATUS_COPY: Record<SubmissionMailStatus, StatusCopy> = {
  received: {
    subject: (name, version) => `We received your submission of ${name} ${version}`,
    body: (name, version) => (
      <>
        Your submission of {name} version {version} was received. It goes through an automated
        check before a moderator reviews it.
      </>
    ),
    noteLabel: moderatorNoteLabel,
  },
  approved: {
    subject: (name, version) => `${name} ${version} was approved and published`,
    body: (name, version) => (
      <>
        A moderator approved your submission of {name} version {version}. The version is now
        published on the package page.
      </>
    ),
    noteLabel: moderatorNoteLabel,
  },
  rejected: {
    subject: (name, version) => `Your submission of ${name} ${version} was rejected`,
    body: (name, version) => (
      <>
        A moderator rejected your submission of {name} version {version}. Read the note below,
        update your package, and submit it again.
      </>
    ),
    noteLabel: moderatorNoteLabel,
  },
  failed: {
    subject: (name, version) =>
      `Your submission of ${name} ${version} failed the automated check`,
    body: (name, version) => (
      <>
        Your submission of {name} version {version} failed the automated check. A moderator has
        not reviewed it. Fix the reported issues and submit it again.
      </>
    ),
    noteLabel: automatedNoteLabel,
  },
  error: {
    subject: (name, version) => `Your submission of ${name} ${version} could not be processed`,
    body: (name, version) => (
      <>
        Your submission of {name} version {version} could not be processed because of a problem
        on our side. You do not need to change your package. Submit it again later.
      </>
    ),
    noteLabel: automatedNoteLabel,
  },
};
