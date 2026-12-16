import { env } from '#src/config/index.ts';
import { initStorage } from '#src/lib/storage.ts';
import { checkServicesHealth } from '#src/server/healthcheck.ts';
import server from '#src/server/index.ts';
import { prisma } from '#src/shared/db/prisma.client.ts';
import { newId } from '#src/shared/utils/id.ts';
import { validateRequestId } from '#src/shared/utils/validate-request-id.ts';
import { addIdFormat } from '#src/shared/utils/validator.util.ts';
import { trace } from '@opentelemetry/api';
import Fastify from 'fastify';

async function init(): Promise<void> {
  const fastify = Fastify({
    logger: {
      level: env.log.level,
      redact: ['headers.authorization'],
      mixin: () => {
        const span = trace.getActiveSpan();
        if (!span) return {};
        const { traceId, spanId } = span.spanContext();
        return { trace_id: traceId, span_id: spanId };
      },
    },
    genReqId: (req) => {
      // header best practice: don't use "x-"
      // https://www.rfc-editor.org/info/rfc6648 and keep it lowercase
      if (validateRequestId(req.headers['request-id'] as string)) {
        return req.headers['request-id'] as string;
      } else {
        return newId();
      }
    },
    routerOptions: {
      ignoreDuplicateSlashes: true,
    },
    ajv: {
      customOptions: {
        keywords: ['example', 'x-enumDescriptions'],
      },
      onCreate: addIdFormat,
    },
    trustProxy: env.trustProxy.addresses,
  });

  // Graceful shutdown: close DB connection when the server shuts down
  fastify.addHook('onClose', async (instance) => {
    instance.log.info('Closing database connection…');
    await prisma.$disconnect();
  });

  // Handle termination signals for graceful shutdown
  const shutDown = async (signal: string): Promise<void> => {
    fastify.log.info(`Received ${signal}, shutting down gracefully…`);
    await fastify.close();
    process.exit(0);
  };
  process.on('SIGTERM', () => {
    shutDown('SIGTERM').catch((error: unknown) => {
      // @ts-expect-error error type is unknown
      fastify.log.error('Error during shutdown:', error);
      process.exit(1);
    });
  });
  process.on('SIGINT', () => {
    shutDown('SIGINT').catch((error: unknown) => {
      // @ts-expect-error error type is unknown
      fastify.log.error('Error during shutdown:', error);
      process.exit(1);
    });
  });

  try {
    await initStorage();
    await checkServicesHealth(fastify.log);
    await server(fastify);
    await fastify.listen({ port: env.server.port, host: env.server.host });
    fastify.log.info('Server is ready');
  } catch (error) {
    fastify.log.error(error);
    process.exit(1);
  }
}

await init();
