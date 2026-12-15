export const packageLiterals = {
  when: {
    fetchPackages: "loading packages",
    fetchPackage: "loading the package",
    fetchPackageVersion: "loading the package version",
    unpublishPackageVersion: "unpublishing the package version",
    checkPublishable: "checking the package name",
  },
  list: {
    seoTitle: "Packages",
    seoDescription: "Browse and search packages published on the NetLogo Package Manager.",
    heading: "Packages",
    searchPlaceholder: "Search packages",
    searchButton: "Search",
    emptyTitle: "No packages available",
    emptyDescription: "Packages are listed here after publication.",
    noMatchesTitle: "No matching packages",
    noMatchesDescription: (keyword: string) => `No packages match "${keyword}". Check the spelling or use a shorter search term.`,
    published: "Published",
    suggestionsLabel: "Package suggestions",
  },
} as const;
