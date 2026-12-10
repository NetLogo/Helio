import type { UserSeed } from './types.ts';

export const DEV_PASSWORD = 'nest-dev-password';

export const USERS: UserSeed[] = [
  {
    key: 'ada',
    name: 'Ada Okafor',
    email: 'ada@example.com',
    systemRole: 'admin',
    createdDaysAgo: 400,
  },
  {
    key: 'marco',
    name: 'Marco Bianchi',
    email: 'marco@example.com',
    systemRole: 'moderator',
    createdDaysAgo: 380,
  },
  { key: 'priya', name: 'Priya Raman', email: 'priya@example.com', createdDaysAgo: 300 },
  { key: 'liam', name: 'Liam Novak', email: 'liam@example.com', createdDaysAgo: 250 },
  { key: 'sofia', name: 'Sofia Lindgren', email: 'sofia@example.com', createdDaysAgo: 120 },
  { key: 'yusuf', name: 'Yusuf Demir', email: 'yusuf@example.com', createdDaysAgo: 10 },
];
