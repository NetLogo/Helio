import { Type, type Static } from 'typebox';
import { SystemRole } from '#src/modules/user/shared/enums.ts';
import { baseResponseDtoSchema } from '#src/shared/api/response.base.ts';

export const userResponseDtoSchema = Type.Intersect([
  baseResponseDtoSchema,
  Type.Object({
    name: Type.Union([Type.String({ maxLength: 255, examples: ['John Doe'] }), Type.Null()]),
    image: Type.Union([
      Type.String({
        description: "The URL of the user's image",
        examples: ['https://example.com/profile.jpg'],
        format: 'uri',
      }),
      Type.Null(),
    ]),
    emailVerified: Type.Optional(
      Type.Boolean({
        description: 'Indicates whether the user has verified their email address',
      }),
    ),
    systemRole: Type.Optional(
      Type.Enum(SystemRole, {
        type: 'string',
        description: 'System role of the signed-in user.',
        'x-enumDescriptions': {
          user: 'Can list their own submissions.',
          moderator: 'Can review, approve and reject submissions from all users.',
          admin: 'Can moderate submissions and inspect dispatch events.',
        } satisfies Record<SystemRole, string>,
      }),
    ),
  }),
]);

export type UserResponseDto = Static<typeof userResponseDtoSchema>;
