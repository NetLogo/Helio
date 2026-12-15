<template>
  <UContainer class="py-8">
    <AsyncBoundary :pending="pending && !submission" :error="error">
      <template #error>
        <Empty
          v-if="isNotFound"
          data-testid="submission-not-found"
          icon="i-lucide-search-x"
          :title="literals.notFound"
          :description="literals.notFoundDescription"
        />
        <Error v-else data-testid="submission-error" icon="i-lucide-alert-triangle" :message="error?.message" />
      </template>

      <div
        v-if="received"
        role="status"
        data-testid="submission-received"
        class="mb-6 flex items-start justify-between gap-3 border-b border-default pb-3 text-sm text-toned"
      >
        <span class="flex gap-3">
          <span aria-hidden="true" class="mt-1.5 size-1.5 shrink-0 rounded-full bg-success" />
          {{ detailLiterals.received }}
        </span>
        <UButton
          data-testid="dismiss-received"
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="xs"
          :aria-label="detailLiterals.dismissReceived"
          @click="received = false"
        />
      </div>

      <SubmissionSummary v-if="submission" :submission="submission">
        <template #actions>
          <ReturnToNetLogoLink :url="returnUrl" />
          <SubmissionDecisionPanel :submission="submission" @decided="reloadSubmission" />
        </template>
        <template v-if="isAuthor" #status>
          <SubmissionStatusStrip :status="submission.status" :decided-at="submission.decidedAt">
            <template v-if="hasStripAction" #actions>
              <UButton
                v-if="canResubmit(submission.status)"
                color="primary"
                size="sm"
                data-testid="resubmit-submission"
                :label="getResubmitLabel(submission.status)"
                :to="buildResubmitLocation(submission.id)"
              />
              <UButton
                v-else-if="isApproved(submission.status)"
                color="neutral"
                variant="outline"
                size="sm"
                :label="detailLiterals.viewPackage(submission.name)"
                :to="buildPackagePath(submission.name)"
              />
              <CancelSubmissionDialog :submission="submission" @canceled="reloadSubmission" />
            </template>
          </SubmissionStatusStrip>
        </template>
      </SubmissionSummary>
    </AsyncBoundary>
  </UContainer>
</template>

<script setup lang="ts">
import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import httpStatus from "~/data/http-status.json";
import submissionUi from "~/features/submissions/submission-ui.json";

definePageMeta({
  middleware: ["auth"],
});

const literals = submissionLiterals.submissionPage;
const detailLiterals = submissionLiterals.detail;
const route = useRoute();
const user = useUser();
const received = ref(false);

onMounted(() => {
  if (window.history.state?.[receivedStateKey] !== true) return;
  received.value = true;
  window.history.replaceState({ ...window.history.state, [receivedStateKey]: false }, "");
});
const id = computed(() => String(route.params.id));
const returnUrl = computed(() =>
  typeof route.query.return === "string" ? route.query.return : null,
);

const {
  data: submission,
  pending,
  error,
} = await useAsyncData(
  () => `submission-${id.value}`,
  () => fetchSubmission(id.value),
);

async function reloadSubmission() {
  const next = await fetchSubmission(id.value).catch(() => null);
  if (next) submission.value = next;
}

const isAuthor = computed(() => submission.value?.author.id === user.value.user?.id);
const hasStripAction = computed(
  () =>
    !!submission.value &&
    (submission.value.canCancel ||
      canResubmit(submission.value.status) ||
      isApproved(submission.value.status)),
);

const isNotFound = computed(() => getErrorStatus(error.value) === httpStatus.notFound);

useSeoMeta({
  title: () =>
    submission.value
      ? literals.title(submission.value.name, submission.value.version)
      : literals.notFound,
  robots: "noindex, nofollow",
});

const visibility = useDocumentVisibility();
const shouldPoll = computed(
  () =>
    import.meta.client &&
    visibility.value === "visible" &&
    submission.value !== undefined &&
    submission.value !== null &&
    isInFlight(submission.value.status),
);
const polling = useIntervalFn(reloadSubmission, submissionUi.pollIntervalMs, { immediate: false });
watch(shouldPoll, (poll) => (poll ? polling.resume() : polling.pause()), { immediate: true });
</script>
