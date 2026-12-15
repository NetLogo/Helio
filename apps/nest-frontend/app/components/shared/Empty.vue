<template>
  <div class="mx-auto flex flex-col items-center justify-center py-10 text-center">
    <UIcon :name="icon" class="mx-auto mb-2 size-8 text-dimmed" />
    <h2 class="m-0 text-base font-semibold text-toned">{{ title }}</h2>
    <p v-if="description" class="m-0 mt-1 text-sm text-dimmed">{{ description }}</p>
    <div v-if="$slots.default" class="mt-3">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    icon?: string;
    title: string;
    description?: string;
  }>(),
  {
    icon: "i-lucide-inbox",
    description: undefined
  },
);
</script>
