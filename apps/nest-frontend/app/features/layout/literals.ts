export const layoutLiterals = {
  links: {
    packages: "Packages",
    submit: "Submit a package",
    mySubmissions: "My submissions",
    moderation: "Moderation",
  },
  logIn: "Sign in",
  signUp: "Create account",
  signOut: "Sign out",
  accountMenu: "Account menu",
  site: {
    ogSiteName: "NetLogo",
    twitterSite: "netlogo",
  },
  footer: {
    copyright: (year: number) => `© ${year} NetLogo. All rights reserved.`,
    homeAriaLabel: (productName: string) => `Go to the ${productName} home page`,
    columns: {
      registry: "Package Manager",
      products: "Products",
      community: "Community",
    },
    links: {
      packages: "Packages",
      submitPackage: "Submit a package",
      publishingGuide: "Publishing guide",
      netlogoDesktop: "NetLogo Desktop",
      netlogoWeb: "NetLogo Web",
      netTango: "NetTango",
      hubNetWeb: "HubNet Web",
      turtleUniverse: "Turtle Universe",
      behaviorSearch: "BehaviorSearch",
      netlogoConvert: "Auto-Converter",
      documentation: "Documentation",
      netlogoForum: "NetLogo Forum",
      modelingCommons: "Modeling Commons",
      netlogoConference: "NetLogo Conference",
    },
  },
  errorPage: {
    notFoundTitle: "Page not found",
    notFoundDetail: (path: string) => `No page exists at ${path}.`,
    failedTitle: "An error occurred",
    failedDetail: "This page could not be loaded. Please try again in a few minutes.",
    forbiddenTitle: "Access denied",
    forbiddenDetail: (name?: string) =>
      [
        "This page is available to moderators only.",
        name && `You are signed in as ${name}. This account does not have moderator access.`,
        "To request access, contact the NetLogo team.",
      ]
        .filter(Boolean)
        .join(" "),
    back: "Browse packages",
    mySubmissions: "View your submissions",
  },
} as const;
