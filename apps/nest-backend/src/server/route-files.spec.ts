import { describe, expect, it } from 'vitest';
import { isRouteFileServed } from '#src/server/route-files.ts';

const userRoute = '/user/user.route.ts';

describe('isRouteFileServed', () => {
  it('serves route files with the api capability', () => {
    expect(isRouteFileServed(userRoute, { api: true })).toBe(true);
  });

  it('serves no route file without the api capability', () => {
    expect(isRouteFileServed(userRoute, { api: false })).toBe(false);
  });

  it('never serves a file that is not a route', () => {
    expect(isRouteFileServed('/user/user.service.ts', { api: true })).toBe(false);
    expect(isRouteFileServed('/user/user.route.spec.ts', { api: true })).toBe(false);
  });
});
