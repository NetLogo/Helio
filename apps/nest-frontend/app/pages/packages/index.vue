<script setup lang="ts">
import { useQuery } from "@tanstack/vue-query";
import pagination from "~/data/pagination.json";
import packageRules from "~/features/packages/package-rules.json";

const route = useRoute();

useSeoMeta({
  title: packageLiterals.list.seoTitle,
  description: packageLiterals.list.seoDescription,
  ogTitle: packageLiterals.list.seoTitle,
  ogDescription: packageLiterals.list.seoDescription,
});

const keyword = computed(() => (typeof route.query.q === "string" ? route.query.q : ""));
const page = useQueryPage();
const pageIndex = computed(() => page.value - pagination.firstPage);

const {
  data: packagesPage,
  error,
  isPending: pending,
  suspense,
} = useQuery({
  queryKey: ["packages", keyword, pageIndex],
  queryFn: () => fetchPackages(pageIndex.value, keyword.value || undefined),
  staleTime: computed(() => !keyword.value && pageIndex.value === 0 ? packageRules.landingFreshMs : 0),
  refetchOnMount: !useNuxtApp().isHydrating,
  refetchOnWindowFocus: false,
  retry: false,
});

onServerPrefetch(suspense);
const packages = computed(() => packagesPage.value?.data ?? []);
</script>

<template>
  <UContainer class="flex flex-1 flex-col gap-6 py-8">
    <h1 class="m-0 text-2xl font-bold">{{ packageLiterals.list.heading }}</h1>
    <AsyncBoundary :pending="pending && !packagesPage" :error="error">
      <LinkList
        v-model:page="page"
        :items="packages"
        :item-key="(item) => item.name"
        :total="packagesPage?.count ?? 0"
        :items-per-page="packagesPage?.limit ?? packageRules.pageLimit"
      >
        <template #row="{ item }">
          <PackageRow :item="item" />
        </template>
        <template #empty>
          <PackagesEmpty :keyword="keyword" />
        </template>
      </LinkList>
    </AsyncBoundary>
  </UContainer>
</template>
