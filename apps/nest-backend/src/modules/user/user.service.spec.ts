import { UserNotFoundError } from '#src/modules/user/domain/user.errors.ts';
import type { UserEntity } from '#src/modules/user/domain/user.types.ts';
import makeUserService from '#src/modules/user/user.service.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mockPort } from '#src/shared/test/mock-port.ts';
import type { UserRepository } from '#src/modules/user/database/user.repository.port.ts';
import type { TransactionContext } from '#src/shared/db/transaction.port.ts';

function makeUser(overrides: Partial<UserEntity> = {}): UserEntity {
  return {
    id: 'user-1',
    name: 'Test User',
    email: 'test@example.com',
    emailVerified: true,
    image: null,
    systemRole: 'user',
    createdAt: new Date(),
    updatedAt: new Date(),
    banned: null,
    banReason: null,
    banExpires: null,
    role: null,
    ...overrides,
  };
}

describe('userService', () => {
  const userRepository = mockPort<UserRepository>();
  const service = makeUserService({ userRepository } as never);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('findById', () => {
    it('returns an existing user', async () => {
      const user = makeUser();
      userRepository.findOneById.mockResolvedValue(user);

      await expect(service.findById('user-1')).resolves.toBe(user);
    });

    it('throws when the user does not exist', async () => {
      userRepository.findOneById.mockResolvedValue(undefined);

      await expect(service.findById('missing')).rejects.toThrow(UserNotFoundError);
    });
  });

  describe('listModerators', () => {
    it('reads moderators and admins in the caller transaction', async () => {
      const ctx = Object.create(null) as TransactionContext;
      const moderators = [
        makeUser({ systemRole: 'moderator' }),
        makeUser({ id: 'user-2', systemRole: 'admin' }),
      ];
      userRepository.findByRoles.mockResolvedValue(moderators);

      await expect(service.listModerators(ctx)).resolves.toBe(moderators);
      expect(userRepository.findByRoles).toHaveBeenCalledWith(ctx, ['moderator', 'admin']);
    });
  });
});
