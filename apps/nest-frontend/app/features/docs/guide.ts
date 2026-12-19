import type { TocLink } from "@nuxt/content";
import type { Element, Root } from "hast";
import { visit } from "unist-util-visit";
import { parseMarkdown, stringifyMarkdown } from "~/utils/markdown";

type GuideBlock = { type: "html"; html: string } | { type: "template"; source: string };

function getText(element: Element) {
  let text = "";
  visit(element, "text", (node) => {
    text += node.value;
  });
  return text;
}

function indexHeadings(root: Root) {
  const headings: TocLink[] = [];
  const ids = new Set<string>();
  for (const node of root.children) {
    if (node.type !== "element" || !["h2", "h3", "h4", "h5"].includes(node.tagName)) continue;
    const label = getText(node);
    const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "section";
    let id = slug;
    for (let suffix = 2; ids.has(id); suffix++) id = `${slug}-${suffix}`;
    ids.add(id);
    node.properties.id = id;
    if (node.tagName === "h2") headings.push({ id, text: label, depth: 2 });
  }
  return headings;
}

function getEmbeddedBlock(node: Root["children"][number]): GuideBlock | undefined {
  if (node.type !== "element" || node.tagName !== "pre") return;
  const code = node.children[0];
  if (code?.type !== "element" || code.tagName !== "code") return;
  const classes = code.properties.className;
  if (!Array.isArray(classes)) return;
  if (classes.includes("language-markdown")) return { type: "template", source: getText(code) };
}

function renderBlocks(root: Root) {
  const blocks: GuideBlock[] = [];
  let start = 0;
  function appendHtml(end: number) {
    const html = stringifyMarkdown({ type: "root", children: root.children.slice(start, end) });
    if (html.trim()) blocks.push({ type: "html", html });
  }
  root.children.forEach((node, index) => {
    const block = getEmbeddedBlock(node);
    if (!block) return;
    appendHtml(index);
    blocks.push(block);
    start = index + 1;
  });
  appendHtml(root.children.length);
  return blocks;
}

export async function renderGuide(source: string) {
  const root = await parseMarkdown(source);
  const heading = root.children.shift();
  if (heading?.type !== "element" || heading.tagName !== "h1") {
    throw new Error("A guide must start with a title");
  }
  const headings = indexHeadings(root);
  return { title: getText(heading), headings, blocks: renderBlocks(root) };
}
