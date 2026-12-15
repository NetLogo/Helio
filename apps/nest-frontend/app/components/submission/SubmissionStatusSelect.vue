<template>
  <USelect
    :model-value="modelValue"
    :items="statusItems"
    :placeholder="allLabel"
    :aria-label="label"
    icon="i-lucide-list-filter"
    class="w-48"
    :ui="{ content: 'max-h-none' }"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #default="{ modelValue: selected }">
      <SubmissionStatusBadge v-if="isSubmissionStatus(selected)" :status="selected" />
      <template v-else-if="allLabel">{{ allLabel }}</template>
    </template>
    <template #item-label="{ item }">
      <SubmissionStatusBadge v-if="isSubmissionStatus(item.value)" :status="item.value" />
      <template v-else>{{ item.label }}</template>
    </template>
  </USelect>
</template>

<script setup lang="ts">
const props = defineProps<{
  modelValue: SubmissionStatus | null;
  label: string;
  allLabel?: string;
}>();

const emit = defineEmits<{ "update:modelValue": [value: unknown] }>();

const statusItems = computed(() => {
  const statuses = Object.entries(submissionStatusDisplay).map(([value, { label }]) => ({
    label,
    value: value as SubmissionStatus | null,
  }));
  return props.allLabel ? [{ label: props.allLabel, value: null }, ...statuses] : statuses;
});
</script>
