<template>
  <header class="grid gap-1">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <h1
        data-testid="package-name"
        class="m-0 break-all font-mono text-2xl font-bold text-highlighted"
      >
        {{ details.name }}
      </h1>
      <div class="flex flex-wrap gap-2">
        <slot name="actions" />
      </div>
    </div>
    <p class="m-0 flex flex-wrap items-baseline gap-x-2 font-mono text-sm text-muted">
      <span data-testid="package-version" class="text-toned">{{ details.version }}</span>
      <span aria-hidden="true">{{ sharedLiterals.separator }}</span>
      <span>
        {{ packageDetailLiterals.published }}
        <NuxtTime :datetime="details.publishedAt" relative />
      </span>
      <template v-if="author">
        <span aria-hidden="true">{{ sharedLiterals.separator }}</span>
        <span>
          {{ sharedLiterals.author.by }}
          <span data-testid="package-author" class="text-toned">{{ authorName }}</span>
        </span>
      </template>
    </p>
    <p class="m-0 mt-2 text-base text-toned">{{ details.shortDescription }}</p>
  </header>
</template>

<script setup lang="ts">
import type { PackageDetail, PackageVersion } from "~/features/packages/types";

const props = defineProps<{
  details: Pick<PackageVersion, "name" | "version" | "shortDescription" | "publishedAt">;
  author?: Pick<PackageDetail["author"], "name">;
}>();

const authorName = computed(() => props.author?.name ?? sharedLiterals.author.unknown);
</script>
