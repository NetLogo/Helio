import { Prisma } from '#prisma/index';
import type { PackageListItem } from '#src/modules/package/domain/package.types.ts';
import type { PackageListQuery } from '#src/modules/package/package.schemas.ts';
import { paginate, type Paginated } from '#src/shared/db/repository.port.ts';
import { paginatedQueryBase } from '#src/shared/ddd/query.base.ts';

type PackageListRow = Omit<PackageListItem, 'author'> & {
  authorId: string;
  authorName: string | null;
};

function escapeLikePattern(keyword: string): string {
  return `%${keyword.replace(/[\\%_]/g, '\\$&')}%`;
}

function buildKeywordWhere(keyword: string | undefined): Prisma.Sql {
  const trimmed = keyword?.trim();
  if (!trimmed) return Prisma.empty;
  const pattern = escapeLikePattern(trimmed);
  return Prisma.sql`WHERE p."name" ILIKE ${pattern} OR latest."displayName" ILIKE ${pattern}`;
}

// id breaks publishedAt ties so "latest" and the page order are the same on every read.
const latestPublishedJoin = Prisma.sql`
  JOIN LATERAL (
    SELECT v."displayName", v."shortDescription", v."publishedAt"
    FROM "PackageVersion" v WHERE v."packageId" = p."id" AND v."status" = 'published'
    ORDER BY v."publishedAt" DESC, v."id" DESC LIMIT 1
  ) latest ON true
`;

export default function makeListPackagesQuery({ db }: Dependencies) {
  async function countPackages(keyword: string | undefined): Promise<number> {
    const [row] = await db.$queryRaw<Array<{ total: bigint }>>`
      SELECT count(*) AS "total"
      FROM "Package" p
      ${latestPublishedJoin}
      ${buildKeywordWhere(keyword)}
    `;
    return Number(row?.total ?? 0);
  }

  return {
    async execute(query: PackageListQuery): Promise<Paginated<PackageListItem>> {
      const params = paginatedQueryBase(query);
      const sort =
        query.sort === 'popularity' ? Prisma.sql`"downloads30d"` : Prisma.sql`latest."publishedAt"`;

      const [rows, total] = await Promise.all([
        db.$queryRaw<Array<PackageListRow>>`
          SELECT
            p."name",
            latest."displayName",
            latest."shortDescription",
            p."authorId",
            u."name" AS "authorName",
            versions."versions",
            (SELECT COALESCE(SUM(s.downloads), 0)::int
             FROM "PackageDownloadStatistic" s
             WHERE s."packageId" = p."id"
               AND s.date BETWEEN (now() AT TIME ZONE 'UTC')::date - 30
                              AND (now() AT TIME ZONE 'UTC')::date - 1) AS "downloads30d",
            latest."publishedAt"
          FROM "Package" p
          JOIN "User" u ON u."id" = p."authorId"
          ${latestPublishedJoin}
          JOIN LATERAL (
            SELECT array_agg(v."version" ORDER BY v."publishedAt" DESC, v."id" DESC) AS "versions"
            FROM "PackageVersion" v WHERE v."packageId" = p."id" AND v."status" = 'published'
          ) versions ON true
          ${buildKeywordWhere(query.keyword)}
          ORDER BY ${sort} DESC, p."name" ASC
          LIMIT ${params.limit} OFFSET ${params.offset}
        `,
        countPackages(query.keyword),
      ]);

      const items = rows.map(({ authorId, authorName, ...row }) => ({
        ...row,
        author: { id: authorId, name: authorName },
      }));

      return paginate(items, params, total);
    },
  };
}
