import type { ZipEntry } from '../zip.ts';

export type SystemRoleLit = 'admin' | 'moderator' | 'user';
export type OpenSubmissionStatusLit =
  | 'pending'
  | 'processing'
  | 'in_review'
  | 'rejected'
  | 'failed'
  | 'error'
  | 'canceled';

/** A zip shipped in `seed/files/`, or entries zipped at seed time. */
export type BundleSeed = { fixture: string } | { entries: ZipEntry[] };

export interface UserSeed {
  key: string;
  name: string;
  email: string;
  systemRole?: SystemRoleLit;
  createdDaysAgo?: number;
}

export interface PackageMetadataSeed {
  displayName: string;
  shortDescription: string;
  longDescription: string;
  homepage?: string;
  license: string;
  contributors: string[];
}

/** An approved submission and the version it produced. */
export interface VersionSeed extends Partial<PackageMetadataSeed> {
  version: string;
  bundle: BundleSeed;
  unpublished?: boolean;
  decidedBy: string;
  createdDaysAgo: number;
}

export interface PackageSeed {
  name: string;
  author: string;
  metadata: PackageMetadataSeed;
  versions: VersionSeed[];
}

/** A submission that has not produced a version. `note` without `decidedBy` is an automated note. */
export interface SubmissionSeed {
  key: string;
  author: string;
  name: string;
  version: string;
  status: OpenSubmissionStatusLit;
  bundle: BundleSeed;
  metadata: PackageMetadataSeed;
  note?: string;
  decidedBy?: string;
  createdDaysAgo: number;
}
