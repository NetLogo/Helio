import type { NuxtError } from "#app";
import httpStatus from "~/data/http-status.json";
import { sharedLiterals } from "~/features/shared/literals";

type ApiResult<T> = { data?: T; error?: unknown; response: Response };

const statusMessages: Partial<Record<number, string>> = sharedLiterals.errors.statusMessages;

export function createApiError(error: ApiError, when?: string, whatNow?: string): NuxtError {
  const { during, correlation } = sharedLiterals.errors;
  const whenString = when ? during(when) : "";
  const correlationString = error.correlationId ? correlation(error.correlationId) : "";
  return createError({
    statusCode: error.statusCode,
    message: [
      [error.message, whenString, correlationString].filter(Boolean).join(" ") + ".",
      whatNow,
    ]
      .filter(Boolean)
      .join(" "),
    data: { ...error },
  });
}

export function getErrorStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object") return undefined;
  const e = error as { statusCode?: number; status?: number; response?: { status?: number } };
  return e.statusCode ?? e.status ?? e.response?.status;
}

function hasMessage(error: unknown): error is Partial<ApiError> & { message: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    typeof (error as { message?: unknown }).message === "string"
  );
}

function toApiError(error: unknown, status: number): ApiError {
  if (hasMessage(error)) {
    return { error: "", correlationId: "", ...error, statusCode: status };
  }
  return {
    statusCode: status,
    message: statusMessages[status] ?? sharedLiterals.errors.unexpectedStatus(status),
    error: "",
    correlationId: "",
  };
}

export function handleApiError<T>({ data, error, response }: ApiResult<T>, when?: string): T {
  if (response.ok) return data as T;
  throw createApiError(toApiError(error, response.status), when, getWhatNow(response.status));
}

function getWhatNow(status: number): string | undefined {
  if (status >= httpStatus.firstServerError) return sharedLiterals.errors.whatNow;
  if (status === httpStatus.unauthorized) return sharedLiterals.errors.logInAgain;
  return undefined;
}
