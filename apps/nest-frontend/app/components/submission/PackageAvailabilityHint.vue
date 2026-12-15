<template>
  <span v-if="hint" class="flex min-w-0 items-start gap-1.5" :class="hint.class">
    <UIcon :name="hint.icon" class="mt-0.5 size-4 shrink-0" />
    <span>
      {{ hint.text }}
      <ULink v-if="hint.link" :to="hint.link.to" class="underline">{{ hint.link.label }}</ULink>
    </span>
  </span>
</template>

<script setup lang="ts">
import type { AvailabilityHint } from "~/composables/submission/usePackageAvailability";

defineProps<{ hint?: AvailabilityHint }>();
</script>
