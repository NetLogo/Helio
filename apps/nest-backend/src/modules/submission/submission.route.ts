import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Viewer } from '#src/modules/submission/domain/submission.types.ts';
import { parseSubmissionMetadata } from '#src/modules/submission/dtos/submission-metadata.dto.ts';
import { submissionPaginatedResponseSchema } from '#src/modules/submission/dtos/submission.paginated.response.dto.ts';
import {
  submissionDetailResponseDtoSchema,
  submissionResponseDtoSchema,
} from '#src/modules/submission/dtos/submission.response.dto.ts';
import {
  approveSubmissionBodySchema,
  rejectSubmissionBodySchema,
  submissionIdParamsSchema,
  submissionListQuerySchema,
  submissionUploadFieldsSchema,
  type SubmissionUploadFields,
} from '#src/modules/submission/submission.schemas.ts';
import { paginatedQueryBase } from '#src/shared/ddd/query.base.ts';
import { ForbiddenException, UnauthorizedException } from '#src/shared/exceptions/index.ts';
import { requireAuth } from '#src/shared/hooks/require-auth.ts';
import { requireRole } from '#src/shared/hooks/require-role.ts';
import { requireTurnstile } from '#src/shared/hooks/require-turnstile.ts';
import { resolveFile } from '#src/shared/hooks/resolve-file.ts';

function readViewer(request: FastifyRequest): Viewer {
  if (!request.user) throw new UnauthorizedException('Authentication required');
  return { id: request.user.id, systemRole: request.user.systemRole };
}

export default async function submissionRoutes(fastify: FastifyInstance) {
  const { submissionService, submissionMapper, turnstile } = fastify.diContainer.cradle;
  const routes = fastify.withTypeProvider<TypeBoxTypeProvider>();
  const requireModerator = requireRole('moderator', 'admin');

  routes.post(
    '/v1/submissions',
    {
      schema: {
        consumes: ['multipart/form-data'],
        response: { 201: submissionResponseDtoSchema },
        tags: ['Submission'],
        description:
          'Submit a package version: a metadata JSON text field, then the zip bundle as the file part. Requires a Turnstile token in the cf-turnstile-response header.',
      },
      // Turnstile runs before resolveFile so a refused token never reads the upload.
      preHandler: [
        requireAuth,
        async (request) => {
          if (!request.user?.emailVerified)
            throw new ForbiddenException('Verify your email before submitting a package');
        },
        requireTurnstile(turnstile),
        resolveFile({
          allowedMimeTypes: ['application/zip'],
          requireDetectedType: true,
          fieldsSchema: submissionUploadFieldsSchema,
        }),
      ],
    },
    async (request, reply) => {
      const viewer = readViewer(request);
      const { buffer, filename, mimetype, values } = request.uploadedFile;
      const metadata = parseSubmissionMetadata((values as SubmissionUploadFields).metadata);
      const entity = await submissionService.create(viewer.id, metadata, {
        filename,
        buffer,
        contentType: mimetype,
      });
      return reply.code(201).send(submissionMapper.toResponse(entity, viewer));
    },
  );

  routes.get(
    '/v1/submissions',
    {
      schema: {
        querystring: submissionListQuerySchema,
        response: { 200: submissionPaginatedResponseSchema },
        tags: ['Submission'],
        description:
          'List submissions, newest first unless order is asc. Users see their own; moderators and admins see all.',
      },
      preHandler: [requireAuth],
    },
    async (request) => {
      const viewer = readViewer(request);
      const { limit, page, status, authorId, order } = request.query;
      const result = await submissionService.list(
        viewer,
        { status, authorId },
        paginatedQueryBase({
          limit,
          page,
          ...(order && { orderBy: { field: 'createdAt', param: order } }),
        }),
      );
      return {
        ...result,
        data: result.data.map((item) => submissionMapper.toListItemResponse(item, viewer)),
      };
    },
  );

  routes.get(
    '/v1/submissions/:id',
    {
      schema: {
        params: submissionIdParamsSchema,
        response: { 200: submissionDetailResponseDtoSchema },
        tags: ['Submission'],
        description: 'Get a submission with presigned bundle and lockfile URLs.',
      },
      preHandler: [requireAuth],
    },
    async (request) => {
      const viewer = readViewer(request);
      return submissionMapper.toDetailResponse(
        await submissionService.findById(viewer, request.params.id),
        viewer,
      );
    },
  );

  routes.post(
    '/v1/submissions/:id/cancel',
    {
      schema: {
        params: submissionIdParamsSchema,
        response: { 200: submissionResponseDtoSchema },
        tags: ['Submission'],
        description: 'Cancel an open submission. Author only.',
      },
      preHandler: [requireAuth],
    },
    async (request) => {
      const viewer = readViewer(request);
      return submissionMapper.toResponse(
        await submissionService.cancel(request.params.id, viewer.id),
        viewer,
      );
    },
  );

  routes.post(
    '/v1/submissions/:id/approve',
    {
      schema: {
        params: submissionIdParamsSchema,
        body: approveSubmissionBodySchema,
        response: { 200: submissionResponseDtoSchema },
        tags: ['Submission'],
        description: 'Approve a submission in review. Moderators and admins only.',
      },
      preHandler: [requireAuth, requireModerator],
    },
    async (request) => {
      const viewer = readViewer(request);
      const entity = await submissionService.approve(
        request.params.id,
        viewer.id,
        request.body?.note,
      );
      return submissionMapper.toResponse(entity, viewer);
    },
  );

  routes.post(
    '/v1/submissions/:id/reject',
    {
      schema: {
        params: submissionIdParamsSchema,
        body: rejectSubmissionBodySchema,
        response: { 200: submissionResponseDtoSchema },
        tags: ['Submission'],
        description: 'Reject a submission in review with a note. Moderators and admins only.',
      },
      preHandler: [requireAuth, requireModerator],
    },
    async (request) => {
      const viewer = readViewer(request);
      const entity = await submissionService.reject(
        request.params.id,
        viewer.id,
        request.body.note,
      );
      return submissionMapper.toResponse(entity, viewer);
    },
  );
}
