<script setup lang="ts">
defineOptions({ inheritAttrs: false });

defineProps<{ placeholder: string; submitLabel: string }>();
const text = defineModel<string>({ required: true });
defineEmits<{ submit: [] }>();

const input = useTemplateRef("input");

defineExpose({
  focus: () => input.value?.inputRef?.focus(),
});
</script>

<template>
  <form role="search" class="w-full" @submit.prevent="$emit('submit')">
    <UFieldGroup class="w-full">
      <UInput
        ref="input"
        v-model="text"
        v-bind="$attrs"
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
      <UButton
        type="submit"
        class="rounded-none px-4 sm:px-6"
        data-testid="search-submit"
        :label="submitLabel"
      />
    </UFieldGroup>
  </form>
</template>
