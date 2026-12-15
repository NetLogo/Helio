<script setup lang="ts">
import type { RouteLocationRaw } from "vue-router";

defineProps<{
  to: RouteLocationRaw;
  name: string;
  version?: string;
  author?: string | null;
  dateLabel: string;
  datetime: string;
  description: string;
}>();

defineSlots<{ badge?(): unknown; tag?(): unknown; meta?(): unknown; trailing?(): unknown }>();
</script>

<template>
  <NuxtLink
    :to="to"
    class="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-0.5 py-3 transition-colors hover:bg-elevated/60 -mx-2 px-2 [&>*]:m-0"
  >
    <div class="flex min-w-0 items-center gap-2">
      <h2 data-testid="row-name" class="m-0 truncate font-mono text-base font-bold text-highlighted">{{ name }}</h2>
      <slot name="tag" />
    </div>
    <div class="row-span-2 flex max-w-48 min-w-0 items-start justify-end gap-2 text-right text-sm text-muted sm:max-w-none">
      <slot name="trailing">
        <span v-if="author !== undefined" data-testid="row-author" class="truncate">
          {{ sharedLiterals.rows.byAuthor(author) }}
        </span>
        <slot name="badge" />
      </slot>
    </div>
    <p class="flex flex-wrap gap-x-2 font-mono text-xs text-muted">
      <template v-if="version">
        <span data-testid="row-version">{{ sharedLiterals.rows.version(version) }}</span>
        <span aria-hidden="true">{{ sharedLiterals.separator }}</span>
      </template>
      <slot name="meta">
        <span>
          {{ dateLabel }}
          <NuxtTime :datetime="datetime" year="numeric" month="short" day="numeric" />
        </span>
      </slot>
    </p>
    <p class="col-span-2 truncate text-sm text-toned">{{ description }}</p>
  </NuxtLink>
</template>

