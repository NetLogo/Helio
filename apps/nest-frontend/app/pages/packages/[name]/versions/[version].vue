<template>
  <div v-if="details" class="site-gutters grid grid-cols-1 gap-6 py-8">
    <UButton
      variant="link"
      color="neutral"
      size="sm"
      icon="i-lucide-arrow-left"
      class="justify-self-start"
      :to="buildPackagePath(name)"
    >
      {{ packageDetailLiterals.backToPackage }}
    </UButton>
    <PackageHeader :details="details">
      <template #actions>
        <UnpublishVersionButton
          v-if="canUnpublish"
          :name="details.name"
          :version="details.version"
          :author="authorName"
        />
      </template>
    </PackageHeader>
    <DetailColumns>
      <PackageLongDescription
        :description="details.longDescription"
        :heading="packageDetailLiterals.longDescriptionHeading"
      />
      <template #aside>
        <PackageDownloads
          :name="details.name"
          :version="details.version"
          :bundle-url="details.bundleUrl"
          installable
        />
        <PackageMetadata :details="details" />
      </template>
    </DetailColumns>
  </div>
</template>

<script setup lang="ts">
import httpStatus from "~/data/http-status.json";
const route = useRoute();
const name = computed(() => String(route.params.name ?? ""));
const version = computed(() => String(route.params.version ?? ""));
const user = useUser();
const canUnpublish = computed(() => isModerator(user.value.user));

const { data: details, error } = await useAsyncData(
  () => `package:${name.value}:version:${version.value}`,
  () => fetchPackageVersion(name.value, version.value),
);

const { data: pkg } = useAsyncData(
  () => `package:${name.value}`,
  () => fetchPackage(name.value),
  { lazy: true, immediate: canUnpublish.value, watch: [canUnpublish] },
);
const authorName = computed(() => pkg.value?.author.name ?? null);

if (error.value) {
  showError(
    getErrorStatus(error.value) === httpStatus.notFound
      ? { status: httpStatus.notFound, message: packageDetailLiterals.versionNotFound }
      : error.value,
  );
}

useSeoMeta({
  title: () => (details.value ? `${details.value.displayName} ${details.value.version}` : name.value),
});
</script>
