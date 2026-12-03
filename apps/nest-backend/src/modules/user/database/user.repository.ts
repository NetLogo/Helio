import type { UserRepository } from '#src/modules/user/database/user.repository.port.ts';
import type { UserEntity } from '#src/modules/user/domain/user.types.ts';
import type { UserRecord } from './user.record.ts';

export default function userRepository({
  userMapper,
  repositoryBase,
}: Dependencies): UserRepository {
  return repositoryBase<UserEntity, UserRecord>({
    tableName: 'user',
    mapper: userMapper,
  });
}
