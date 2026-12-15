export const submissionLiterals = {
  when: {
    submit: "submitting the package",
    fetchSubmissions: "loading submissions",
    fetchSubmission: "loading the submission",
    cancel: "canceling the submission",
    approve: "approving the submission",
    reject: "rejecting the submission",
  },
  statusLabels: {
    pending: "Pending",
    processing: "Processing",
    in_review: "In review",
    approved: "Approved",
    rejected: "Rejected",
    failed: "Check failed",
    error: "Processing error",
    canceled: "Canceled",
  },
  fields: {
    name: "Package name",
    version: "Version number",
    displayName: "Display name",
    shortDescription: "Short description",
    longDescription: "Long description",
    contributors: "Contributors",
    homepage: "Homepage",
    license: "License",
    bundle: "Bundle",
    turnstile: "Browser check",
  },
  validation: {
    required: {
      name: "Package name is required.",
      version: "Version number is required.",
      displayName: "Display name is required.",
      shortDescription: "Short description is required.",
      longDescription: "Long description is required.",
      contributor: "Contributor name is required.",
      license: "License is required. Select a license.",
    },
    tooLong: (max: number) => `Must not exceed ${max} characters.`,
    namePattern: "Use only lowercase letters, digits, and single hyphens.",
    nameReserved: "This name is reserved.",
    versionPattern: "Enter a version number in the form major.minor.patch, such as 1.2.0.",
    contributorComma: "A contributor name cannot contain a comma.",
    tooManyContributors: (max: number) => `A maximum of ${max} contributors is permitted.`,
    homepagePattern: "Enter a URL that starts with http:// or https://.",
    bundleRequired: "A bundle is required. Select a zip file.",
    bundleExtension: (extension: string) =>
      `The bundle must be a ${extension} file. Select a different file.`,
    bundleTooLarge: (megabytes: number) => `The bundle must not exceed ${megabytes} MB.`,
    turnstileRequired: "Complete the browser check to continue.",
  },
  form: {
    submit: "Submit for review",
    issues: (count: number, field: string) =>
      count === 1
        ? `1 field requires correction: ${field}`
        : `${count} fields require correction, starting with ${field}`,
    turnstileFailed: "The browser check failed. Please try again.",
    turnstileUnavailable: "The browser check is unavailable. Please try again in a few minutes.",
  },
  detail: {
    returnToNetLogo: "Return to NetLogo",
    cancel: "Cancel submission",
    submitFixed: "Submit a corrected version",
    submitAgain: "Submit again",
    viewPackage: (name: string) => `View ${name}`,
    received:
      "Your submission has been received. It undergoes an automated check before a moderator reviews it.",
    dismissReceived: "Dismiss",
  },
  strip: {
    pending: {
      title: "Your bundle is being checked",
      body: "An automated check runs first. A moderator then reviews the submission.",
    },
    processing: {
      title: "Your bundle is being checked",
      body: "An automated check runs first. A moderator then reviews the submission.",
    },
    in_review: {
      title: "Awaiting moderator review",
      body: "An email is sent when your submission is approved or rejected. The version is published on the package page upon approval.",
    },
    approved: {
      title: "Approved and published",
      body: "This version is published on the package page.",
    },
    rejected: {
      title: "A moderator rejected this submission",
      body: "Review the moderator's note, update your package, and submit it again. The form is prefilled with the details of this submission, so only a new bundle is required.",
    },
    failed: {
      title: "The automated check failed",
    },
    error: {
      title: "Processing failed because of a system error",
      body: "No change to your package is required. Submit it again later, or contact the NetLogo team if the problem persists.",
    },
  },
  rejectedOn: "A moderator rejected this submission on",

  mySubmissions: {
    title: "My submissions",
    statusFilter: "Status",
    allStatuses: "All statuses",
    emptyTitle: "No submissions",
    emptyDescription: "Your submitted packages are listed here with their review status.",
    submitPackage: "Submit a package",
    submitted: "Submitted",
  },
  submissionPage: {
    title: (name: string, version: string) => `${name} ${version}`,
    notFound: "Submission not found",
    notFoundDescription: "This submission does not exist, or you do not have access to it.",
    submittedAt: "Submitted",
    decidedAt: "Decided",
    automatedNote: "Automated check results",
    moderatorNote: "Note from the moderator",
    cancelTitle: "Cancel this submission?",
    cancelDescription:
      "This submission will not be reviewed or published. You can submit the same version again later.",
    cancelConfirm: "Cancel submission",
    cancelDismiss: "Keep submission",
    canceled: "Submission canceled",
    cancelFailed: "cancel the submission",
  },
} as const;
