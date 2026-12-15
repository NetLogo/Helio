<template>
  <section
    v-if="copy"
    class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 border-y border-default py-4"
  >
    <div class="flex min-w-0 max-w-2xl gap-3">
      <span aria-hidden="true" class="mt-1.5 size-1.5 shrink-0 rounded-full" :class="dotClass" />
      <div class="grid gap-1">
        <p data-testid="strip-title" class="m-0 text-sm font-semibold text-highlighted">
          <template v-if="isRejected(status) && decidedAt">
            {{ submissionLiterals.rejectedOn }}
            <NuxtTime :datetime="decidedAt" date-style="medium" />
          </template>
          <template v-else>{{ copy.title }}</template>
        </p>
        <p v-if="copy.body" data-testid="strip-body" class="m-0 text-sm text-muted">{{ copy.body }}</p>
      </div>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap gap-2 ps-4.5 sm:ps-0">
      <slot name="actions" />
    </div>
  </section>
</template>

<script setup lang="ts">
type StripCopy = { title: string; body?: string };
type StatusColor = (typeof submissionStatusDisplay)[SubmissionStatus]["color"];

const props = defineProps<{ status: SubmissionStatus; decidedAt: string | null }>();

const strip: Partial<Record<SubmissionStatus, StripCopy>> = submissionLiterals.strip;

const dotClasses: Record<StatusColor, string> = {
  primary: "bg-primary",
  secondary: "bg-secondary",
  success: "bg-success",
  info: "bg-info",
  warning: "bg-warning",
  error: "bg-error",
  neutral: "bg-inverted",
};

const copy = computed(() => strip[props.status]);
const dotClass = computed(() => dotClasses[submissionStatusDisplay[props.status].color]);
</script>
