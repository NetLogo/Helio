<template>
  <section :id="id" class="grid scroll-mt-28 gap-6 border-t border-default py-10">
    <h2 class="m-0 text-sm font-medium text-muted">{{ title }}</h2>
    <slot />
  </section>
</template>

<script setup lang="ts">
defineProps<{ id: string; title: string }>();
</script>
