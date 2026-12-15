<template>
  <UContainer class="flex flex-1 flex-col gap-6 py-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <h1 class="m-0 text-2xl font-bold">{{ literals.queue.title }}</h1>
      <SubmissionStatusSelect
        :model-value="status"
        :label="literals.queue.statusFilter"
        @update:model-value="selectStatus"
      />
    </div>

    <AsyncBoundary :pending="pending && !data" :error="error" error-testid="moderation-error">
      <LinkList
        v-model:page="page"
        :items="data?.data ?? []"
        :item-key="(submission) => submission.id"
        :total="data?.count ?? 0"
        :items-per-page="data?.limit ?? 0"
      >
        <template #row="{ item }">
          <LinkListRow
            :to="buildSubmissionPath(item.id)"
            :name="item.name"
            :author="item.author.name"
            :date-label="submissionLiterals.mySubmissions.submitted"
            :datetime="item.createdAt"
            :description="item.shortDescription"
          >
            <template #tag>
              <UBadge
                data-testid="row-kind"
                :data-kind="item.existingPackage ? 'update' : 'new'"
                :label="item.existingPackage ? literals.kind.update : literals.kind.new"
                color="neutral"
                variant="subtle"
                size="sm"
              />
            </template>
            <template #meta>
              <span>{{ sharedLiterals.rows.version(item.version) }}</span>
              <template v-if="item.existingPackage?.latest">
                <span aria-hidden="true">{{ sharedLiterals.separator }}</span>
                <span data-testid="row-replaces">
                  {{ literals.queue.replaces(item.existingPackage.latest.version) }}
                  <NuxtTime :datetime="item.existingPackage.latest.publishedAt" month="short" day="numeric" />
                </span>
              </template>
            </template>
            <template #trailing>
              <span class="grid justify-items-end">
                <template v-for="waitingDays in [countWaitingDays(item.createdAt, now)]" :key="waitingDays">
                  <span
                    v-if="waitingDays !== null"
                    data-testid="row-waiting"
                    :data-long="isLongWait(waitingDays)"
                    class="text-highlighted"
                    :class="{ 'font-bold': isLongWait(waitingDays) }"
                  >
                    {{ literals.queue.waiting(waitingDays) }}
                  </span>
                </template>
                <span data-testid="row-author" class="max-w-full truncate">
                  {{ sharedLiterals.rows.byAuthor(item.author.name) }}
                </span>
              </span>
            </template>
          </LinkListRow>
        </template>
        <template #empty>
          <Empty
            data-testid="queue-empty"
            icon="i-lucide-inbox"
            :title="literals.queue.emptyTitle"
            :description="literals.queue.emptyDescription(submissionStatusDisplay[status].label)"
          />
        </template>
      </LinkList>
    </AsyncBoundary>
  </UContainer>
</template>

<script setup lang="ts">
import pagination from "~/data/pagination.json";

definePageMeta({
  middleware: ["auth", "moderator"],
});

const literals = moderationLiterals;

useSeoMeta({
  title: literals.queue.title,
  robots: "noindex, nofollow",
});

const defaultStatus: SubmissionStatus = "in_review";
const now = new Date();
const route = useRoute();
const page = useQueryPage();

const status = computed(() =>
  isSubmissionStatus(route.query.status) ? route.query.status : defaultStatus,
);

const { data, pending, error } = await useAsyncData(
  () => `moderation-${status.value}-${page.value}`,
  () =>
    fetchSubmissions({
      page: page.value - pagination.firstPage,
      status: status.value,
      order: status.value === defaultStatus ? "asc" : undefined,
    }),
);

function selectStatus(value: unknown) {
  const next = isSubmissionStatus(value) && value !== defaultStatus ? value : undefined;
  navigateTo({ query: { ...route.query, status: next, page: undefined } });
}
</script>
