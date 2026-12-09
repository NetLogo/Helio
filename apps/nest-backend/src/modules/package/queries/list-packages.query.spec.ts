import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Prisma } from '#prisma/index';
import makeListPackagesQuery from '#src/modules/package/queries/list-packages.query.ts';

function makeRow(name: string, total: number) {
  return {
    name,
    displayName: `Display ${name}`,
    shortDescription: 'Short',
    authorId: 'user-1',
    authorName: 'Ada',
    versions: ['1.1.0', '1.0.0'],
    publishedAt: new Date('2026-12-01T00:00:00Z'),
    total: BigInt(total),
  };
}

describe('listPackagesQuery', () => {
  const db = { $queryRaw: vi.fn() };
  const query = makeListPackagesQuery({ db } as never);

  function capturedQuery(): Prisma.Sql {
    const [strings, ...values] = db.$queryRaw.mock.calls[0]!;
    return Prisma.sql(strings as TemplateStringsArray, ...values);
  }

  beforeEach(() => {
    db.$queryRaw.mockReset();
    db.$queryRaw.mockResolvedValue([]);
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

  it('applies the page and limit as LIMIT and OFFSET', async () => {
    await query.execute({ limit: 5, page: 2 });

    expect(capturedQuery().values.slice(-2)).toEqual([5, 10]);
  });

  it('groups the author and counts the total from the window column', async () => {
    db.$queryRaw.mockResolvedValue([makeRow('nw-ext', 7), makeRow('other', 7)]);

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
          versions: ['1.1.0', '1.0.0'],
          publishedAt: new Date('2026-12-01T00:00:00Z'),
        },
        expect.objectContaining({ name: 'other' }),
      ],
    });
  });

  it('counts zero for an empty page', async () => {
    const result = await query.execute({});

    expect(result).toEqual({ count: 0, limit: 20, page: 0, data: [] });
  });
});
