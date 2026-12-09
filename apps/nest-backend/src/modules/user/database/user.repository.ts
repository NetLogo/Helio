import type { UserRepository } from '#src/modules/user/database/user.repository.port.ts';
import type { UserEntity } from '#src/modules/user/domain/user.types.ts';
import { resolveTransaction } from '#src/shared/db/prisma-transaction.manager.ts';
import type { UserRecord } from './user.record.ts';

export default function userRepository({
  userMapper,
  repositoryBase,
}: Dependencies): UserRepository {
  return {
    ...repositoryBase<UserEntity, UserRecord>({
      tableName: 'user',
      mapper: userMapper,
    }),

    async findByRoles(ctx, roles) {
      const records = await resolveTransaction(ctx).user.findMany({
        // banned is nullable and SQL drops NULL from a "not true" match, so null is listed explicitly
        where: {
          systemRole: { in: [...roles] },
          email: { not: null },
          OR: [{ banned: null }, { banned: false }],
        },
      });
      return records.map((record) => userMapper.toDomain(record));
    },
  };
}
