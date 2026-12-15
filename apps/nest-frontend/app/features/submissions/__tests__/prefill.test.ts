import { describe, expect, it } from "vitest";
import { pickSubmissionMetadata } from "~/features/submissions/prefill";
import type { SubmissionDetail } from "~/features/submissions/types";

function makeDetail(overrides: Partial<SubmissionDetail> = {}) {
  return {
    id: "s-1",
    status: "rejected",
    name: "gis-tools",
    version: "1.2.0",
    displayName: "GIS Tools",
    shortDescription: "Read shapefiles",
    longDescription: "Reads shapefiles into patches.",
    contributors: ["Ada Lovelace"],
    homepage: "https://example.com",
    license: "MIT",
    createdAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  } as unknown as SubmissionDetail;
}

describe("pickSubmissionMetadata", () => {
  it("keeps exactly the fields a new submission asks for", () => {
    expect(pickSubmissionMetadata(makeDetail())).toEqual({
      name: "gis-tools",
      version: "1.2.0",
      displayName: "GIS Tools",
      shortDescription: "Read shapefiles",
      longDescription: "Reads shapefiles into patches.",
      contributors: ["Ada Lovelace"],
      homepage: "https://example.com",
      license: "MIT",
    });
  });

  it("copies the contributors so editing the form leaves the submission alone", () => {
    const detail = makeDetail();

    const metadata = pickSubmissionMetadata(detail);
    metadata.contributors.push("Grace Hopper");

    expect(detail.contributors).toEqual(["Ada Lovelace"]);
  });

  it("turns a null homepage into an absent one", () => {
    const metadata = pickSubmissionMetadata(makeDetail({ homepage: null }));

    expect(metadata.homepage).toBeUndefined();
  });
});
