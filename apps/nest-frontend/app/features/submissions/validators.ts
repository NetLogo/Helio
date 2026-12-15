import packageRules from "~/features/packages/package-rules.json";
import units from "~/data/units.json";
import { submissionLiterals } from "~/features/submissions/literals";
import { normalizeVersion } from "~/features/submissions/version";

const z = await import("zod");

const { limits, bundle } = packageRules;
const messages = submissionLiterals.validation;

function requiredText(requiredMessage: string, maxLength: number) {
  return z.string().min(1, requiredMessage).max(maxLength, messages.tooLong(maxLength));
}

export const submissionMetadataSchema = z.object({
  name: requiredText(messages.required.name, limits.nameMaxLength)
    .regex(new RegExp(packageRules.namePattern), messages.namePattern)
    .refine((name) => !packageRules.reservedNames.includes(name), messages.nameReserved),
  version: requiredText(messages.required.version, limits.versionMaxLength)
    .regex(new RegExp(packageRules.versionPattern), messages.versionPattern)
    .transform((version) => normalizeVersion(version) ?? version),
  displayName: requiredText(messages.required.displayName, limits.displayNameMaxLength),
  shortDescription: requiredText(messages.required.shortDescription, limits.shortDescriptionMaxLength),
  longDescription: requiredText(messages.required.longDescription, limits.longDescriptionMaxLength),
  contributors: z
    .array(
      requiredText(messages.required.contributor, limits.contributorMaxLength).regex(
        new RegExp(packageRules.contributorPattern),
        messages.contributorComma,
      ),
    )
    .max(limits.maxContributors, messages.tooManyContributors(limits.maxContributors)),
  homepage: z
    .string()
    .max(limits.homepageMaxLength, messages.tooLong(limits.homepageMaxLength))
    .regex(new RegExp(packageRules.homepagePattern), messages.homepagePattern)
    .optional(),
  license: requiredText(messages.required.license, limits.licenseMaxLength),
});

export const submissionBundleSchema = z
  .instanceof(File, { message: messages.bundleRequired })
  .refine(
    (file) => file.name.toLowerCase().endsWith(bundle.extension),
    messages.bundleExtension(bundle.extension),
  )
  .refine(
    (file) => file.size <= bundle.maxSizeBytes,
    messages.bundleTooLarge(bundle.maxSizeBytes / units.bytesPerMegabyte),
  );
