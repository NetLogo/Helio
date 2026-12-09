import { UserNotFoundError } from '#src/modules/user/domain/user.errors.ts';
import type { UserEntity } from '#src/modules/user/domain/user.types.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';

export default function makeUserService({ userRepository }: Dependencies) {
  return {
    async findById(userId: string): Promise<UserEntity> {
      const user = await userRepository.findOneById(userId);
      if (!user) throw new UserNotFoundError(userId);
      return user;
    },

    async listModerators(ctx: TransactionContext): Promise<Array<UserEntity>> {
      return userRepository.findByRoles(ctx, ['moderator', 'admin']);
    },
  };
}
