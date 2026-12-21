export const submitLiterals = {
  seoTitle: "Submit a package",
  heading: "Submit a package",
  description: "Submit a new package or a new version of a package you own.",
  viewSubmissions: "View your submissions",
  placeholders: {
    contributors: "Enter a name and press Enter",
    license: "Select a license",
    licenseSearch: "Search or enter an SPDX identifier",
  },
  hints: {
    name: (max: number) =>
      `Start with a lowercase letter. Use up to ${max} lowercase letters, digits, hyphens, or underscores.`,
    version: "Use semantic versioning.",
    shortDescription: (max: number) =>
      `Describe the package in one sentence of up to ${max} characters.`,
    longDescription: (max: number) =>
      `Describe what the package provides and how a model uses it. Markdown is supported, up to ${max.toLocaleString("en-US")} characters.`,
    displayName: "This name appears as the title of your package page.",
    contributors:
      "Enter one name per contributor. Press Enter or Tab, or type a comma, to add a name.",
    homepage: "Enter the URL of the package homepage.",
    license: "Select an SPDX license identifier.",
    bundle: (megabytes: number) => `Upload a zip file of up to ${megabytes} MB.`,
    nameGuide: "Naming guidelines",
    versionGuide: "Versioning guide",
    descriptionGuide: "Writing a description",
    licenseGuide: "Choosing a license",
    bundleLayoutLink: "View the bundle layout guide",
  },
  optional: "Optional",
  license: {
    commonGroup: "Common licenses",
    allGroup: "All licenses",
    custom: (value: string) => `Use ${value} as entered`,
    customNote: "Not a recognized SPDX identifier",
  },
  bundleBrowse: { button: "Select a zip file", drop: "or drag and drop the file here" },
  failedTitle: "Your submission could not be sent",
  unreachable:
    "The NetLogo Package Manager could not be reached. Check your network connection and try again.",
  availability: {
    name: {
      available: "This name is available",
      owned: "This adds a version to your existing package.",
      taken: "This name is already used by a package of another author.",
      takenLink: (name: string) => `View ${name}`,
    },
    version: {
      free: (version: string) => `Version ${version} is available`,
      taken: (version: string) => `Version ${version} is already published.`,
      takenLink: "View all versions",
    },
  },
} as const;
