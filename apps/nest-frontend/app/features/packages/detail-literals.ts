import { sharedLiterals } from "~/features/shared/literals";

export const packageDetailLiterals = {
  packageNotFound: "Package not found",
  versionNotFound: "Version not found",
  published: "Published",
  fields: {
    license: "License",
    homepage: "Homepage",
    contributors: "Contributors",
    version: "Version",
    published: "Published",
    lastPublish: "Last published",
  },
  submitNewVersion: "Submit a new version",
  backToPackage: "Back to package",
  downloads: {
    heading: "Downloads",
    bundle: "Bundle",
    viewInNetLogo: "View in NetLogo",
    copyUrl: (file: string) => `Copy the ${file} URL`,
    copied: "Copied",
  },
  longDescriptionHeading: "About",
  tabs: {
    about: "About",
    versions: (count: number) => (count === 1 ? "1 version" : `${count} versions`),
  },
  versions: {
    heading: "Versions",
    version: "Version",
    published: "Published",
    actions: "Moderation",
  },
  unpublish: {
    open: "Unpublish",
    moderatorBadge: "Moderator",
    title: (name: string, version: string) => `Unpublish ${name} ${version}?`,
    lead: (author: string | null) =>
      `This version is being unpublished by a moderator. The package author is ${author ?? sharedLiterals.author.unknown}.`,
    consequences: [
      "This version is removed from the NetLogo Package Manager and can no longer be downloaded.",
      "This version number cannot be used again for this package.",
      "The author is not notified by email.",
    ],
    confirmNameLabel: { before: "Enter", after: "to confirm" },
    confirmNameHelper: "The package name must match exactly.",
    dismiss: "Cancel",
    confirm: (version: string) => `Unpublish ${version}`,
    done: "Version unpublished",
    failed: "unpublish this version",
  },
} as const;
