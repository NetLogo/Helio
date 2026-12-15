<script setup lang="ts">
defineProps<{ keyword?: string }>();
</script>

<template>
  <Empty
    v-if="keyword"
    data-testid="packages-no-matches"
    icon="i-lucide-search-x"
    :title="packageLiterals.list.noMatchesTitle"
    :description="packageLiterals.list.noMatchesDescription(keyword)"
  />
  <Empty
    v-else
    data-testid="packages-empty"
    icon="i-lucide-package"
    :title="packageLiterals.list.emptyTitle"
    :description="packageLiterals.list.emptyDescription"
  />
</template>
