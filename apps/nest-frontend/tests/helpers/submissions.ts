import type { SubmissionDetail } from "~/features/submissions/types";

export function makeSubmissionDetail(overrides: Partial<SubmissionDetail> = {}): SubmissionDetail {
  return {
    id: "sub-1",
    status: "pending",
    author: { id: "user-1", name: "Ada Lovelace" },
    name: "gis-tools",
    version: "1.2.0",
    displayName: "GIS Tools",
    shortDescription: "Read shapefiles",
    longDescription: "Reads shapefiles into patches.",
    contributors: ["Ada Lovelace", "Charles Babbage"],
    homepage: null,
    license: "MIT",
    bundleHash: "hash-bundle",
    lockfileHash: null,
    processingResult: null,
    scanResult: null,
    note: null,
    decidedById: null,
    decidedAt: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    canCancel: false,
    canDecide: false,
    existingPackage: null,
    bundleUrl: "https://storage.example.com/bundle.zip?sig=1",
    lockfileUrl: null,
    ...overrides,
  };
}
