// The name ends up in URLs, so it stays lowercase, digits and hyphens.
export const PACKAGE_NAME_PATTERN = '^[a-z0-9]+(-[a-z0-9]+)*$';

// NetLogo's LibraryManager parses versions with (\d+)\.(\d+)(?:\.(\d+))?(.*)? and throws on anything else.
export const PACKAGE_VERSION_PATTERN = '^\\d+\\.\\d+(\\.\\d+)?[0-9A-Za-z.+-]*$';

// What the browser saves: set as Content-Disposition, never part of the object key.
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
