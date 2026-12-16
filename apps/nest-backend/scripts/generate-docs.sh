#!/usr/bin/env bash
# Registers the plugins, dependencies and routes without starting storage, pg-boss or a listener,
# dumps the Swagger docs into a standalone runtime
set -euo pipefail

OUTPUT_DIR="./docs/"

echo "Dumping the Swagger docs"
SERVER_ROLE=api OPENAPI_OUTPUT="$OUTPUT_DIR" node --env-file=.env --input-type=module -e "
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import AutoLoad from '@fastify/autoload';
import { diContainer, fastifyAwilixPlugin } from '@fastify/awilix';
import Fastify from 'fastify';
import { loadDependencies } from '#src/server/di/index.ts';
import { isRouteFileServed } from '#src/server/route-files.ts';
import { addIdFormat } from '#src/shared/utils/validator.util.ts';

const src = path.resolve('src');
const outDir = path.resolve(process.env.OPENAPI_OUTPUT);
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

  const routes = ['api-docs', 'api-docs/openapi.json', 'api-docs/js/scalar.js'];
  for (const route of routes) {
    let res = await fastify.inject({ method: 'GET', url: '/' + route });
    if (res.statusCode >= 300 && res.statusCode < 400) {
      res = await fastify.inject({ method: 'GET', url: res.headers.location });
    }
    if (res.statusCode !== 200) {
      throw new Error('GET /' + route + ' returned ' + res.statusCode);
    }
    const rel = route.replace(/^api-docs\/?/, '') || 'index.html';
    const file = path.join(outDir, rel);
    await mkdir(path.dirname(file), { recursive: true });
    const body = rel === 'index.html' ? res.payload.replaceAll('/api-docs/', './') : res.rawPayload;
    await writeFile(file, body);
    console.log('Wrote ' + path.relative(process.cwd(), file));
  }
} finally {
  await fastify.close();
}
process.exit(0);
"
