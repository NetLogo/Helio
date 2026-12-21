import { Type, type Static } from 'typebox';
import rules from '#src/config/rules.ts';
import { PACKAGE_VERSION_PATTERN } from '#src/modules/package/domain/package.domain.ts';
import { paginatedQueryRequestDtoSchema } from '#src/shared/api/paginated-query.request.dto.ts';

export const packageListQuerySchema = Type.Intersect([
  paginatedQueryRequestDtoSchema,
  Type.Object({
    sort: Type.Optional(
      Type.Enum(['recent', 'popularity'], {
        description:
          'Latest release (default) or most downloads over the last 30 completed UTC days',
      }),
    ),
    keyword: Type.Optional(
      Type.String({
        description: 'Case insensitive match on the name and the latest display name',
      }),
    ),
  }),
]);
export type PackageListQuery = Static<typeof packageListQuerySchema>;

// No name or version pattern on the params: a malformed one is an unknown package (404), and the version is normalized to MAJOR.MINOR.PATCH before comparison.
// The availability query is patterned: a malformed version is a 400.
export const packageNameParamsSchema = Type.Object({
  name: Type.String({ minLength: 1 }),
});

export const packageVersionParamsSchema = Type.Object({
  name: Type.String({ minLength: 1 }),
  version: Type.String({ minLength: 1 }),
});

export const publishableQuerySchema = Type.Object({
  version: Type.Optional(Type.String({ pattern: PACKAGE_VERSION_PATTERN })),
});

export const resolveBodySchema = Type.Object({
  specs: Type.Array(
    Type.Object({
      name: Type.String({ minLength: 1, examples: ['gis-tools'] }),
      version: Type.Optional(
        Type.String({ minLength: 1, description: 'Omit to resolve the latest published version' }),
      ),
    }),
    { maxItems: rules.limits.resolve.maxSpecs },
  ),
});
