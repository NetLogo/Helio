import type { ServerCapabilities } from '#src/config/role.ts';

const routeFilePattern = /\.(route|resolver)\.ts$/;

export function isRouteFileServed(
  filePath: string,
  capabilities: Pick<ServerCapabilities, 'api'>,
): boolean {
  return routeFilePattern.test(filePath) && capabilities.api;
}
