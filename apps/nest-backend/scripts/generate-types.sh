#!/usr/bin/env bash
# Registers the plugins, dependencies and routes without starting storage, pg-boss or a listener,
# dumps the OpenAPI document, then writes the frontend REST client types.
set -euo pipefail

OUTPUT="${CLIENT_TYPES_OUTPUT:-../nest-frontend/shared/types/api.d.ts}"
SPEC_FILE="$(mktemp -t nest-openapi.XXXXXX)"
trap 'rm -f "$SPEC_FILE"' EXIT

echo "Dumping the OpenAPI document…"
SERVER_ROLE=api OPENAPI_OUTPUT="$SPEC_FILE" node --env-file=.env --input-type=module -e "
import path from 'node:path';
import { writeFile } from 'node:fs/promises';
import AutoLoad from '@fastify/autoload';
import { diContainer, fastifyAwilixPlugin } from '@fastify/awilix';
import Fastify from 'fastify';
import { loadDependencies } from '#src/server/di/index.ts';
import { isRouteFileServed } from '#src/server/route-files.ts';
import { addIdFormat } from '#src/shared/utils/validator.util.ts';

const src = path.resolve('src');
const fastify = Fastify({
  logger: { level: 'warn' },
  routerOptions: { ignoreDuplicateSlashes: true },
  ajv: { customOptions: { keywords: ['example', 'x-enumDescriptions'] }, onCreate: addIdFormat },
});
try {
  await fastify.register(AutoLoad, {
    dir: path.join(src, 'server/plugins'),
    dirNameRoutePrefix: false,
    ignorePattern: /\.spec\.ts$/,
  });
  await loadDependencies(diContainer, { logger: fastify.log });
  await fastify.register(fastifyAwilixPlugin, { container: diContainer });
  await fastify.register(AutoLoad, {
    dir: path.join(src, 'modules'),
    dirNameRoutePrefix: false,
    options: { prefix: '/api' },
    indexPattern: /^$/,
    matchFilter: (filePath) => isRouteFileServed(filePath, { api: true }),
  });
  await fastify.ready();
  await writeFile(process.env.OPENAPI_OUTPUT, JSON.stringify(fastify.swagger()));
} finally {
  await fastify.close();
}
process.exit(0);
"

echo "Generating REST client types…"
openapi-typescript "$SPEC_FILE" -o "$OUTPUT"
echo "Done: client types written to ${OUTPUT}"
