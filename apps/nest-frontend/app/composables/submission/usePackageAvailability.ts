import { watchDebounced } from "@vueuse/core";
import submitForm from "~/features/submissions/submit-form.json";
import type { Publishable } from "~/features/packages/types";

export type AvailabilityHint = {
  text: string;
  icon: string;
  class: string;
  blocking: boolean;
  link?: { label: string; to: string };
};

const literals = submitLiterals.availability;
const positive = { icon: "i-lucide-circle-check", class: "text-success", blocking: false };
const update = { icon: "i-lucide-refresh-cw", class: "text-info", blocking: false };
const negative = { icon: "i-lucide-circle-x", class: "text-error", blocking: true };

type Checked = { name: string; version: string | undefined; result: Publishable };

export function usePackageAvailability(name: () => string, version: () => string) {
  const { shape } = submissionMetadataSchema;
  const checked = ref<Checked | null>(null);
  const current = computed(() => (checked.value?.name === name() ? checked.value : null));

  const nameHint = computed<AvailabilityHint | undefined>(() => {
    const check = current.value;
    if (!check) return undefined;
    return {
      available: { text: literals.name.available, ...positive },
      owned: { text: literals.name.owned, ...update },
      taken: {
        text: literals.name.taken,
        ...negative,
        link: { label: literals.name.takenLink(check.name), to: buildPackagePath(check.name) },
      },
    }[check.result.name];
  });

  const versionHint = computed<AvailabilityHint | undefined>(() => {
    const check = current.value;
    const checkedVersion = check?.version;
    const status = check?.result.version;
    if (!check || !checkedVersion || checkedVersion !== normalizeVersion(version()) || !status) return undefined;
    return status === "free"
      ? { text: literals.version.free(checkedVersion), ...positive }
      : {
          text: literals.version.taken(checkedVersion),
          ...negative,
          link: { label: literals.version.takenLink, to: buildPackagePath(check.name) },
        };
  });

  async function checkAvailability(nextName: string, nextVersion: string) {
    if (!shape.name.safeParse(nextName).success) {
      checked.value = null;
      return;
    }
    const checkedVersion = normalizeVersion(nextVersion) ?? undefined;
    try {
      const result = await checkPublishable(nextName, checkedVersion);
      if (nextName === name() && nextVersion === version()) {
        checked.value = { name: nextName, version: checkedVersion, result };
      }
    } catch {
      checked.value = null;
    }
  }

  watchDebounced(
    () => [name(), version()] as const,
    ([nextName, nextVersion]) => checkAvailability(nextName, nextVersion),
    { debounce: submitForm.availabilityDebounceMs, immediate: true },
  );

  return { nameHint, versionHint };
}
