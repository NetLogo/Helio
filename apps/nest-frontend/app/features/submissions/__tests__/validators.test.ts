import { describe, expect, it } from "vitest";
import packageRules from "~/features/packages/package-rules.json";
import {
  submissionBundleSchema,
  submissionMetadataSchema,
} from "~/features/submissions/validators";
import { listIssues } from "~~/tests/helpers/zodIssues";

const { limits } = packageRules;

const validMetadata = {
  name: "gis-tools",
  version: "1.2.0",
  displayName: "GIS Tools",
  shortDescription: "Read shapefiles",
  longDescription: "Reads shapefiles into patches.",
  contributors: ["Ada Lovelace", "Grace Hopper"],
  homepage: "https://example.com/gis",
  license: "MIT",
};

function issuesFor(overrides: Record<string, unknown>) {
  return listIssues(submissionMetadataSchema, { ...validMetadata, ...overrides });
}

function refuses(overrides: Record<string, unknown>) {
  return issuesFor(overrides).length > 0;
}

function textOfLength(length: number) {
  return "a".repeat(length);
}

describe("submissionMetadataSchema", () => {
  it("accepts a valid payload", () => {
    expect(submissionMetadataSchema.safeParse(validMetadata).success).toBe(true);
  });

  it("accepts a payload without a homepage", () => {
    const { homepage: _homepage, ...withoutHomepage } = validMetadata;
    expect(submissionMetadataSchema.safeParse(withoutHomepage).success).toBe(true);
  });

  it.each(["7.0.0-beta1", "1.0+build.5", "1.0.0.1"])(
    "refuses the suffixed version %s by pattern only",
    (version) => {
      expect(issuesFor({ version })).toEqual([
        expect.objectContaining({ code: "invalid_format", format: "regex", path: ["version"] }),
      ]);
    },
  );

  it.each(["a", "gis_tools", "on-off_2", "latest", textOfLength(64)])("accepts the name %s", (name) => {
    expect(issuesFor({ name })).toEqual([]);
  });

  it.each(["Gis-Tools", "1gis", "-a", "_a", "a-", "a_", "a--b", "a__b", "a-_b", "a_-b", "a#b"])(
    "refuses the malformed name %s",
    (name) => {
      expect(issuesFor({ name })).toEqual([
        expect.objectContaining({ code: "invalid_format", format: "regex", path: ["name"] }),
      ]);
    },
  );

  it.each(["availability", "false", "netlogo", "nlpm", "no", "null", "off", "on", "search", "true", "yes"])(
    "refuses the reserved name %s",
    (name) => {
      expect(issuesFor({ name })).toEqual([expect.objectContaining({ code: "custom", path: ["name"] })]);
    },
  );

  it.each(["1", "v1.0", "one.two", "01.2.0", "1.02", "1.2.03"])("refuses the version %j by pattern only", (version) => {
    expect(issuesFor({ version })).toEqual([
      expect.objectContaining({ code: "invalid_format", format: "regex", path: ["version"] }),
    ]);
  });

  it("outputs a two-part version as three parts", () => {
    expect(submissionMetadataSchema.safeParse({ ...validMetadata, version: "1.0" }).data?.version).toBe(
      "1.0.0",
    );
  });

  it("outputs a three-part version unchanged", () => {
    expect(
      submissionMetadataSchema.safeParse({ ...validMetadata, version: "3.14.15" }).data?.version,
    ).toBe("3.14.15");
  });

  it("refuses an empty version as required first and as malformed second", () => {
    expect(issuesFor({ version: "" }).map((issue) => issue.code)).toEqual([
      "too_small",
      "invalid_format",
    ]);
  });

  it.each(["name", "version", "displayName", "shortDescription", "longDescription", "license"])(
    "reports an empty %s as a missing value first",
    (field) => {
      expect(issuesFor({ [field]: "" })[0]).toMatchObject({
        code: "too_small",
        minimum: 1,
        path: [field],
      });
    },
  );

  it("refuses a missing license as a type error on license", () => {
    const { license: _license, ...withoutLicense } = validMetadata;
    expect(listIssues(submissionMetadataSchema, withoutLicense)).toEqual([
      expect.objectContaining({ code: "invalid_type", path: ["license"] }),
    ]);
  });

  it("refuses a javascript: homepage by pattern", () => {
    expect(issuesFor({ homepage: "javascript:alert(1)" })).toEqual([
      expect.objectContaining({ code: "invalid_format", format: "regex", path: ["homepage"] }),
    ]);
  });

  it("refuses an empty homepage string instead of treating it as absent", () => {
    expect(issuesFor({ homepage: "" })).toEqual([
      expect.objectContaining({ code: "invalid_format", path: ["homepage"] }),
    ]);
  });

  it("refuses a comma in a contributor by pattern on that contributor", () => {
    expect(issuesFor({ contributors: ["Ada Lovelace", "Lovelace, Ada"] })).toEqual([
      expect.objectContaining({ code: "invalid_format", format: "regex", path: ["contributors", 1] }),
    ]);
  });

  it("refuses an empty contributor as missing first", () => {
    expect(issuesFor({ contributors: [""] })[0]).toMatchObject({
      code: "too_small",
      minimum: 1,
      path: ["contributors", 0],
    });
  });

  it("accepts an empty contributor list", () => {
    expect(refuses({ contributors: [] })).toBe(false);
  });

  it("refuses more contributors than the limit on the list itself", () => {
    const contributors = Array.from({ length: limits.maxContributors + 1 }, (_, i) => `C${i}`);
    expect(issuesFor({ contributors })).toEqual([
      expect.objectContaining({ code: "too_big", maximum: limits.maxContributors, path: ["contributors"] }),
    ]);
  });

  it.each([
    ["name", limits.nameMaxLength],
    ["displayName", limits.displayNameMaxLength],
    ["shortDescription", limits.shortDescriptionMaxLength],
    ["longDescription", limits.longDescriptionMaxLength],
    ["license", limits.licenseMaxLength],
  ])("accepts %s at its limit and refuses one character more as too long", (field, max) => {
    expect(refuses({ [field]: textOfLength(max) })).toBe(false);
    expect(issuesFor({ [field]: textOfLength(max + 1) })).toEqual([
      expect.objectContaining({ code: "too_big", maximum: max, path: [field] }),
    ]);
  });

  it("refuses a version over its limit as too long only", () => {
    expect(issuesFor({ version: `1.0.${"1".repeat(limits.versionMaxLength)}` })).toEqual([
      expect.objectContaining({ code: "too_big", maximum: limits.versionMaxLength, path: ["version"] }),
    ]);
  });

  it("refuses a homepage over its limit as too long", () => {
    const prefix = "https://";
    expect(
      refuses({ homepage: prefix + textOfLength(limits.homepageMaxLength - prefix.length) }),
    ).toBe(false);
    expect(issuesFor({ homepage: prefix + textOfLength(limits.homepageMaxLength) })).toEqual([
      expect.objectContaining({ code: "too_big", maximum: limits.homepageMaxLength, path: ["homepage"] }),
    ]);
  });

  it("refuses a contributor over its limit as too long on that contributor", () => {
    expect(issuesFor({ contributors: [textOfLength(limits.contributorMaxLength + 1)] })).toEqual([
      expect.objectContaining({
        code: "too_big",
        maximum: limits.contributorMaxLength,
        path: ["contributors", 0],
      }),
    ]);
  });
});

describe("submissionBundleSchema", () => {
  function fileOf(name: string, size: number) {
    return new File([new Uint8Array(size)], name);
  }

  it("accepts a zip at the size limit", () => {
    const file = fileOf("bundle.zip", packageRules.bundle.maxSizeBytes);
    expect(submissionBundleSchema.safeParse(file).success).toBe(true);
  });

  it("accepts an upper case extension", () => {
    expect(submissionBundleSchema.safeParse(fileOf("BUNDLE.ZIP", 10)).success).toBe(true);
  });

  it("refuses a zip over the size limit", () => {
    const file = fileOf("bundle.zip", packageRules.bundle.maxSizeBytes + 1);
    expect(listIssues(submissionBundleSchema, file)).toEqual([
      expect.objectContaining({ code: "custom", path: [] }),
    ]);
  });

  it("refuses a file that is not a zip", () => {
    expect(listIssues(submissionBundleSchema, fileOf("bundle.tar.gz", 10))).toEqual([
      expect.objectContaining({ code: "custom", path: [] }),
    ]);
  });

  it("refuses a missing file", () => {
    expect(listIssues(submissionBundleSchema, undefined)).toHaveLength(1);
  });
});
