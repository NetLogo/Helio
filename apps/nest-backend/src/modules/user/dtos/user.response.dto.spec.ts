import { describe, it, expect } from 'vitest';
import build from 'fast-json-stringify';
import { Value } from 'typebox/value';
import { userResponseDtoSchema } from './user.response.dto.ts';

const profile = {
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
    const serialized = JSON.parse(stringify(profile));
    expect(serialized).toMatchObject({
      id: profile.id,
      name: profile.name,
      image: profile.image,
      emailVerified: profile.emailVerified,
      systemRole: profile.systemRole,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    });
  });

  it('drops fields the schema does not declare', () => {
    expect(JSON.parse(stringify(profile)).email).toBeUndefined();
  });

  it('accepts the profile shape against the schema', () => {
    expect(Value.Check(userResponseDtoSchema, profile)).toBe(true);
  });
});
