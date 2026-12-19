<template>
  <ULink
    :to="`${publishingGuidePath}#${section}`"
    target="_blank"
    class="text-primary underline-offset-2 hover:underline"
  >
    <slot />
  </ULink>
</template>

<script setup lang="ts">
import { publishingGuidePath } from "~/features/docs/paths";

defineProps<{ section: string }>();
</script>
