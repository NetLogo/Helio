import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '#prisma/index';
import makeListPackagesQuery from '#src/modules/package/queries/list-packages.query.ts';

function makeRow(name: string) {
  return {
    name,
    displayName: `Display ${name}`,
    shortDescription: 'Short',
    authorId: 'user-1',
    authorName: 'Ada',
    downloads30d: 42,
    versions: ['1.1.0', '1.0.0'],
    publishedAt: new Date('2026-12-01T00:00:00Z'),
  };
}

describe('listPackagesQuery parameters and mapping, with the SQL itself covered by e2e 6 and 7', () => {
  const db = { $queryRaw: vi.fn() };
  const query = makeListPackagesQuery({ db } as never);
  let pageRows: Array<ReturnType<typeof makeRow>> = [];
  let total = 0;

  function toSql(call: Array<unknown>): Prisma.Sql {
    const [strings, ...values] = call;
    return Prisma.sql(strings as TemplateStringsArray, ...values);
  }

  function isCountQuery(sql: Prisma.Sql): boolean {
    return sql.sql.includes('count(*)');
  }

  function capturedQuery(): Prisma.Sql {
    const pageQuery = db.$queryRaw.mock.calls.map(toSql).find((sql) => !isCountQuery(sql));
    return pageQuery!;
  }

  function capturedCountQuery(): Prisma.Sql {
    const countQuery = db.$queryRaw.mock.calls.map(toSql).find(isCountQuery);
    return countQuery!;
  }

  beforeEach(() => {
    pageRows = [];
    total = 0;
    db.$queryRaw.mockReset();
    db.$queryRaw.mockImplementation(async (...call: Array<unknown>) =>
      isCountQuery(toSql(call)) ? [{ total: BigInt(total) }] : pageRows,
    );
  });

  it('matches a keyword of 100% or a_b only on those literal characters', async () => {
    await query.execute({ keyword: '100%' });
    expect(capturedQuery().values).toContain('%100\\%%');

    db.$queryRaw.mockClear();
    await query.execute({ keyword: 'a_b' });
    expect(capturedQuery().values).toContain('%a\\_b%');
  });

  it('escapes a backslash in the keyword', async () => {
    await query.execute({ keyword: 'a\\b' });

    expect(capturedQuery().values).toContain('%a\\\\b%');
  });

  it('adds no keyword filter for a blank keyword', async () => {
    await query.execute({ keyword: '   ' });

    expect(capturedQuery().sql).not.toContain('ILIKE');
  });

  it.each([
    [undefined, 'latest."publishedAt"'],
    ['recent', 'latest."publishedAt"'],
    ['popularity', '"downloads30d"'],
  ] as const)('sorts by %s before pagination and breaks ties by name', async (sort, field) => {
    await query.execute({ sort });
    expect(capturedQuery().sql).toContain(`ORDER BY ${field} DESC, p."name" ASC`);
  });

  it('applies the page and limit as LIMIT and OFFSET', async () => {
    await query.execute({ limit: 5, page: 2 });

    expect(capturedQuery().values.slice(-2)).toEqual([5, 10]);
  });

  it('groups the author and reports the total from the count query', async () => {
    pageRows = [makeRow('nw-ext'), makeRow('other')];
    total = 7;

    const result = await query.execute({ limit: 2, page: 0 });

    expect(result).toEqual({
      count: 7,
      limit: 2,
      page: 0,
      data: [
        {
          name: 'nw-ext',
          displayName: 'Display nw-ext',
          shortDescription: 'Short',
          author: { id: 'user-1', name: 'Ada' },
          downloads30d: 42,
          versions: ['1.1.0', '1.0.0'],
          publishedAt: new Date('2026-12-01T00:00:00Z'),
        },
        expect.objectContaining({ name: 'other' }),
      ],
    });
  });

  it('counts zero when no package matches', async () => {
    const result = await query.execute({});

    expect(result).toEqual({ count: 0, limit: 20, page: 0, data: [] });
  });

  it('still reports the real total for a page past the end', async () => {
    total = 7;

    const result = await query.execute({ limit: 5, page: 3 });

    expect(result).toEqual({ count: 7, limit: 5, page: 3, data: [] });
  });

  it('counts with the same keyword filter as the page and without paging', async () => {
    await query.execute({ keyword: 'gis', limit: 5, page: 2 });

    expect(capturedCountQuery().values).toEqual(['%gis%', '%gis%']);
  });
});
