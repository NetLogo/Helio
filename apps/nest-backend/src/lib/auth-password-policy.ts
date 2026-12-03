import { APIError, createAuthMiddleware } from 'better-auth/api';

const complexityRules = [
  { pattern: /[A-Za-z]/, description: 'at least one letter' },
  { pattern: /[0-9]/, description: 'at least one number' },
  { pattern: /[@$!%*?&]/, description: 'at least one special character (@$!%*?&)' },
  { pattern: /^\S*$/, description: 'no spaces' },
];

const PASSWORD_FIELD_BY_PATH: Record<string, string> = {
  '/sign-up/email': 'password',
  '/reset-password': 'newPassword',
  '/change-password': 'newPassword',
};

export function assertPasswordMeetsComplexity(password: string): void {
  const unmet = complexityRules.filter((rule) => !rule.pattern.test(password));
  if (unmet.length === 0) return;
  throw new APIError('BAD_REQUEST', {
    code: 'PASSWORD_TOO_WEAK',
    message: `Password must contain ${unmet.map((rule) => rule.description).join(', ')}`,
  });
}

export const passwordPolicyHook = createAuthMiddleware(async (ctx) => {
  const field = PASSWORD_FIELD_BY_PATH[ctx.path];
  if (!field) return;
  const password = (ctx.body as Record<string, unknown> | undefined)?.[field];
  if (typeof password === 'string') assertPasswordMeetsComplexity(password);
});
