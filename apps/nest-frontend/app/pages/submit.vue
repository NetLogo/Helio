<template>
  <UContainer class="grid max-w-3xl gap-6 py-8">
    <div class="grid gap-1">
      <h1 class="m-0 text-2xl font-bold">{{ submitLiterals.heading }}</h1>
      <p class="m-0 text-sm text-muted">{{ submitLiterals.description }}</p>
      <ULink :to="submissionsPath" class="w-fit text-sm text-primary underline-offset-2 hover:underline">{{ submitLiterals.viewSubmissions }}</ULink>
    </div>
    <UAlert
      v-if="failure"
      data-testid="submit-failure"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :title="submitLiterals.failedTitle"
      :description="failure"
    >
      <template v-if="returnUrl" #actions>
        <ReturnToNetLogoLink :url="returnUrl" />
      </template>
    </UAlert>
    <SubmissionForm
      v-if="prefill"
      ref="formRef"
      :initial="prefill"
      :busy="busy"
      @submit="onSubmit"
    />
  </UContainer>
</template>

<script setup lang="ts">
import type { SubmissionFormPayload } from "~/components/submission/SubmissionForm.vue";
import httpStatus from "~/data/http-status.json";

definePageMeta({
  middleware: [
    (to) => {
      const handoff = readNetLogoHandoff(to.hash);
      if (!handoff) return;
      if (hasHandoffContent(handoff)) stashHandoff(handoff);
      return navigateTo({ path: to.path, query: to.query, hash: "" }, { replace: true });
    },
    "auth",
  ],
});

useSeoMeta({
  title: submitLiterals.seoTitle,
  robots: "noindex, nofollow",
});

const route = useRoute();
const user = useUser();
const formRef = useTemplateRef("formRef");
const prefill = ref<Partial<SubmissionMetadata> | null>(null);
const returnUrl = ref<string | null>(null);
const failure = ref<string | null>(null);
const busy = ref(false);

const verificationFailures: Partial<Record<number, string>> = {
  [httpStatus.forbidden]: submissionLiterals.form.turnstileFailed,
  [httpStatus.serviceUnavailable]: submissionLiterals.form.turnstileUnavailable,
};

onMounted(async () => {
  const handoff = takeHandoffForVisit(route.query);
  returnUrl.value = handoff?.returnUrl ?? null;
  const from = route.query[resubmitQueryKey];
  const resubmit = typeof from === "string" ? await loadOwnSubmissionMetadata(from) : null;
  const named = route.query[newVersionQueryKey];
  prefill.value = resubmit ?? (typeof named === "string" && named
    ? await loadNewVersionMetadata(named)
    : { ...handoff?.metadata });
});

async function loadNewVersionMetadata(name: string): Promise<Partial<SubmissionMetadata>> {
  const authorId = user.value.user?.id;
  const fallback = { name, license: "" };
  if (!authorId) return fallback;
  const pkg = await fetchPackage(name).catch(() => null);
  if (!pkg || pkg.author.id !== authorId) return fallback;
  const { displayName, shortDescription, longDescription, license, homepage } = pkg.latest;
  return { name, displayName, shortDescription, longDescription, license, homepage: homepage ?? undefined };
}

async function loadOwnSubmissionMetadata(id: string): Promise<SubmissionMetadata | null> {
  const submission = await fetchSubmission(id).catch(() => null);
  if (!submission || submission.author.id !== user.value.user?.id) return null;
  return pickSubmissionMetadata(submission);
}

function describeFailure(error: unknown): string {
  const status = getErrorStatus(error);
  if (status === undefined) return submitLiterals.unreachable;
  const known = verificationFailures[status];
  if (known !== undefined) return known;
  return error instanceof Error ? error.message : submitLiterals.unreachable;
}

async function onSubmit({ metadata, file, token }: SubmissionFormPayload) {
  busy.value = true;
  failure.value = null;
  try {
    const submission = await createSubmission(metadata, file, token);
    clearStashedHandoff();
    const allowedReturnUrl =
      returnUrl.value && isAllowedReturnUrl(returnUrl.value) ? returnUrl.value : null;
    await navigateTo({
      path: buildSubmissionPath(submission.id),
      query: allowedReturnUrl ? { return: allowedReturnUrl } : {},
      state: { [receivedStateKey]: true },
    });
  } catch (error) {
    failure.value = describeFailure(error);
  } finally {
    formRef.value?.resetVerification();
    busy.value = false;
  }
}
</script>
