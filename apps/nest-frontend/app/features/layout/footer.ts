import { publishingGuidePath } from "~/features/docs/paths";
import { layoutLiterals } from "~/features/layout/literals";
import type { Link } from "~/features/layout/navigation";
import { submitPath } from "~/features/submissions/paths";
import { authRoutes } from "~/utils/auth";

export interface FooterColumn {
  title: string;
  links: Array<Link>;
}

const links = layoutLiterals.footer.links;

export const FOOTER_COLUMNS: ReadonlyArray<FooterColumn> = [
  {
    title: layoutLiterals.footer.columns.registry,
    links: [
      { title: links.packages, href: authRoutes.packages },
      { title: links.submitPackage, href: submitPath },
      { title: links.publishingGuide, href: publishingGuidePath },
    ],
  },
  {
    title: layoutLiterals.footer.columns.products,
    links: [
      { title: links.netlogoDesktop, href: "https://ccl.northwestern.edu/netlogo/" },
      { title: links.netlogoWeb, href: "https://www.netlogoweb.org/" },
      { title: links.netTango, href: "https://nettango.org/" },
      { title: links.hubNetWeb, href: "https://hubnetweb.org/" },
      { title: links.turtleUniverse, href: "https://turtlesim.com/products/turtle-universe/" },
      { title: links.behaviorSearch, href: "https://www.behaviorsearch.org/" },
      { title: links.netlogoConvert, href: "https://convert.netlogo.org/" },
    ],
  },
  {
    title: layoutLiterals.footer.columns.community,
    links: [
      { title: links.documentation, href: "https://docs.netlogo.org/" },
      { title: links.netlogoForum, href: "https://forum.netlogo.org/" },
      { title: links.modelingCommons, href: "https://modelingcommons.org/" },
      { title: links.netlogoConference, href: "https://conference.netlogo.org/" },
    ],
  },
];

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href);
}
