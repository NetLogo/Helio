import userDomain from '#src/modules/user/domain/user.domain.ts';
import { describe, expect, it } from 'vitest';

const domain = userDomain();

describe('userDomain', () => {
  describe('isAdmin', () => {
    it('returns true for admin', () => {
      expect(domain.isAdmin('admin')).toBe(true);
    });

    it('returns false for non-admin', () => {
      expect(domain.isAdmin('user')).toBe(false);
      expect(domain.isAdmin(null)).toBe(false);
    });
  });
});

describe('formatGreetingName', () => {
  it('greets a user by name', () => {
    expect(domain.formatGreetingName({ name: 'Alice' })).toBe('Alice');
  });

  it('falls back to a neutral greeting when the user has no name', () => {
    expect(domain.formatGreetingName({ name: null })).toBe('there');
  });
});
