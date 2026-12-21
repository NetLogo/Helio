import type { PackageDetail, PackageListItem, PackageVersion } from "~/features/packages/types";
import type { SubmissionDetail, SubmissionStatus } from "~/features/submissions/types";

export const SWATCH_GROUPS = [
  {
    name: "Neutrals",
    variables: [
      "--color-neutral-white",
      "--color-neutral-lightest",
      "--color-neutral-lighter",
      "--color-neutral-light",
      "--color-neutral",
      "--color-neutral-dark",
      "--color-neutral-darker",
      "--color-neutral-darkest",
      "--color-neutral-darkest-60",
      "--color-page-bg",
    ],
  },
  {
    name: "Accents",
    variables: [
      "--color-primary",
      "--color-netlogo-blue-lightest",
      "--color-netlogo-blue",
      "--color-netlogo-blue-dark",
      "--color-netlogo-blue-darker",
      "--color-coral-lighter",
      "--color-coral-darker",
    ],
  },
  {
    name: "Status",
    variables: [
      "--color-success",
      "--color-info",
      "--color-warning-lighter",
      "--color-warning",
      "--color-warning-dark",
      "--color-warning-darker",
      "--color-danger",
    ],
  },
  {
    name: "Text and borders",
    variables: [
      "--ui-text-highlighted",
      "--ui-text",
      "--ui-text-muted",
      "--ui-text-dimmed",
      "--ui-border",
      "--ui-border-accented",
    ],
  },
] as const;

export const HEADING_SIZES = [
  { tag: "h1", variable: "--h1-size" },
  { tag: "h2", variable: "--h2-size" },
  { tag: "h3", variable: "--h3-size" },
  { tag: "h4", variable: "--h4-size" },
  { tag: "h5", variable: "--h5-size" },
  { tag: "h6", variable: "--h6-size" },
] as const;

export const TEXT_SIZES = [
  { name: "text-lg", variable: "--text-lg" },
  { name: "text-md", variable: "--text-md" },
  { name: "text-base", variable: "--text-base" },
  { name: "text-sm", variable: "--text-sm" },
  { name: "text-xs", variable: "--text-xs" },
] as const;

export const SUBMISSION_STATUSES: ReadonlyArray<SubmissionStatus> = [
  "pending",
  "processing",
  "in_review",
  "approved",
  "rejected",
  "failed",
  "error",
  "canceled",
];

export const LONG_DESCRIPTION = `# GIS Tools

Reads **shapefiles** and *GeoJSON* into patches. See the [GDAL docs](https://gdal.org) for formats.

## Install

1. Download the bundle.
2. Open NetLogo 7.
3. Add \`extensions [ gis ]\` to your model.

- Works with raster and vector data
- Keeps the projection of the source file
  - Nested items stay indented

### Roadmap

- [x] Shapefile import
- [ ] KML import

| Primitive | Reports | Since |
| --- | --- | --- |
| \`gis:load-dataset\` | dataset | 1.0.0 |
| \`gis:apply-coverage\` | nothing | 1.2.0 |

> Large datasets load slowly. Clip them before import.

\`\`\`netlogo
to setup
  let roads gis:load-dataset "roads.shp"
  gis:set-world-envelope gis:envelope-of roads
end
\`\`\`

---

<img src=x onerror="alert(1)"> <script>alert(1)</script>`;

const publishedAt = "2026-11-02T10:00:00.000Z";

export const PACKAGE_VERSION: PackageVersion = {
  name: "gis-tools",
  version: "1.2.0",
  displayName: "GIS Tools",
  shortDescription: "Read shapefiles and GeoJSON into patches.",
  longDescription: LONG_DESCRIPTION,
  homepage: "https://github.com/NetLogo/GIS-Extension",
  license: "GPL-2.0-or-later",
  contributors: ["Ada Lovelace", "Charles Babbage", "Grace Hopper"],
  publishedAt,
  bundleUrl: "data:text/plain,gis-tools-bundle",
  lockfileUrl: "data:text/plain,gis-tools-lockfile",
};

export const PACKAGE_DETAIL: PackageDetail = {
  name: PACKAGE_VERSION.name,
  author: { id: "author-1", name: "Ada Lovelace" },
  latest: PACKAGE_VERSION,
  versions: [
    { version: "1.2.0", publishedAt },
    { version: "1.1.3", publishedAt: "2026-09-14T09:30:00.000Z" },
    { version: "1.0.0", publishedAt: "2026-06-01T15:45:00.000Z" },
  ],
};

export const PACKAGE_ROWS: Array<PackageListItem> = [
  {
    name: "gis-tools",
    displayName: "GIS Tools",
    shortDescription: "Read shapefiles and GeoJSON into patches.",
    author: { id: "author-1", name: "Ada Lovelace" },
    downloads30d: 0,
    versions: ["1.2.0", "1.1.3"],
    publishedAt,
  },
  {
    name: "network-analysis-with-a-deliberately-long-package-name",
    displayName: "Network Analysis",
    shortDescription:
      "Centrality, clustering and shortest paths over link sets, with a description long enough to wrap or truncate on a phone screen.",
    author: { id: "author-2", name: "Bartholomew Featherstonehaugh-Smythe" },
    downloads30d: 0,
    versions: ["3.0.0"],
    publishedAt: "2026-10-20T08:00:00.000Z",
  },
  {
    name: "csv",
    displayName: "CSV",
    shortDescription: "Read and write CSV files.",
    author: { id: "author-3", name: "Grace Hopper" },
    downloads30d: 0,
    versions: [],
    publishedAt: "2026-04-11T12:00:00.000Z",
  },
];

export const PACKAGE_TOTAL = 45;

export function makeSubmission(overrides: Partial<SubmissionDetail> = {}): SubmissionDetail {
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
    bundleUrl: "data:text/plain,gis-tools-bundle",
    lockfileUrl: null,
    ...overrides,
  };
}

export const SUBMISSION_ROWS: Array<SubmissionDetail> = [
  makeSubmission({ id: "sub-1", status: "in_review" }),
  makeSubmission({
    id: "sub-2",
    status: "processing",
    name: "network-analysis-with-a-deliberately-long-package-name",
    version: "3.0.0",
    author: { id: "user-2", name: "Bartholomew Featherstonehaugh-Smythe" },
    shortDescription: "Centrality, clustering and shortest paths over link sets.",
  }),
  makeSubmission({
    id: "sub-3",
    status: "rejected",
    name: "csv",
    version: "0.9.0",
    author: { id: "user-3", name: "Grace Hopper" },
    shortDescription: "Read and write CSV files.",
  }),
];

export const DECIDED_SUBMISSION = makeSubmission({
  id: "sub-4",
  status: "rejected",
  note: "The bundle ships a compiled jar without sources. Add the sources and resubmit.",
  decidedById: "moderator-1",
  decidedAt: "2026-12-02T16:20:00.000Z",
  homepage: "https://example.org/gis-tools",
  lockfileHash: "hash-lockfile",
  lockfileUrl: "data:text/plain,gis-tools-lockfile",
});

export const ACTIONABLE_SUBMISSION = makeSubmission({
  id: "sub-5",
  status: "in_review",
  canCancel: true,
  canDecide: true,
});

export const NETLOGO_RETURN_URL = "http://127.0.0.1:9000/nest/return";
