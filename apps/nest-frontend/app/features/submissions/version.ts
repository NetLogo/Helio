import packageRules from "~/features/packages/package-rules.json";

const versionPattern = new RegExp(packageRules.versionPattern);

export function normalizeVersion(input: string): string | null {
  if (!versionPattern.test(input)) return null;
  return input.split(".").length === 2 ? `${input}.0` : input;
}
