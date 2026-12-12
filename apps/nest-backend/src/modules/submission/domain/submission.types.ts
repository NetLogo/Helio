import type { Prisma, SubmissionStatus, SystemRole } from '#prisma/index';

export type Viewer = { id: string; systemRole: SystemRole };

export type SubmissionFilters = { status?: SubmissionStatus; authorId?: string };

export type BundleUpload = { filename: string; buffer: Buffer; contentType: string };

// The create input, declared here because a domain import of dtos/ fails dependency-cruiser.
export type NewSubmissionInput = {
  name: string;
  version: string;
  displayName: string;
  shortDescription: string;
  longDescription: string;
  contributors: ReadonlyArray<string>;
  homepage?: string;
  license: string;
};

export type SubmissionEntity = {
  id: string;
  status: SubmissionStatus;
  author: { id: string; name: string | null };
  name: string;
  version: string;
  displayName: string;
  shortDescription: string;
  longDescription: string;
  contributors: Array<string>;
  homepage: string | null;
  license: string;
  bundleHash: string;
  lockfileHash: string | null;
  processingResult: unknown;
  scanResult: unknown;
  note: string | null;
  decidedById: string | null;
  decidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ExistingPackage = {
  author: { id: string; name: string | null };
  latest: { version: string; publishedAt: Date; bundleUrl: string } | null;
};

export type SubmissionListItem = SubmissionEntity & { existingPackage: ExistingPackage | null };

export type SubmissionDetail = SubmissionListItem & {
  bundleUrl: string;
  lockfileUrl: string | null;
};

// The only columns a transition may write besides status. Status, identity and metadata are not here, so no caller can set them by hand.
export type TransitionData = {
  note?: string | null;
  decidedById?: string;
  decidedAt?: Date;
  lockfileHash?: string;
  processingResult?: Prisma.InputJsonValue;
  scanResult?: Prisma.InputJsonValue;
};

export type ProcessSubmissionJob = { submissionId: string };
