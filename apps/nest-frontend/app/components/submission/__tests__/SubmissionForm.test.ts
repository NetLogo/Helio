import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockComponent, mockNuxtImport, mountSuspended } from "@nuxt/test-utils/runtime";
import { flushPromises, type VueWrapper } from "@vue/test-utils";
import SubmissionForm from "~/components/submission/SubmissionForm.vue";
import packageRules from "~/features/packages/package-rules.json";
import type { SubmissionMetadata } from "~/features/submissions/types";
import { apiResult, makeApiClientMock, type ApiClientMock } from "~~/tests/helpers/mockApi";

const { apiState } = vi.hoisted(() => ({
  apiState: { current: null as ApiClientMock | null },
}));

mockNuxtImport("useApi", () => () => apiState.current!.client);

mockComponent("NuxtTurnstile", async () => {
  const { defineComponent, h } = await import("vue");
  return defineComponent({
    props: { modelValue: String, options: Object },
    emits: ["update:modelValue"],
    setup(_, { emit, expose }) {
      expose({ reset: () => {} });
      return () =>
        h("button", {
          type: "button",
          "data-testid": "turnstile",
          onClick: () => emit("update:modelValue", "token-1"),
        });
    },
  });
});

const metadata: SubmissionMetadata = {
  name: "gis-tools",
  version: "1.2.0",
  displayName: "GIS Tools",
  shortDescription: "Read shapefiles",
  longDescription: "Reads shapefiles into patches.",
  contributors: ["Ada Lovelace", "Alan Turing"],
  homepage: "https://example.com/gis",
  license: "MIT",
};

function makeZip(name = "bundle.zip", size = 10) {
  return new File([new Uint8Array(size)], name, { type: "application/zip" });
}

async function chooseFile(wrapper: VueWrapper, file: File) {
  const input = wrapper.find('input[type="file"]');
  Object.defineProperty(input.element, "files", { value: [file], configurable: true });
  await input.trigger("change");
}

async function solveTurnstile(wrapper: VueWrapper) {
  await wrapper.find('[data-testid="turnstile"]').trigger("click");
}

function submitButton(wrapper: VueWrapper) {
  return wrapper.find('button[type="submit"]');
}

async function mountReadyForm(initial: Partial<SubmissionMetadata> = metadata) {
  const wrapper = await mountSuspended(SubmissionForm, { props: { initial } });
  await chooseFile(wrapper, makeZip());
  await solveTurnstile(wrapper);
  return wrapper;
}

function issueCount(wrapper: VueWrapper) {
  return Number(wrapper.get('[data-testid="form-issues"]').attributes("data-count"));
}

function hasError(wrapper: VueWrapper, field: string) {
  return wrapper.find(`[data-field="${field}"] [id$="-error"]`).exists();
}

beforeEach(() => {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:bundle");
  apiState.current = makeApiClientMock();
  apiState.current.GET.mockResolvedValue(apiResult.ok({ name: "available", version: "free" }));
});

describe("SubmissionForm", { timeout: 30_000 }, () => {
  it("keeps submit enabled on an empty form", async () => {
    const wrapper = await mountSuspended(SubmissionForm, { attachTo: document.body });

    expect(submitButton(wrapper).attributes("disabled")).toBeUndefined();
    wrapper.unmount();
  });

  it("opens the relevant publishing guidance in a new tab without leaving the form", async () => {
    const wrapper = await mountSuspended(SubmissionForm);
    const sections = {
      name: "name-and-display-name",
      version: "versioning",
      longDescription: "writing-a-description",
      license: "choosing-a-license",
      bundle: "bundle-layout",
    };

    for (const [field, section] of Object.entries(sections)) {
      const link = wrapper.get(`[data-field="${field}"] a[href="/docs/publishing#${section}"]`);
      expect(link.attributes("target")).toBe("_blank");
    }
  });

  it("preselects MIT for a new package", async () => {
    const wrapper = await mountSuspended(SubmissionForm);
    expect(wrapper.get('[data-field="license"]').text()).toContain("MIT");
  });

  it("shows every field error, counts them and focuses the first on an empty submit", async () => {
    const wrapper = await mountSuspended(SubmissionForm, { attachTo: document.body });

    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(issueCount(wrapper)).toBe(7));
    expect(hasError(wrapper, "license")).toBe(false);
    for (const field of ["name", "displayName", "bundle", "turnstile"]) {
      expect(hasError(wrapper, field)).toBe(true);
    }
    expect(wrapper.findAll('[data-field="name"] [id$="-error"]')).toHaveLength(1);
    expect(document.activeElement).toBe(wrapper.find('[data-field="name"] input').element);
    expect(wrapper.emitted("submit")).toBeUndefined();
    wrapper.unmount();
  });

  it("names the single remaining field once the rest are fixed", async () => {
    const wrapper = await mountSuspended(SubmissionForm, { props: { initial: metadata } });
    await chooseFile(wrapper, makeZip());

    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(issueCount(wrapper)).toBe(1));
    expect(hasError(wrapper, "turnstile")).toBe(true);
    await solveTurnstile(wrapper);
    await vi.waitFor(() => expect(issueCount(wrapper)).toBe(0));
  });

  it("blocks submit and links the package when another author owns the name", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.ok({ name: "taken" }));
    const wrapper = await mountReadyForm();

    await vi.waitFor(() => expect(hasError(wrapper, "name")).toBe(true));
    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(issueCount(wrapper)).toBe(1));
    expect(wrapper.find('[data-field="name"] a[href="/packages/gis-tools"]').exists()).toBe(true);
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("blocks submit when the version is already published", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.ok({ name: "owned", version: "taken" }));
    const wrapper = await mountReadyForm();

    await vi.waitFor(() =>
      expect(wrapper.find('[data-field="version"] a[href="/packages/gis-tools"]').exists()).toBe(true),
    );
    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(issueCount(wrapper)).toBe(1));
    expect(hasError(wrapper, "version")).toBe(true);
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("splits contributors on commas and keeps text left in the field on blur", async () => {
    const wrapper = await mountReadyForm({ ...metadata, contributors: [] });
    const input = wrapper.find('[data-field="contributors"] input');

    await input.setValue("Ada, Lovelace");
    await input.trigger("keydown", { key: "Enter" });
    await input.setValue("Grace");
    await input.trigger("blur");
    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(wrapper.emitted("submit")).toBeTruthy());
    const [payload] = wrapper.emitted("submit")![0] as [{ metadata: SubmissionMetadata }];
    expect(payload.metadata.contributors).toEqual(["Ada", "Lovelace", "Grace"]);
  });

  it("offers only zip files in the bundle picker", async () => {
    const wrapper = await mountSuspended(SubmissionForm);

    expect(wrapper.find('[data-field="bundle"] input[type="file"]').attributes("accept")).toBe(".zip");
  });

  it("refuses a bundle one byte over the size limit and accepts one at the limit", async () => {
    const wrapper = await mountSuspended(SubmissionForm, { props: { initial: metadata } });
    await chooseFile(wrapper, makeZip("bundle.zip", packageRules.bundle.maxSizeBytes + 1));
    await vi.waitFor(() => expect(hasError(wrapper, "bundle")).toBe(true));

    await chooseFile(wrapper, makeZip("bundle.zip", packageRules.bundle.maxSizeBytes));

    await vi.waitFor(() => expect(hasError(wrapper, "bundle")).toBe(false));
  });

  it("checks the canonical version while a two-part version is typed", async () => {
    const wrapper = await mountSuspended(SubmissionForm);

    await wrapper.find('[data-field="name"] input').setValue("gis-tools");
    await wrapper.find('[data-field="version"] input').setValue("1.0");

    await vi.waitFor(() =>
      expect(apiState.current!.GET).toHaveBeenCalledWith("/api/v1/me/publishable/{name}", {
        params: { path: { name: "gis-tools" }, query: { version: "1.0.0" } },
      }),
    );
  });

  it("rewrites a two-part version to three parts on blur and submits it", async () => {
    const wrapper = await mountReadyForm({ ...metadata, version: "" });
    const input = wrapper.find<HTMLInputElement>('[data-field="version"] input');

    await input.setValue("1.0");
    await input.trigger("blur");
    await wrapper.find("form").trigger("submit");

    expect(input.element.value).toBe("1.0.0");
    await vi.waitFor(() => expect(wrapper.emitted("submit")).toBeTruthy());
    const [payload] = wrapper.emitted("submit")![0] as [{ metadata: SubmissionMetadata }];
    expect(payload.metadata.version).toBe("1.0.0");
  });

  it("leaves an invalid version untouched on blur and reports it", async () => {
    const wrapper = await mountReadyForm({ ...metadata, version: "" });
    const input = wrapper.find<HTMLInputElement>('[data-field="version"] input');

    await input.setValue("1");
    await input.trigger("blur");
    await wrapper.find("form").trigger("submit");

    expect(input.element.value).toBe("1");
    await vi.waitFor(() => expect(hasError(wrapper, "version")).toBe(true));
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("shows a two-part prefilled version in its three-part form", async () => {
    const wrapper = await mountSuspended(SubmissionForm, {
      props: { initial: { ...metadata, version: "1.0" } },
    });

    expect(wrapper.find<HTMLInputElement>('[data-field="version"] input').element.value).toBe(
      "1.0.0",
    );
  });

  it("shows the field error of a prefilled value the rules refuse", async () => {
    const wrapper = await mountSuspended(SubmissionForm, {
      props: { initial: { ...metadata, homepage: "example.com" } },
    });

    await vi.waitFor(() => expect(hasError(wrapper, "homepage")).toBe(true));
  });

  it("reads a prefilled empty homepage as no homepage", async () => {
    const wrapper = await mountReadyForm({ ...metadata, homepage: "" });

    await wrapper.find("form").trigger("submit");
    await vi.waitFor(() => expect(wrapper.emitted("submit")).toBeTruthy());

    const [payload] = wrapper.emitted("submit")![0] as [{ metadata: Record<string, unknown> }];
    expect(payload.metadata.homepage).toBeUndefined();
  });

  it("emits the metadata, the file and the token on submit", async () => {
    const wrapper = await mountReadyForm();

    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(wrapper.emitted("submit")).toBeTruthy());
    const [payload] = wrapper.emitted("submit")![0] as [
      { metadata: SubmissionMetadata; file: File; token: string },
    ];
    expect(payload.metadata).toEqual(metadata);
    expect(payload.file.name).toBe("bundle.zip");
    expect(payload.token).toBe("token-1");
  });

  it("does not emit while busy and disables submit", async () => {
    const wrapper = await mountReadyForm();
    await wrapper.setProps({ busy: true });

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(submitButton(wrapper).attributes("disabled")).toBeDefined();
    expect(wrapper.emitted("submit")).toBeUndefined();
  });

  it("collapses repeated and blank contributor names", async () => {
    const wrapper = await mountReadyForm({ ...metadata, contributors: [] });
    const input = wrapper.find('[data-field="contributors"] input');

    await input.setValue("Ada, Ada, , Grace,Ada");
    await input.trigger("keydown", { key: "Enter" });
    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(wrapper.emitted("submit")).toBeTruthy());
    const [payload] = wrapper.emitted("submit")![0] as [{ metadata: SubmissionMetadata }];
    expect(payload.metadata.contributors).toEqual(["Ada", "Grace"]);
  });

  it("refuses more contributors than the limit", async () => {
    const { maxContributors } = packageRules.limits;
    const contributors = Array.from({ length: maxContributors + 1 }, (_, index) => `Person ${index}`);
    const wrapper = await mountSuspended(SubmissionForm, {
      props: { initial: { ...metadata, contributors } },
    });

    await vi.waitFor(() => expect(hasError(wrapper, "contributors")).toBe(true));
  });

  it("accepts exactly the contributor limit", async () => {
    const { maxContributors } = packageRules.limits;
    const contributors = Array.from({ length: maxContributors }, (_, index) => `Person ${index}`);
    const wrapper = await mountReadyForm({ ...metadata, contributors });

    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(wrapper.emitted("submit")).toBeTruthy());
  });

  it("stays submittable when the availability lookup fails", async () => {
    apiState.current!.GET.mockResolvedValue(apiResult.err(500, "Boom"));
    const wrapper = await mountReadyForm();
    await flushPromises();

    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(wrapper.emitted("submit")).toBeTruthy());
    expect(issueCount(wrapper)).toBe(0);
  });

  it("blocks the next submit until the challenge is solved again after a reset", async () => {
    const wrapper = await mountReadyForm();
    (wrapper.vm as unknown as { resetVerification: () => void }).resetVerification();
    await flushPromises();

    await wrapper.find("form").trigger("submit");

    await vi.waitFor(() => expect(hasError(wrapper, "turnstile")).toBe(true));
    expect(wrapper.emitted("submit")).toBeUndefined();
  });
});
