import { mountSuspended } from "@nuxt/test-utils/runtime";
import { describe, expect, it, vi } from "vitest";
import GuidePage from "~/pages/docs/[slug].vue";
import { publishingGuidePath } from "~/features/docs/paths";

describe("publishing guide", () => {
  it("provides public links to guide sections and both diagrams", async () => {
    const wrapper = await mountSuspended(GuidePage, { route: publishingGuidePath });
    expect(wrapper.get("h1").text()).toBe("Package Publishing Guide");
    expect(wrapper.get("h4#bundle-layout").text()).toBe("Bundle layout");
    expect(wrapper.get("h5#formatting-your-description").text()).toBe("Formatting your description");
    for (const id of ["name-and-display-name", "versioning", "writing-a-description", "choosing-a-license", "bundle-layout"]) {
      expect(wrapper.find(`#${id}`).exists()).toBe(true);
    }
    expect(wrapper.findAll("article img").map((img) => img.attributes("src"))).toEqual([
      "/guides/semantic-versioning.png",
      "/guides/bundle-layout.png",
    ]);
    expect(wrapper.findAll("article ol li")).toHaveLength(4);
    const contents = wrapper.get('nav[aria-label="Table of Contents"]');
    const links = contents.findAll("a");
    expect(links.map((link) => link.attributes("href"))).toEqual([
      "#package-metadata",
      "#writing-a-description",
      "#choosing-a-license",
      "#preparing-your-bundle",
      "#submission-and-review",
    ]);
    expect(wrapper.get('a[href="#submission-and-review"]').text()).toBe("Submission and review");
    await contents.get("button").trigger("click");
    expect(contents.get("button").attributes("aria-expanded")).toBe("true");
    wrapper.unmount();
  });

  it("renders the CSV Tools example as a package description outside the guide navigation", async () => {
    const wrapper = await mountSuspended(GuidePage, { route: publishingGuidePath });
    const example = wrapper.get('[data-testid="long-description"]');
    expect(example.findAll("h2").map((heading) => heading.text())).toEqual([
      "Overview", "Usage", "Example", "Limitations",
    ]);
    expect(example.get("pre code.language-netlogo").text()).toContain('show csv-tools:csv-header "population.csv"');
    expect(wrapper.find('a[href="#overview"]').exists()).toBe(false);
    wrapper.unmount();
  });

  it("previews and copies edits to the example without including the writing prompts", async () => {
    const wrapper = await mountSuspended(GuidePage, { route: publishingGuidePath });
    const button = (label: string) => wrapper.findAll("button").find((item) => item.text() === label)!;
    const prompt = "What can someone do with your package?";
    expect(wrapper.get("article table em").text()).toBe(prompt);
    expect(button("Preview").attributes("aria-pressed")).toBe("true");
    await button("Markdown").trigger("click");
    const editor = wrapper.get("textarea");
    const source = editor.element.value;
    expect(source).toContain("## Overview");
    expect(source).toContain("CSV Tools reads");
    expect(source).not.toContain(prompt);
    const edited = source.replace("## Overview", "## Getting started");
    await editor.setValue(edited);
    await button("Preview").trigger("click");
    await vi.waitFor(() => expect(wrapper.get(".long-description h2").text()).toBe("Getting started"));
    expect(wrapper.find('a[href="#getting-started"]').exists()).toBe(false);
    await button("Copy Markdown").trigger("click");
    await vi.waitFor(async () => expect(await navigator.clipboard.readText()).toBe(edited));
    wrapper.unmount();
  });
});
