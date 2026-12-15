<template>
  <UContainer class="flex flex-1 flex-col gap-6 py-8">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <h1 class="m-0 text-2xl font-bold">{{ literals.title }}</h1>
      <SubmissionStatusSelect
        :model-value="status ?? null"
        :all-label="literals.allStatuses"
        :label="literals.statusFilter"
        @update:model-value="selectStatus"
      />
    </div>

    <AsyncBoundary :pending="pending && !data" :error="error" error-testid="my-submissions-error">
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
            :version="item.version"
            :date-label="literals.submitted"
            :datetime="item.createdAt"
            :description="item.shortDescription"
          >
            <template #badge><SubmissionStatusBadge :status="item.status" /></template>
          </LinkListRow>
        </template>
        <template #empty>
          <Empty
            data-testid="submissions-empty"
            icon="i-lucide-package-open"
            :title="literals.emptyTitle"
            :description="literals.emptyDescription"
          >
            <UButton :to="submitPath" icon="i-lucide-package-plus" :label="literals.submitPackage" />
          </Empty>
        </template>
      </LinkList>
    </AsyncBoundary>
  </UContainer>
</template>

<script setup lang="ts">
import pagination from "~/data/pagination.json";

definePageMeta({
  middleware: ["auth"],
});

const literals = submissionLiterals.mySubmissions;

useSeoMeta({
  title: literals.title,
  robots: "noindex, nofollow",
});

const route = useRoute();
const page = useQueryPage();

const status = computed(() =>
  isSubmissionStatus(route.query.status) ? route.query.status : undefined,
);

const { data, pending, error } = await useAsyncData(
  () => `my-submissions-${status.value ?? "all"}-${page.value}`,
  () => fetchMySubmissions(page.value - pagination.firstPage, status.value),
);

function selectStatus(value: unknown) {
  navigateTo({
    query: { ...route.query, status: isSubmissionStatus(value) ? value : undefined, page: undefined },
  });
}
</script>
