import type env from '#src/config/env.ts';
import type cloudflareService from '#src/modules/cloudflare/cloudflare.service.ts';

declare global {
  export interface Dependencies {
    cloudflareConfig: typeof env.cloudflare;
    cloudflareService: ReturnType<typeof cloudflareService>;
  }
}
