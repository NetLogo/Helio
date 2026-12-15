import { describe, expect, it } from "vitest";
import { renderMarkdown } from "~/utils/markdown";

describe("renderMarkdown", () => {
  it("renders headings and emphasis", async () => {
    const html = await renderMarkdown("# Title\n\n*soft* and **strong**");
    expect(html).toContain("<h1>Title</h1>");
    expect(html).toContain("<em>soft</em>");
    expect(html).toContain("<strong>strong</strong>");
  });

  it("renders a GFM table", async () => {
    const html = await renderMarkdown("| a | b |\n|---|---|\n| 1 | 2 |");
    expect(html).toMatch(/<table>[\s\S]*<th>a<\/th>[\s\S]*<td>2<\/td>[\s\S]*<\/table>/);
  });

  it("renders a GFM task list with inert checkboxes", async () => {
    const html = await renderMarkdown("- [x] done\n- [ ] todo");
    expect(html).toContain('<input type="checkbox" checked disabled> done');
    expect(html).toContain('<input type="checkbox" disabled> todo');
  });

  it("escapes HTML inside code blocks", async () => {
    const html = await renderMarkdown("```\n<script>alert(1)</script>\n```");
    expect(html).not.toContain("<script");
    expect(html).toContain("&#x3C;script>");
  });

  it.each([
    ["a script element", "<script>alert(1)</script>"],
    ["an image with an error handler", "<img src=x onerror=alert(1)>"],
    ["an iframe", "<iframe src=https://evil.example></iframe>"],
    ["a click handler on an allowed tag", '<b onclick="alert(1)">bold</b>'],
    ["a raw link to a data URL", '<a href="data:text/html,<script>alert(1)</script>">x</a>'],
  ])("drops raw HTML: %s", async (_case, source) => {
    const html = await renderMarkdown(source);
    expect(html).not.toMatch(/<(script|iframe|img|b|a)[\s>]/i);
    expect(html).not.toMatch(/\son\w+=/i);
    expect(html).not.toMatch(/data:/i);
  });

  it.each([
    ["javascript", "[x](javascript:alert(1))"],
    ["data", "[x](data:text/html,alert)"],
    ["vbscript", "[x](vbscript:msgbox)"],
  ])("removes a %s: link target", async (_scheme, source) => {
    const html = await renderMarkdown(source);
    expect(html).toContain("<a>x</a>");
    expect(html).not.toContain("href");
  });

  it("opens external links in a new tab without passing the opener or referrer", async () => {
    const html = await renderMarkdown("[home](https://example.com)");
    expect(html).toContain(
      '<a href="https://example.com" target="_blank" rel="noopener noreferrer nofollow">home</a>',
    );
  });

  it("keeps relative and mailto links in the same tab", async () => {
    const html = await renderMarkdown("[docs](/packages/x) [mail](mailto:a@b.example)");
    expect(html).toContain('<a href="/packages/x">docs</a>');
    expect(html).toContain('<a href="mailto:a@b.example">mail</a>');
  });

  it("opens a protocol relative link in a new tab", async () => {
    const html = await renderMarkdown("[x](//evil.example/x)");
    expect(html).toContain('href="//evil.example/x"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  it("does not add tab attributes to an in-page anchor", async () => {
    const html = await renderMarkdown("[top](#top)");
    expect(html).not.toContain("target");
    expect(html).not.toContain("rel=");
  });
});
