import { vi } from "vitest";

type SystemRole = "admin" | "moderator" | "user";

export function makeUser(
  overrides: Partial<{
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    systemRole: SystemRole;
  }> = {},
) {
  return {
    id: "user-1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    emailVerified: true,
    image: null,
    systemRole: "user" as SystemRole,
    createdAt: new Date("2026-01-01T00:00:00Z").toISOString(),
    updatedAt: new Date("2026-01-01T00:00:00Z").toISOString(),
    ...overrides,
  };
}

export function makeSession(userId = "user-1") {
  return {
    id: "session-1",
    userId,
    token: "tok",
    expiresAt: "2026-01-02T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ipAddress: null,
    userAgent: null,
  };
}

function makeAuthState(loggedIn = true) {
  if (!loggedIn) {
    return { data: null };
  }
  const user = makeUser();
  return {
    data: { user, session: makeSession(user.id) },
  };
}

type AuthOverrides = {
  loggedIn?: boolean;
  user?: Partial<ReturnType<typeof makeUser>>;
};

export function buildAuthMock({ loggedIn = true, user }: AuthOverrides = {}) {
  const initial = makeAuthState(loggedIn);
  const data = ref(initial.data);

  if (loggedIn && user) {
    data.value = {
      user: { ...makeUser(), ...user },
      session: makeSession(),
    };
  }
  const session = { data };

  const client = {
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
    sendVerificationEmail: vi.fn(),
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
    signOut: vi.fn(),
    changePassword: vi.fn(),
  };

  return { session, client };
}

export type AuthMock = ReturnType<typeof buildAuthMock>;
