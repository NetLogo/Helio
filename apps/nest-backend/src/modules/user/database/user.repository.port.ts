import type { UserEntity } from '#src/modules/user/domain/user.types.ts';
import type { SystemRole } from '#src/modules/user/shared/enums.ts';
import type { RepositoryPort } from '#src/shared/db/repository.port.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';

export interface UserRepository extends RepositoryPort<UserEntity> {
  // Banned users and users without an email are left out: they cannot act on a notification
  findByRoles: (
    ctx: TransactionContext,
    roles: ReadonlyArray<SystemRole>,
  ) => Promise<Array<UserEntity>>;
}
