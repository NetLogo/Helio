import type { ZodType } from "zod";

type IssueFields = {
  code: string;
  path: PropertyKey[];
  minimum?: unknown;
  maximum?: unknown;
  format?: unknown;
  pattern?: unknown;
  expected?: unknown;
};

export function listIssues(validator: ZodType, input: unknown): IssueFields[] {
  const result = validator.safeParse(input);
  if (result.success) return [];
  return result.error.issues.map((issue) => {
    const fields = issue as unknown as Record<string, unknown>;
    return {
      code: issue.code,
      path: issue.path,
      ...Object.fromEntries(
        ["minimum", "maximum", "format", "pattern", "expected"]
          .filter((key) => key in fields)
          .map((key) => [key, fields[key]]),
      ),
    };
  });
}
