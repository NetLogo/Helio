import { describe, expect, it, vi } from 'vitest';
import { cancelOpenSubmissionsOnBan } from '#src/lib/auth-ban-hook.ts';
import { mockTransactionManager } from '#src/shared/test/mock-transaction-manager.ts';

function setup() {
  const cancelOpenByAuthor = vi.fn().mockResolvedValue(undefined);
  const deps = {
    transactionManager: mockTransactionManager(),
    submissionRepository: { cancelOpenByAuthor } as unknown as Dependencies['submissionRepository'],
  };
  return { cancelOpenByAuthor, deps };
}

describe('cancelOpenSubmissionsOnBan', () => {
  it('cancels the open submissions of a banned user once', async () => {
    const { cancelOpenByAuthor, deps } = setup();

    await cancelOpenSubmissionsOnBan({ id: 'user-1', banned: true }, deps);

    expect(cancelOpenByAuthor).toHaveBeenCalledOnce();
    expect(cancelOpenByAuthor).toHaveBeenCalledWith(expect.anything(), 'user-1');
  });

  it.each([false, null])('does nothing when banned is %s', async (banned) => {
    const { cancelOpenByAuthor, deps } = setup();

    await cancelOpenSubmissionsOnBan({ id: 'user-1', banned }, deps);

    expect(cancelOpenByAuthor).not.toHaveBeenCalled();
  });

  it('propagates a repository failure so the admin can repeat the ban', async () => {
    const { cancelOpenByAuthor, deps } = setup();
    cancelOpenByAuthor.mockRejectedValue(new Error('database down'));

    await expect(cancelOpenSubmissionsOnBan({ id: 'user-1', banned: true }, deps)).rejects.toThrow(
      'database down',
    );
  });
});
