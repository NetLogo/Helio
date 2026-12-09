import {
  ArgumentInvalidException,
  ConflictException,
  NotFoundException,
} from '#src/shared/exceptions/index.ts';

export class PackageNotFoundError extends NotFoundException {
  constructor(name: string, version?: string) {
    super(
      version === undefined
        ? `Package ${name} not found`
        : `Package ${name} has no version ${version}`,
      undefined,
      { name, version },
    );
  }
}

export class PackageNameTakenError extends ConflictException {
  constructor(name: string) {
    super(`Package ${name} belongs to another author`, undefined, { name });
  }
}

export class PackageNameReservedError extends ArgumentInvalidException {
  constructor(name: string) {
    super(`Package name ${name} is reserved`, undefined, { name });
  }
}

// Unpublish only moves published to unpublished; a pending version is refused, not lost to the job that flips it next.
export class PackageVersionNotPublishedError extends ConflictException {
  constructor(name: string, version: string) {
    super(`Package ${name} version ${version} is not published`, undefined, { name, version });
  }
}

export class PackageVersionTakenError extends ConflictException {
  constructor(name: string, version: string) {
    super(`Package ${name} already has version ${version}`, undefined, { name, version });
  }
}
