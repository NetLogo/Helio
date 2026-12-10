import { S3Client } from '@aws-sdk/client-s3';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '#prisma/client';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL']! });
export const prisma = new PrismaClient({ adapter });

export const storage = new S3Client({
  region: process.env['STORE_REGION'] ?? 'auto',
  credentials: {
    accessKeyId: process.env['STORE_ACCESS_KEY']!,
    secretAccessKey: process.env['STORE_SECRET_KEY']!,
  },
  endpoint: process.env['STORE_ENDPOINT'],
  forcePathStyle: true,
});

export const privateBucket = process.env['STORE_PRIVATE_BUCKET']!;
export const publicBucket = process.env['STORE_PUBLIC_BUCKET']!;
