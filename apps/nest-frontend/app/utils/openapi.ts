import type { ErrorStatus, HttpMethod, OkStatus } from "openapi-typescript-helpers";
import type { components, paths } from "~~/shared/types/api";

export type ResponseData<
  M extends Uppercase<HttpMethod>,
  P extends keyof paths,
  ContentType extends string = `${string}/json`,
  StatusCode extends OkStatus | ErrorStatus = OkStatus,
> = paths[P][Lowercase<M>] extends {
  responses: infer R;
}
  ? R extends { [K in StatusCode]?: infer S }
    ? S extends { content?: { [key in ContentType]?: infer D } }
      ? D
      : never
    : never
  : never;

export type ResponseSuccessData<
  M extends Uppercase<HttpMethod>,
  P extends keyof paths,
  ContentType extends string = `${string}/json`,
> = ResponseData<M, P, ContentType, OkStatus>;

export type ApiError = components["schemas"]["def-0"];
