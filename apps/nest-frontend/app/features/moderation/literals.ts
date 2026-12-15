export const moderationLiterals = {
  queue: {
    title: "Moderation",
    statusFilter: "Status",
    emptyTitle: "No submissions",
    emptyDescription: (status: string) => `No submissions have the status "${status}".`,
    waiting: (days: number) => {
      if (days === 0) return "Submitted today";
      return days === 1 ? "Waiting for 1 day" : `Waiting for ${days} days`;
    },
    replaces: (version: string) => `Replaces ${version}, published`,
  },
  kind: {
    new: "New package",
    update: "New version",
  },
  context: {
    replaces: "This version replaces",
    publishedOn: ", which was published on",
    sameAuthor: "by the same author.",
    byAuthor: (name: string) => `by ${name}.`,
    viewPackage: (name: string) => `View ${name}`,
    previousBundle: (version: string) => `Download the ${version} bundle`,
    newName: "This is the first version of this package.",
  },
  decision: {
    approve: "Approve",
    reject: "Reject",
    approveTitle: (name: string, version: string) => `Approve ${name} ${version}?`,
    approveDescription: (author: string) =>
      `This version is published on the package page after the automated check passes. ${author} receives an email containing your note.`,
    rejectTitle: (name: string, version: string) => `Reject ${name} ${version}?`,
    rejectDescription: (author: string) =>
      `${author} receives an email containing your note and can submit the package again.`,
    unknownAuthor: "The author",
    noteLabel: "Note to the author",
    approveNoteHint: "Optional",
    approveNotePlaceholder:
      "Add any information for the author, such as suggestions for the next version",
    rejectNoteHelper: "A note to the author is required to reject this submission.",
    rejectNotePlaceholder:
      "State the changes required before this version can be published",
    dismiss: "Cancel",
    confirmApprove: "Approve and publish",
    confirmReject: "Reject submission",
    approved: "Submission approved",
    rejected: "Submission rejected",
    approveFailed: "approve the submission",
    rejectFailed: "reject the submission",
  },
} as const;
