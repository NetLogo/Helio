import type { AuthMock } from "./mockUser";

export function withAuthMock<T extends object>(realApp: T, auth: AuthMock | null): T {
  return new Proxy(realApp, {
    get(target, prop) {
      if (prop === "$auth" && auth) {
        return { client: auth.client, session: auth.session };
      }
      return Reflect.get(target, prop);
    },
  });
}
