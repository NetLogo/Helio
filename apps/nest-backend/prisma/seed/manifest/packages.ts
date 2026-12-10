import type { PackageSeed } from './types.ts';

export const PACKAGES: PackageSeed[] = [
  {
    name: 'csv-tools',
    author: 'priya',
    metadata: {
      displayName: 'CSV Tools',
      shortDescription: 'Read and write CSV files from NetLogo procedures.',
      longDescription: `# CSV Tools

Helpers for moving tabular data in and out of a model.

## Procedures

- \`csv-read-rows\` reads a file into a list of lists
- \`csv-write-rows\` writes a list of lists back out
- \`csv-header\` returns the first row only

> Quoted fields and embedded commas are handled; multiline fields are not.

\`\`\`
let rows csv-read-rows "data/population.csv"
\`\`\`
`,
      homepage: 'https://github.com/example/csv-tools',
      license: 'MIT',
      contributors: ['Priya Raman'],
    },
    versions: [
      {
        version: '1.0.0',
        bundle: { fixture: 'csv-tools-1.0.0.zip' },
        decidedBy: 'marco',
        createdDaysAgo: 200,
      },
      {
        version: '1.1.0',
        bundle: { fixture: 'csv-tools-1.1.0.zip' },
        decidedBy: 'ada',
        createdDaysAgo: 90,
        contributors: ['Priya Raman', 'Liam Novak'],
      },
    ],
  },
  {
    name: 'vector-math',
    author: 'liam',
    metadata: {
      displayName: 'Vector Math',
      shortDescription: '2D vector arithmetic for headings, forces and velocities.',
      longDescription: `Vector operations on two-element lists.

1. \`vec-add\`, \`vec-sub\`, \`vec-scale\`
2. \`vec-length\` and \`vec-normalize\`
3. \`vec-heading\` converts a vector to a NetLogo heading

Useful for flocking and physics models.
`,
      license: 'Apache-2.0',
      contributors: ['Liam Novak'],
    },
    versions: [
      {
        version: '0.1.0',
        bundle: { fixture: 'vector-math-0.1.0.zip' },
        decidedBy: 'marco',
        createdDaysAgo: 180,
      },
      {
        version: '0.2.0',
        bundle: { fixture: 'vector-math-0.2.0.zip' },
        decidedBy: 'marco',
        createdDaysAgo: 60,
        unpublished: true,
      },
      {
        version: '0.2.1',
        bundle: { fixture: 'vector-math-0.2.1.zip' },
        decidedBy: 'ada',
        createdDaysAgo: 58,
      },
    ],
  },
  {
    name: 'network-layouts',
    author: 'priya',
    metadata: {
      displayName: 'Network Layouts',
      shortDescription: 'Circle, grid and force-directed layouts for link networks.',
      longDescription: `Layouts beyond the built-in \`layout-spring\`:

- **circle**: evenly spaced around a radius
- **grid**: rows and columns, sorted by a reporter
- **force**: Fruchterman-Reingold with a cooling schedule
`,
      homepage: 'https://example.org/network-layouts',
      license: 'GPL-3.0-or-later',
      contributors: ['Priya Raman', 'Sofia Lindgren'],
    },
    versions: [
      {
        version: '2.0.0',
        bundle: { fixture: 'network-layouts-2.0.0.zip' },
        decidedBy: 'ada',
        createdDaysAgo: 75,
      },
    ],
  },
  {
    name: 'gis-helpers',
    author: 'sofia',
    metadata: {
      displayName: 'GIS Helpers',
      shortDescription: 'Shortcuts around the GIS extension for common raster tasks.',
      longDescription: `Wraps a few repetitive GIS extension patterns:

- loading a raster onto patches in one call
- sampling a raster at turtle positions
- reprojecting the world envelope
`,
      license: 'MIT',
      contributors: ['Sofia Lindgren'],
    },
    versions: [
      {
        version: '1.0.0',
        bundle: { fixture: 'gis-helpers-1.0.0.zip' },
        decidedBy: 'marco',
        createdDaysAgo: 40,
      },
    ],
  },
  {
    name: 'random-walks',
    author: 'liam',
    metadata: {
      displayName: 'Random Walks',
      shortDescription: 'Levy flights, correlated walks and biased walks for turtles.',
      longDescription: `Movement procedures for foraging and diffusion models.

| Walk | Procedure |
| --- | --- |
| Levy flight | \`levy-step\` |
| Correlated | \`correlated-step\` |
| Biased | \`biased-step\` |
`,
      license: 'BSD-3-Clause',
      contributors: ['Liam Novak'],
    },
    versions: [
      {
        version: '0.9.0',
        bundle: { fixture: 'random-walks-0.9.0.zip' },
        decidedBy: 'ada',
        createdDaysAgo: 20,
      },
    ],
  },
];
