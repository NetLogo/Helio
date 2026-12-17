<template>
  <article class="grid gap-6">
    <header class="grid gap-1">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="flex min-w-0 flex-wrap items-center gap-3">
          <h1 class="m-0 break-all font-mono text-2xl font-bold text-highlighted">
            {{ submission.name }}
          </h1>
          <SubmissionStatusBadge :status="submission.status" />
        </div>
        <div class="flex flex-wrap gap-2">
          <slot name="actions" />
        </div>
      </div>
      <p class="m-0 flex flex-wrap items-baseline gap-x-2 font-mono text-sm text-muted">
        <span class="text-toned">{{ submission.version }}</span>
        <span aria-hidden="true">{{ sharedLiterals.separator }}</span>
        <span>
          {{ literals.submittedAt }}
          <NuxtTime :datetime="submission.createdAt" relative />
        </span>
        <span aria-hidden="true">{{ sharedLiterals.separator }}</span>
        <span>
          {{ sharedLiterals.author.by }}
          <span class="text-toned">{{ submission.author.name ?? sharedLiterals.author.unknown }}</span>
        </span>
      </p>
      <SubmissionContextLine v-if="submission.canDecide" :submission="submission" />
      <p class="m-0 mt-2 text-base text-toned">{{ submission.shortDescription }}</p>
    </header>

    <slot name="status" />

    <figure
      v-if="noteText"
      data-testid="submission-note"
      :data-source="isAutomatedNote ? 'automated' : 'moderator'"
      class="m-0 grid gap-1 border-l-2 border-accented ps-3">
      <figcaption class="text-xs text-muted">{{ noteTitle }}</figcaption>
      <p class="m-0 whitespace-pre-wrap wrap-anywhere text-sm text-highlighted">{{ noteText }}</p>
    </figure>

    <DetailColumns>
      <PackageLongDescription
        :description="submission.longDescription"
        :heading="fields.longDescription"
      />
      <template #aside>
        <PackageDownloads
          :name="submission.name"
          :version="submission.version"
          :bundle-url="submission.bundleUrl"
        />
        <PackageMetadata :details="submission">
          <div class="col-span-2 grid gap-1 border-b border-default py-3">
            <dt class="text-muted">{{ literals.submittedAt }}</dt>
            <dd class="text-highlighted">
              <NuxtTime :datetime="submission.createdAt" date-style="medium" time-style="short" />
            </dd>
          </div>
          <div v-if="submission.decidedAt" data-testid="decided-at" class="col-span-2 grid gap-1 border-b border-default py-3">
            <dt class="text-muted">{{ literals.decidedAt }}</dt>
            <dd class="text-highlighted">
              <NuxtTime :datetime="submission.decidedAt" date-style="medium" time-style="short" />
            </dd>
          </div>
        </PackageMetadata>
      </template>
    </DetailColumns>
  </article>
</template>

<script setup lang="ts">
const props = defineProps<{ submission: SubmissionDetail }>();

const literals = submissionLiterals.submissionPage;
const fields = submissionLiterals.fields;

const isAutomatedNote = computed(() => props.submission.decidedById === null);
const noteText = computed(() => {
  const { status, processingResult, note } = props.submission;
  if (status !== "failed" || !isAutomatedNote.value) return note;
  return typeof processingResult === "string" && processingResult.trim() ? processingResult : note;
});
const noteTitle = computed(() =>
  isAutomatedNote.value ? literals.automatedNote : literals.moderatorNote,
);
</script>
