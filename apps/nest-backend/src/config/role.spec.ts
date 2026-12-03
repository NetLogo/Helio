import { describe, expect, it } from 'vitest';
import { getServerCapabilities, getServerRole, ServerRole } from '#src/config/role.ts';

describe('getServerCapabilities', () => {
  it.each([
    [ServerRole.API, { api: true, worker: false }],
    [ServerRole.WORKER, { api: false, worker: true }],
    [ServerRole.STANDALONE, { api: true, worker: true }],
  ])('gives the %s role exactly its capabilities', (role, capabilities) => {
    expect(getServerCapabilities(role)).toEqual(capabilities);
  });
});

describe('getServerRole', () => {
  it('keeps an explicit role in development', () => {
    expect(getServerRole(ServerRole.API, true)).toBe(ServerRole.API);
  });

  it('keeps an explicit role outside development', () => {
    expect(getServerRole(ServerRole.WORKER, false)).toBe(ServerRole.WORKER);
  });

  it('defaults to standalone in development', () => {
    expect(getServerRole(undefined, true)).toBe(ServerRole.STANDALONE);
  });

  it('refuses to pick a role outside development', () => {
    expect(() => getServerRole(undefined, false)).toThrow('SERVER_ROLE');
  });
});
