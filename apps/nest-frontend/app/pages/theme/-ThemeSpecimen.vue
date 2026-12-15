<template>
  <figure class="m-0 grid min-w-0 content-start gap-2">
    <figcaption class="font-mono text-xs text-muted">{{ label }}</figcaption>
    <slot />
  </figure>
</template>

<script setup lang="ts">
defineProps<{ label: string }>();
</script>
