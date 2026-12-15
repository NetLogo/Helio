import commonLicenseIds from "~/features/shared/common-licenses.json";
import externalLinks from "~/data/external-links.json";
import licenses from "~/features/shared/licenses.json";

export type LicenseOption = { label: string; value: string };
export type LicenseGroupLabel = { type: "label"; label: string; value?: never };
export type LicenseGroupLabels = { common: string; all: string };

const listedOptions: ReadonlyArray<LicenseOption> = licenses.map(({ id, label }) => ({
  label,
  value: id,
}));

const spdxIds: ReadonlySet<string> = new Set(listedOptions.map(({ value }) => value));
const commonIds: ReadonlySet<string> = new Set(commonLicenseIds);

const commonOptions = commonLicenseIds.flatMap((id) =>
  listedOptions.filter(({ value }) => value === id),
);
const otherOptions = listedOptions.filter(({ value }) => !commonIds.has(value));

export function isSpdxLicense(license: string): boolean {
  return spdxIds.has(license);
}

export function listLicenseGroups(
  current: string,
  labels: LicenseGroupLabels,
): Array<Array<LicenseOption | LicenseGroupLabel>> {
  const isCustom = current !== "" && !isSpdxLicense(current);
  return [
    [{ type: "label", label: labels.common }, ...commonOptions],
    [
      { type: "label", label: labels.all },
      ...otherOptions,
      ...(isCustom ? [{ label: current, value: current }] : []),
    ],
  ];
}

export function buildLicenseUrl(license: string): string | null {
  return isSpdxLicense(license) ? `${externalLinks.spdxLicense}${license}.html` : null;
}
