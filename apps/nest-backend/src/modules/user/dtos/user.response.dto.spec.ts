import { describe, it, expect, expectTypeOf } from 'vitest';
import build from 'fast-json-stringify';
import { Value } from 'typebox/value';
import { SystemRole } from '#src/modules/user/shared/enums.ts';
import { userResponseDtoSchema, type UserResponseDto } from './user.response.dto.ts';

const user = {
  id: '2355982b-bfb8-488d-bbae-ae5b5ad32d4a',
  name: 'Omar I',
  image: null,
  email: 'omar@example.com',
  emailVerified: true,
  systemRole: 'user',
  createdAt: '2026-05-04T17:11:07.638Z',
  updatedAt: '2026-05-04T17:48:11.046Z',
};

describe('userResponseDtoSchema (response serialization invariant)', () => {
  const stringify = build(userResponseDtoSchema as unknown as Parameters<typeof build>[0]);

  it('preserves every declared field when serializing', () => {
    const serialized = JSON.parse(stringify(user));
    expect(serialized).toMatchObject({
      id: user.id,
      name: user.name,
      image: user.image,
      emailVerified: user.emailVerified,
      systemRole: user.systemRole,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    });
  });

  it('drops fields the schema does not declare', () => {
    expect(JSON.parse(stringify(user)).email).toBeUndefined();
  });

  it.each(Object.values(SystemRole))('accepts the %s role', (systemRole) => {
    expect(Value.Check(userResponseDtoSchema, { ...user, systemRole })).toBe(true);
  });

  it('restricts the optional role to known system roles', () => {
    expectTypeOf<UserResponseDto['systemRole']>().toEqualTypeOf<SystemRole | undefined>();
    expect(Value.Check(userResponseDtoSchema, { ...user, systemRole: 'owner' })).toBe(false);
  });
});
