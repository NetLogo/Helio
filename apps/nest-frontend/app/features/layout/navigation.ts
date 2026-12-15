import { isModerator } from "~/features/auth/roles";
import { layoutLiterals } from "~/features/layout/literals";
import { moderationPath } from "~/features/moderation/paths";
import { submissionsPath, submitPath } from "~/features/submissions/paths";
import type { User } from "~/plugins/auth";
import { authRoutes } from "~/utils/auth";

export interface Link {
  title: string;
  href: string;
}

export type NavigationLink = Link & { active: boolean };

export function listAccountMenuLinks(user: Pick<User, "systemRole"> | null): Array<Link> {
  const links: Array<Link> = [];
  if (user) {
    links.push({ title: layoutLiterals.links.mySubmissions, href: submissionsPath });
  }
  if (isModerator(user)) {
    links.push({ title: layoutLiterals.links.moderation, href: moderationPath });
  }
  return links;
}

export function listNavigationLinks(currentPath: string): Array<NavigationLink> {
  const links: Array<Link> = [
    { title: layoutLiterals.links.packages, href: authRoutes.packages },
    { title: layoutLiterals.links.submit, href: submitPath },
  ];
  return links.map((link) => ({ ...link, active: arePathnamesCongruent(currentPath, link.href) }));
}

function normalizePathname(pathname: string): string {
  return pathname
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.replace(/\$/, ""))
    .map((segment) => segment.trim().split("#")[0] ?? "")
    .join("/");
}

export function arePathnamesCongruent(currentPath: string, candidatePath: string): boolean {
  return normalizePathname(currentPath) === normalizePathname(candidatePath);
}
