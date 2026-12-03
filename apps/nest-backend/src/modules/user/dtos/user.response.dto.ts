import { Type, type Static } from 'typebox';
import { baseResponseDtoSchema } from '#src/shared/api/response.base.ts';

export const userResponseDtoSchema = Type.Intersect([
  baseResponseDtoSchema,
  Type.Object({
    name: Type.Union([Type.String({ maxLength: 255, examples: ['John Doe'] }), Type.Null()]),
    image: Type.Union([
      Type.String({
        description: "The URL of the user's profile image",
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
    systemRole: Type.Optional(Type.String({ description: 'admin | moderator | user' })),
  }),
]);

export type UserResponseDto = Static<typeof userResponseDtoSchema>;
