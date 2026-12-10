import { Type, type Static } from 'typebox';
import rules from '#src/config/rules.ts';
import { paginatedQueryRequestDtoSchema } from '#src/shared/api/paginated-query.request.dto.ts';

export const packageListQuerySchema = Type.Intersect([
  paginatedQueryRequestDtoSchema,
  Type.Object({
    keyword: Type.Optional(
      Type.String({
        description: 'Case insensitive match on the name and the latest display name',
      }),
    ),
  }),
]);
export type PackageListQuery = Static<typeof packageListQuerySchema>;

// No name or version pattern: a malformed one is an unknown package (404), and the version is compared verbatim.
export const packageNameParamsSchema = Type.Object({
  name: Type.String({ minLength: 1 }),
});

export const packageVersionParamsSchema = Type.Object({
  name: Type.String({ minLength: 1 }),
  version: Type.String({ minLength: 1 }),
});

export const publishableQuerySchema = Type.Object({
  version: Type.Optional(Type.String({ minLength: 1 })),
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
