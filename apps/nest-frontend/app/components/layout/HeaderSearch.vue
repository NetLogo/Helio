<script setup lang="ts">
import { watchDebounced } from "@vueuse/core";
import packageUi from "~/features/packages/package-ui.json";
import type { PackageListItem } from "~/features/packages/types";

const route = useRoute();
const router = useRouter();

const isOnPackageList = computed(() => route.path === authRoutes.packages);
const routeKeyword = computed(() =>
  isOnPackageList.value && typeof route.query.q === "string" ? route.query.q : "",
);

const search = ref(routeKeyword.value);
watch(routeKeyword, (value) => (search.value = value));

watchDebounced(
  search,
  (value) => {
    if (!isOnPackageList.value || value === routeKeyword.value) return;
    router.replace({ query: { ...route.query, q: value || undefined, page: undefined } });
  },
  { debounce: packageUi.searchDebounceMs },
);

function submitSearch() {
  router.push({ path: authRoutes.packages, query: { q: search.value || undefined } });
}

function openSuggestion(item: PackageListItem) {
  router.push(buildPackagePath(item.name));
}

const { suggestions, pending, error } = usePackageSuggestions(search);
const suggestionsOpen = computed(() => !isOnPackageList.value && search.value.trim().length > 0);

const searchBar = useTemplateRef("searchBar");

defineShortcuts({
  meta_k: () => {
    if (import.meta.client) {
      document.documentElement.style.scrollBehavior = "smooth";
      searchBar.value?.focus();
      document.documentElement.style.scrollBehavior = "";
    }
  },
});
</script>

<template>
  <Autocomplete
    :open="suggestionsOpen"
    :pending="pending"
    :error="error"
    :items="suggestions"
    :item-key="(item) => item.name"
    :label="packageLiterals.list.suggestionsLabel"
    @select="openSuggestion"
  >
    <template #default="{ inputAttrs }">
      <SearchBar
        ref="searchBar"
        v-model="search"
        v-bind="inputAttrs"
        :placeholder="packageLiterals.list.searchPlaceholder"
        :submit-label="packageLiterals.list.searchButton"
        @submit="submitSearch"
      />
    </template>
    <template #item="{ item }">
      <PackageRow :item="item" data-testid="search-suggestion" />
    </template>
    <template #empty>
      <PackagesEmpty :keyword="search.trim()" class="py-0!" data-testid="search-suggestions-empty" />
    </template>
  </Autocomplete>
</template>
