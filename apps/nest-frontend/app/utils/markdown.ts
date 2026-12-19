import type { Element, Root } from "hast";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { visit } from "unist-util-visit";

const EXTERNAL_LINK_PROPERTIES = { target: "_blank", rel: ["noopener", "noreferrer", "nofollow"] };

function isExternalHref(href: unknown): boolean {
  return typeof href === "string" && /^(https?:)?\/\//i.test(href);
}

function rehypeExternalLinks() {
  return (tree: Root) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName === "a" && isExternalHref(node.properties.href)) {
        Object.assign(node.properties, EXTERNAL_LINK_PROPERTIES);
      }
    });
  };
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype)
  .use(rehypeSanitize, defaultSchema)
  .use(rehypeExternalLinks)
  .use(rehypeStringify);

export function parseMarkdown(source: string) {
  return processor.run(processor.parse(source));
}

export function stringifyMarkdown(tree: Root): string {
  return processor.stringify(tree);
}

export async function renderMarkdown(source: string): Promise<string> {
  return stringifyMarkdown(await parseMarkdown(source));
}
