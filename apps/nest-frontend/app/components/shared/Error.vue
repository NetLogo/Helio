<template>
  <div class="text-center px-8 py-16 flex flex-col items-center justify-center">
    <UIcon :name="icon" class="size-14 text-dimmed mx-auto mb-4" />
    <h2 class="text-xl sm:text-2xl text-toned">
      {{ title }}
    </h2>
    <p v-if="message" class="px-4 sm:px-2 text-sm text-muted mt-1 max-w-md line-clamp-6 text-pretty">
      {{ message }}
    </p>
    <div v-if="$slots.default" class="mt-4">
      <slot />
    </div>
    <div v-else-if="action" class="mt-4">
      <UButton v-bind="action">{{ action.label }}</UButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ButtonProps } from "@nuxt/ui";

withDefaults(
  defineProps<{
    icon?: string;
    title?: string;
    message?: string;
    action?: ButtonProps;
  }>(),
  {
    icon: "i-lucide-wifi-off",
    title: sharedLiterals.boundary.errorTitle,
    message: sharedLiterals.boundary.errorMessage,
    action: () => ({
      label: sharedLiterals.boundary.tryAgain,
      onClick: () => window.location.reload(),
    }),
  },
);
</script>
