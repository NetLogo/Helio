import httpStatus from "~/data/http-status.json";
import { layoutLiterals } from "~/features/layout/literals";

const literals = layoutLiterals.errorPage;

type ErrorContext = { path: string; viewerName?: string };
type ErrorPageContent = { title: string; detail: (context: ErrorContext) => string };

const errorPages = {
  forbidden: {
    title: literals.forbiddenTitle,
    detail: ({ viewerName }) => literals.forbiddenDetail(viewerName),
  },
  "not-found": {
    title: literals.notFoundTitle,
    detail: ({ path }) => literals.notFoundDetail(path),
  },
  failed: {
    title: literals.failedTitle,
    detail: () => literals.failedDetail,
  },
} satisfies Record<string, ErrorPageContent>;

export type ErrorKind = keyof typeof errorPages;

export function getErrorKind(status: number | undefined): ErrorKind {
  if (status === httpStatus.forbidden) return "forbidden";
  if (status === httpStatus.notFound) return "not-found";
  return "failed";
}

export function getErrorPage(kind: ErrorKind): ErrorPageContent {
  return errorPages[kind];
}
