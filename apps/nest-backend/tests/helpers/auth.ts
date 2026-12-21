import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import type { FastifyInstance } from 'fastify';
import type { PrismaClient, SystemRole } from '#prisma/client';

export async function signIn(app: FastifyInstance, db: PrismaClient, role: SystemRole = 'user') {
  const email = `${randomUUID()}@example.test`;
  const password = randomUUID();
  const { id } = await db.user.create({
    data: { email, name: 'Package author', emailVerified: true, systemRole: role },
  });
  await db.account.create({
    data: {
      accountId: id,
      userId: id,
      providerId: 'credential',
      password: await hashPassword(password),
    },
  });
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/sign-in/email',
    payload: { email, password },
  });
  const cookie = response.cookies.map(({ name, value }) => `${name}=${value}`).join('; ');
  if (response.statusCode !== 200 || !cookie) {
    throw new Error(`Test sign-in failed (HTTP ${response.statusCode})`);
  }
  return { id, email, password, cookie };
}
