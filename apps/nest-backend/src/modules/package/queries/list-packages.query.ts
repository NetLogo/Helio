import { Prisma } from '#prisma/index';
import type { PackageListItem } from '#src/modules/package/domain/package.types.ts';
import { paginate, type Paginated } from '#src/shared/db/repository.port.ts';
import { paginatedQueryBase } from '#src/shared/ddd/query.base.ts';

type PackageListRow = Omit<PackageListItem, 'author'> & {
  authorId: string;
  authorName: string | null;
  total: bigint;
};

export type ListPackagesFilters = { keyword?: string; limit?: number; page?: number };

function escapeLikePattern(keyword: string): string {
  return `%${keyword.replace(/[\\%_]/g, '\\$&')}%`;
}

// Contains, case insensitive, on the name and the latest display name only.
function buildKeywordWhere(keyword: string | undefined): Prisma.Sql {
  const trimmed = keyword?.trim();
  if (!trimmed) return Prisma.empty;
  const pattern = escapeLikePattern(trimmed);
  return Prisma.sql`WHERE p."name" ILIKE ${pattern} OR latest."displayName" ILIKE ${pattern}`;
}

export default function makeListPackagesQuery({ db }: Dependencies) {
  return {
    async execute(query: ListPackagesFilters): Promise<Paginated<PackageListItem>> {
      const params = paginatedQueryBase(query);

      // The lateral joins are inner, so a package with no published version never lists.
      // id breaks publishedAt ties so "latest" and the page order are the same on every read.
      const rows = await db.$queryRaw<Array<PackageListRow>>`
        SELECT
          p."name",
          latest."displayName",
          latest."shortDescription",
          p."authorId",
          u."name" AS "authorName",
          versions."versions",
          latest."publishedAt",
          count(*) OVER () AS "total"
        FROM "Package" p
        JOIN "User" u ON u."id" = p."authorId"
        JOIN LATERAL (
          SELECT v."displayName", v."shortDescription", v."publishedAt"
          FROM "PackageVersion" v WHERE v."packageId" = p."id" AND v."status" = 'published'
          ORDER BY v."publishedAt" DESC, v."id" DESC LIMIT 1
        ) latest ON true
        JOIN LATERAL (
          SELECT array_agg(v."version" ORDER BY v."publishedAt" DESC, v."id" DESC) AS "versions"
          FROM "PackageVersion" v WHERE v."packageId" = p."id" AND v."status" = 'published'
        ) versions ON true
        ${buildKeywordWhere(query.keyword)}
        ORDER BY latest."publishedAt" DESC, p."name" ASC
        LIMIT ${params.limit} OFFSET ${params.offset}
      `;

      const items = rows.map(({ authorId, authorName, total: _total, ...row }) => ({
        ...row,
        author: { id: authorId, name: authorName },
      }));

      return paginate(items, params, Number(rows[0]?.total ?? 0));
    },
  };
}
