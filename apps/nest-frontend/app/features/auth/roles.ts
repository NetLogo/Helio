import type { User } from "~/plugins/auth";

const moderatorRoles: ReadonlyArray<string> = ["moderator", "admin"];

export function isModerator(user: Pick<User, "systemRole"> | null | undefined): boolean {
  return !!user?.systemRole && moderatorRoles.includes(user.systemRole);
}
