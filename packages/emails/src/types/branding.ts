export interface Branding {
  productName: string;
  brandColor: string;
  lightHeader?: boolean;
  linkColor?: string;
  logoUrl?: string;
  supportEmail: string;
}

export const PREVIEW_BRANDING: Branding = {
  productName: "NetLogo",
  brandColor: "#4e3bdd",
  logoUrl: "https://placehold.co/120x32/4e3bdd/ffffff?text=NetLogo",
  supportEmail: "feedback@ccl.northwestern.edu",
};
