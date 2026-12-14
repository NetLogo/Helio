import { Type, type Static } from 'typebox';
import { ParseError, Value } from 'typebox/value';
import rules from '#src/config/rules.ts';
import {
  normalizePackageVersion,
  PACKAGE_NAME_PATTERN,
  PACKAGE_VERSION_PATTERN,
} from '#src/modules/package/domain/package.domain.ts';
import { ArgumentInvalidException } from '#src/shared/exceptions/index.ts';

const limits = rules.limits.package;

export const submissionMetadataSchema = Type.Object(
  {
    name: Type.String({ pattern: PACKAGE_NAME_PATTERN, maxLength: limits.nameMaxLength }),
    version: Type.String({ pattern: PACKAGE_VERSION_PATTERN, maxLength: limits.versionMaxLength }),
    displayName: Type.String({ minLength: 1, maxLength: limits.displayNameMaxLength }),
    shortDescription: Type.String({ minLength: 1, maxLength: limits.shortDescriptionMaxLength }),
    longDescription: Type.String({ minLength: 1, maxLength: limits.longDescriptionMaxLength }),
    // No comma: the column joins names with ", " (package.domain.ts).
    contributors: Type.Array(
      Type.String({ minLength: 1, maxLength: limits.contributorMaxLength, pattern: '^[^,]+$' }),
      { maxItems: limits.maxContributors },
    ),
    // A pattern, not format uri, which lets javascript: and data: through to the frontend's link.
    homepage: Type.Optional(
      Type.String({ pattern: '^https?://', maxLength: limits.homepageMaxLength }),
    ),
    license: Type.String({ minLength: 1, maxLength: limits.licenseMaxLength }),
  },
  { additionalProperties: false },
);

export type SubmissionMetadata = Static<typeof submissionMetadataSchema>;

export function parseSubmissionMetadata(text: string): SubmissionMetadata {
  try {
    const metadata = Value.Parse(submissionMetadataSchema, JSON.parse(text));
    const version = normalizePackageVersion(metadata.version);
    if (version === undefined) throw new ArgumentInvalidException('metadata/version: invalid');
    return { ...metadata, version };
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new ArgumentInvalidException('metadata: not valid JSON', error);
    }
    if (error instanceof ParseError) {
      const [first] = error.cause.errors;
      throw new ArgumentInvalidException(
        first ? `metadata${first.instancePath}: ${first.message}` : 'metadata: invalid',
        error,
      );
    }
    throw error;
  }
}
