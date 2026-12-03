import type { User } from '#prisma/index';
import type { SystemRole } from '#src/modules/user/shared/enums.ts';

export type UserEntity = User;

export type UpdateUserProfileProps = {
  systemRole?: SystemRole;
  image?: string | null;
};
