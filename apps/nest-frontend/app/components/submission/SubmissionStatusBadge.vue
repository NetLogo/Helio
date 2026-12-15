<template>
  <UBadge data-testid="status-badge" :data-status="status" :label="display.label" :color="display.color" variant="subtle" />
</template>

<script setup lang="ts">
const props = defineProps<{ status: SubmissionStatus }>();

const display = computed(() => submissionStatusDisplay[props.status]);
</script>
