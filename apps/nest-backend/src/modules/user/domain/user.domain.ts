import { SystemRole } from '#src/modules/user/shared/enums.ts';

export default function userDomain() {
  return {
    formatGreetingName(user: { name: string | null }): string {
      return user.name ?? 'there';
    },

    isAdmin(role: string | null | undefined): boolean {
      return role === SystemRole.admin;
    },
  };
}
