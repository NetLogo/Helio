# Backend tests

Run these commands from `apps/nest-backend` with Node 24. The database suites require a local PostgreSQL user with permission to create databases. Set `TEST_DATABASE_URL` to a loopback connection URL without query parameters. Each suite creates a temporary database, applies the Prisma migrations and drops the database during teardown.

```sh
export TEST_DATABASE_URL=postgres://postgres:password@127.0.0.1:5432/postgres
yarn test:integration tests/integration
yarn test:e2e
```

The E2E suite runs the Fastify application in process and uses real pg-boss jobs. Cloudflare telemetry and S3 bucket health checks are mocked. No Cloudflare credentials or running application server are needed.

Running `yarn test:integration` without a filter also runs the package verifier tests, which require the verifier at `http://127.0.0.1:8000`.
