const by = "by";
const unknownAuthor = "an unknown author";

export const sharedLiterals = {
  errors: {
    statusMessages: {
      401: "Your session has expired",
      413: "The file exceeds the maximum upload size",
      502: "The server could not be reached",
      503: "The service is currently unavailable",
      504: "The server did not respond in time",
    },
    unexpectedStatus: (status: number) => `The server returned an unexpected response (status ${status})`,
    whatNow:
      "Please try again later. If the problem persists, contact the NetLogo team by email, on GitHub, or on the NetLogo Forum.",
    logInAgain: "Please sign in again.",
    during: (when: string) => `while ${when}`,
    correlation: (id: string) => `(correlation ID: ${id})`,
  },
  toast: {
    actionFailed: (action: string) => `Unable to ${action}`,
  },
  boundary: {
    errorTitle: "An error occurred",
    unexpectedError: "An unexpected error occurred.",
    emptyTitle: "No results",
    errorMessage: "Your request could not be completed. Please try again.",
    tryAgain: "Try again",
  },
  separator: "•",
  author: {
    by,
    unknown: unknownAuthor,
  },
  rows: {
    byAuthor: (name: string | null) => `${by} ${name ?? unknownAuthor}`,
    version: (version: string) => version,
  },
} as const;
