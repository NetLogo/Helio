import { watchDebounced } from "@vueuse/core";
import { fetchPackageSuggestions } from "~/features/packages/api";
import packageUi from "~/features/packages/package-ui.json";
import type { PackageListItem } from "~/features/packages/types";

export function usePackageSuggestions(text: Ref<string>) {
  const suggestions = ref<PackageListItem[]>([]);
  const pending = ref(false);
  const error = ref<unknown>();
  const keyword = computed(() => text.value.trim());

  watch(keyword, (value) => {
    pending.value = value.length > 0;
    if (value.length === 0) {
      suggestions.value = [];
      error.value = undefined;
    }
  });

  async function loadSuggestions(requested: string) {
    if (requested.length === 0) return;
    try {
      const page = await fetchPackageSuggestions(requested);
      if (requested !== keyword.value) return;
      suggestions.value = page.data;
      error.value = undefined;
    } catch (caught) {
      if (requested !== keyword.value) return;
      suggestions.value = [];
      error.value = caught;
    }
    pending.value = false;
  }

  watchDebounced(keyword, loadSuggestions, { debounce: packageUi.searchDebounceMs });

  return { suggestions, pending, error };
}
