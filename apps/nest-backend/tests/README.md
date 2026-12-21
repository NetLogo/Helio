# Backend tests

Use Node 24 in `apps/nest-backend`. Configure the development `.env` first. Set `TEST_DATABASE_URL` to a loopback PostgreSQL URL without query parameters, using a local account that can create databases. Adjust the example credentials to match your setup.

```sh
docker compose -f docker-compose.dev.yml up -d --wait postgres seaweedfs
export TEST_DATABASE_URL=postgres://postgres:password@127.0.0.1:5432/postgres
yarn test:unit
yarn test:integration tests/integration
yarn test:e2e
```

Vitest runs unit and database integration tests. Running `yarn test:integration` without the directory filter also requires the Java verifier at `http://127.0.0.1:8000`.

Cucumber runs the Fastify backend in process with real pg-boss jobs and SeaweedFS. Each suite creates a temporary database, applies migrations and drops it during teardown. Cucumber also creates temporary buckets at `TEST_STORAGE_URL` (default `http://127.0.0.1:8333`). Test doubles handle Cloudflare telemetry, Turnstile, verification, malware scanning and email.

CI runs every scenario. To select scenarios locally, run `yarn test:e2e:security`, `yarn test:e2e:integrity`, or `yarn test:e2e:contract`. Combine tags with `yarn test:e2e --tags "@security and @publication"`.
