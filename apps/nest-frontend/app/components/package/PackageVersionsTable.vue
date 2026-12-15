<template>
  <UTable :data="versions" :columns="columns" :column-visibility="{ actions: canUnpublish }">
    <template #version-cell="{ row }">
      <NuxtLink
        data-testid="version-link"
        :to="buildVersionPath(name, row.original.version)"
        class="font-mono font-semibold text-highlighted hover:text-primary hover:underline"
      >
        {{ row.original.version }}
      </NuxtLink>
    </template>
    <template #publishedAt-cell="{ row }">
      <NuxtTime
        :datetime="row.original.publishedAt"
        date-style="medium"
        class="font-mono text-muted"
      />
    </template>
    <template #actions-cell="{ row }">
      <div v-if="canUnpublish" class="flex justify-end">
        <UnpublishVersionButton
          :name="name"
          :version="row.original.version"
          :author="author"
        />
      </div>
    </template>
  </UTable>
</template>

<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import type { PackageDetail } from "~/features/packages/types";

type VersionRow = PackageDetail["versions"][number];

withDefaults(
  defineProps<{
    name: string;
    versions: VersionRow[];
    author: string | null;
    canUnpublish?: boolean;
  }>(),
  { canUnpublish: false },
);

const columns: TableColumn<VersionRow>[] = [
  { accessorKey: "version", header: packageDetailLiterals.versions.version },
  { accessorKey: "publishedAt", header: packageDetailLiterals.versions.published },
  {
    id: "actions",
    header: () => h("span", { class: "sr-only" }, packageDetailLiterals.versions.actions),
  },
];
</script>
