<template>
  <UFileUpload
    v-model="modelValue"
    icon="i-lucide-file-up"
    layout="list"
    :multiple="multiple"
    :disabled="disabled"
  >
    <template v-if="browseLabels" #actions="{ open }">
      <div class="flex w-full flex-col items-center gap-2 sm:justify-center sm:gap-3">
        <UButton
          :label="browseLabels.button"
          color="neutral"
          variant="outline"
          size="sm"
          class="w-full justify-center sm:w-auto"
          @click.stop="open()"
        />
        <span class="text-sm text-muted">{{ browseLabels.drop }}</span>
      </div>
    </template>
  </UFileUpload>
</template>

<script setup lang="ts" generic="T extends File | File[] | null | undefined">
withDefaults(
  defineProps<{
    browseLabels?: { button: string; drop: string };
    multiple?: boolean;
    disabled?: boolean;
  }>(),
  {
    browseLabels: undefined,
    multiple: false,
    disabled: false,
  },
);

const modelValue = defineModel<T>();
</script>
