import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import ThemePage from "~/pages/theme.vue";

const { apiClient } = vi.hoisted(() => ({
  apiClient: { use: vi.fn(), eject: vi.fn() },
}));

mockNuxtImport("useApi", () => () => apiClient);

beforeEach(() => {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:theme-bundle");
});

describe("theme page", () => {
  it("renders every section in dev with an inert long description", async () => {
    const wrapper = await mountSuspended(ThemePage);

    await vi.waitFor(() => expect(wrapper.find('[data-testid="long-description"]').exists()).toBe(true));
    const description = wrapper.find('[data-testid="long-description"]');
    expect(wrapper.find("#panels").exists()).toBe(true);
    expect(description.text()).toContain("GIS Tools");
    expect(description.findAll("script")).toHaveLength(0);
    expect(description.findAll("img")).toHaveLength(0);
    expect(description.html()).not.toContain("onerror");
  });
});
