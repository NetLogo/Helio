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
      name: "Enter a package name.",
      version: "Enter a version number.",
      displayName: "Display name is required.",
      shortDescription: "Short description is required.",
      longDescription: "Long description is required.",
      contributor: "Contributor name is required.",
      license: "License is required. Select a license.",
    },
    tooLong: (max: number) => `Must not exceed ${max} characters.`,
    namePattern:
      "Start with a lowercase letter. Use lowercase letters and digits, with a single hyphen or underscore between words.",
    nameReserved: "This name is reserved.",
    versionPattern: "Enter a version number in the form major.minor.patch, such as 1.2.0.",
    contributorComma: "A contributor name cannot contain a comma.",
    tooManyContributors: (max: number) => `A maximum of ${max} contributors is permitted.`,
    homepagePattern: "Enter a URL that starts with http:// or https://.",
    bundleRequired: "Upload your package as a ZIP file.",
    bundleExtension: (extension: string) =>
      `The bundle must be a ${extension} file. Select a different file.`,
    bundleTooLarge: (megabytes: number) => `Your ZIP file is too large. Upload one that is ${megabytes} MB or smaller.`,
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
      "We received your package. You can track its progress in My submissions.",
    dismissReceived: "Dismiss",
  },
  strip: {
    pending: {
      title: "Your package is waiting for an automated check",
      body: "We will check your bundle automatically. If it passes, a moderator will review your package.",
    },
    processing: {
      title: "We are checking your bundle",
      body: "If your bundle passes the automated check, a moderator will review your package.",
    },
    in_review: {
      title: "Awaiting moderator review",
      body: "You will receive an email when a moderator approves or rejects your package. We will publish this version immediately upon approval.",
    },
    approved: {
      title: "Approved and published",
      body: "You can now view this version on your package page.",
    },
    rejected: {
      title: "A moderator rejected this submission",
      body: "Read the moderator's note and update your package. We filled in the form with your previous details. Upload a new bundle and submit it again.",
    },
    failed: {
      title: "The automated check failed",
    },
    error: {
      title: "A system error interrupted the automated check",
      body: "You do not need to change your package. Try submitting it again later. If the problem continues, contact the NetLogo team.",
    },
  },
  rejectedOn: "A moderator rejected this submission on",

  mySubmissions: {
    title: "My submissions",
    statusFilter: "Status",
    allStatuses: "All statuses",
    emptyTitle: "No submissions",
    emptyDescription: "Once you submit a package, you can track its review status here.",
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
      "If you cancel, we will stop the review and will not publish this version. You can submit the same version again later.",
    cancelConfirm: "Cancel submission",
    cancelDismiss: "Keep submission",
    canceled: "Submission canceled",
    cancelFailed: "cancel the submission",
  },
} as const;
