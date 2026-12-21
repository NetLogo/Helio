export type PackageAuthor = { id: string; name: string | null };

export type PackageListItem = {
  name: string;
  displayName: string;
  shortDescription: string;
  author: PackageAuthor;
  downloads30d: number;
  versions: Array<string>;
  publishedAt: Date;
};

export type PackageVersionDetail = {
  name: string;
  version: string;
  displayName: string;
  shortDescription: string;
  longDescription: string;
  homepage: string | null;
  license: string;
  contributors: Array<string>;
  publishedAt: Date;
  bundleUrl: string;
  lockfileUrl: string;
};

export type PackageDetail = {
  name: string;
  author: PackageAuthor;
  latest: PackageVersionDetail;
  versions: Array<{ version: string; publishedAt: Date }>;
};

// Built by submission.service.approve from the transitioned record. Declared here so package never imports submission.
export type PublishInput = {
  submissionId: string;
  authorId: string;
  name: string;
  version: string;
  displayName: string;
  shortDescription: string;
  longDescription: string;
  contributors: string;
  homepage: string | null;
  license: string;
  bundleHash: string;
  lockfileHash: string;
};

export type PublishingHistory = {
  nameOwnerId: string | null;
  nameHasPublished: boolean;
  authorHasPublished: boolean;
  versionTaken: boolean;
};

export type Availability = {
  name: 'available' | 'owned' | 'taken';
  version?: 'free' | 'taken';
};

export type PublishVersionJob = { versionId: string };

export type PackageSpec = { name: string; version?: string };

export type PublishedObjects = { version: string; bundleHash: string; lockfileHash: string };

export type Resolution = {
  name: string;
  version: string | null;
} & (
  | {
      status: 'published';
      resolved: { version: string; bundleUrl: string; lockfileUrl: string };
    }
  | { status: 'unpublished' | 'unknown'; resolved?: never }
);
