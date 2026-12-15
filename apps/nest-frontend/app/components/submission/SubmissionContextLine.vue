<template>
  <p data-testid="submission-context" class="m-0 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
    <UBadge :label="existing ? literals.kind.update : literals.kind.new" color="neutral" variant="subtle" size="sm" />
    <span v-if="!existing" data-testid="context-new-name">{{ literals.context.newName }}</span>
    <template v-else-if="existing.latest">
      <span data-testid="context-replaces">
        {{ literals.context.replaces }}
        <span class="font-mono text-toned">{{ existing.latest.version }}</span>{{ literals.context.publishedOn }}
        <NuxtTime :datetime="existing.latest.publishedAt" date-style="medium" />
        {{ existing.sameAuthor ? literals.context.sameAuthor : literals.context.byAuthor(ownerName) }}
      </span>
      <ULink :to="buildPackagePath(submission.name)" class="text-primary">
        {{ literals.context.viewPackage(submission.name) }}
      </ULink>
      <ULink :to="existing.latest.bundleUrl" external class="text-primary">
        {{ literals.context.previousBundle(existing.latest.version) }}
      </ULink>
    </template>
  </p>
</template>

<script setup lang="ts">
const props = defineProps<{ submission: Submission }>();

const literals = moderationLiterals;

const existing = computed(() => props.submission.existingPackage);
const ownerName = computed(() => existing.value?.author.name ?? sharedLiterals.author.unknown);
</script>
