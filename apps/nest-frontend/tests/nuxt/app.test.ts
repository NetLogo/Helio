import { describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import App from "~/app.vue";

describe("app shell", () => {
  it("names a page without a title after the product and the website", async () => {
    const { name, fullName } = useWebsite().value;
    const Untitled = defineComponent({
      setup() {
        useHead({ title: "" });
        return () => h("div");
      },
    });

    await mountSuspended(App, { route: "/packages" });
    await vi.waitFor(() => expect(document.title.endsWith(name)).toBe(true));
    await mountSuspended(Untitled);

    await vi.waitFor(() => expect(document.title).toBe(fullName));
  });
});
