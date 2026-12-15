import { authRoutes } from "~/utils/auth";

export function buildPackagePath(name: string): string {
  return `${authRoutes.packages}/${encodeURIComponent(name)}`;
}

export function buildVersionPath(name: string, version: string): string {
  return `${buildPackagePath(name)}/versions/${encodeURIComponent(version)}`;
}
