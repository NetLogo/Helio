<script setup lang="ts">
defineOptions({ inheritAttrs: false });

defineProps<{ placeholder: string }>();
const text = defineModel<string>({ required: true });
defineEmits<{ submit: [] }>();

const input = useTemplateRef("input");

defineExpose({
  focus: () => input.value?.inputRef?.focus(),
});
</script>

<template>
  <form role="search" class="w-full" @submit.prevent="$emit('submit')">
    <UInput
      ref="input"
      v-model="text"
      v-bind="$attrs"
      enterkeyhint="search"
      icon="i-lucide-search"
      :placeholder="placeholder"
      :aria-label="placeholder"
      variant="soft"
      class="w-full"
      :ui="{ base: 'rounded-none bg-neutral-lightest font-mono placeholder:font-sans' }"
    >
      <template #trailing>
        <UKbd data-show-from="sm" value="meta" />
        <UKbd data-show-from="sm" value="K" />
      </template>
    </UInput>
  </form>
</template>
