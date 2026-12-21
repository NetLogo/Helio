export const PACKAGE_NAME_PATTERN = '^[a-z](?:[-_]?[a-z0-9])*$';

export const PACKAGE_VERSION_PATTERN = '^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(\\.(0|[1-9]\\d*))?$';

const packageVersionRegex = new RegExp(PACKAGE_VERSION_PATTERN);

export function normalizePackageVersion(input: string): string | undefined {
  if (!packageVersionRegex.test(input)) return undefined;
  return input.split('.').length === 2 ? `${input}.0` : input;
}

export function generateBundleDownloadName(name: string, version: string): string {
  return `${name}-${version}.zip`;
}

export const LOCKFILE_DOWNLOAD_NAME = 'lockfile.json';

export function isOwnedByAnother(nameOwnerId: string | null, viewerId: string): boolean {
  return nameOwnerId !== null && nameOwnerId !== viewerId;
}

export function describeNameOwnership(
  nameOwnerId: string | null,
  viewerId: string,
): 'available' | 'owned' | 'taken' {
  if (nameOwnerId === null) return 'available';
  return isOwnedByAnother(nameOwnerId, viewerId) ? 'taken' : 'owned';
}

// Stored as one column on Submission and PackageVersion. The metadata DTO refuses a comma inside a name,
// so the round trip is exact.
const CONTRIBUTOR_SEPARATOR = ', ';

export function joinContributors(names: ReadonlyArray<string>): string {
  return names
    .map((name) => name.trim())
    .filter(Boolean)
    .join(CONTRIBUTOR_SEPARATOR);
}

export function splitContributors(column: string): Array<string> {
  return column === '' ? [] : column.split(CONTRIBUTOR_SEPARATOR);
}
