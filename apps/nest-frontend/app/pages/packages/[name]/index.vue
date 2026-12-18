<template>
  <div v-if="pkg" class="site-gutters grid grid-cols-1 gap-6 py-8">
    <PackageHeader :details="pkg.latest" :author="pkg.author">
      <template #actions>
        <UButton
          v-if="isOwner"
          data-testid="submit-new-version"
          size="sm"
          icon="i-lucide-upload"
          :to="buildNewVersionLocation(pkg.name)"
        >
          {{ packageDetailLiterals.submitNewVersion }}
        </UButton>
      </template>
    </PackageHeader>
    <DetailColumns>
      <UTabs
        v-model="activeTab"
        :items="tabs"
        :content="false"
        variant="link"
        color="neutral"
        :ui="{ list: 'border-default', trigger: 'px-3 py-2 text-sm font-medium', indicator: 'bg-primary' }"
      />
      <div v-show="activeTab === aboutTab">
        <PackageLongDescription :description="pkg.latest.longDescription" />
      </div>
      <div v-show="activeTab === versionsTab">
        <PackageVersionsTable
          :name="pkg.name"
          :versions="pkg.versions"
          :author="pkg.author.name"
          :can-unpublish="canUnpublish"
        />
      </div>
      <template #aside>
        <PackageDownloads
          :name="pkg.latest.name"
          :version="pkg.latest.version"
          :bundle-url="pkg.latest.bundleUrl"
          installable
        />
        <PackageMetadata
          :details="pkg.latest"
          :published-label="packageDetailLiterals.fields.lastPublish"
        />
      </template>
    </DetailColumns>
  </div>
</template>

<script setup lang="ts">
import httpStatus from "~/data/http-status.json";
import type { TabsItem } from "@nuxt/ui";

const route = useRoute();
const name = computed(() => String(route.params.name ?? ""));
const user = useUser();

const { data: pkg, error } = await useAsyncData(
  () => `package:${name.value}`,
  () => fetchPackage(name.value),
);

if (error.value) {
  showError(
    getErrorStatus(error.value) === httpStatus.notFound
      ? { status: httpStatus.notFound, message: packageDetailLiterals.packageNotFound }
      : error.value,
  );
}

const isOwner = computed(() => !!pkg.value && user.value.user?.id === pkg.value.author.id);
const canUnpublish = computed(() => isModerator(user.value.user));

const aboutTab = "about";
const versionsTab = "versions";
const activeTab = ref<string | number>(aboutTab);
const tabs = computed<Array<TabsItem>>(() => [
  { label: packageDetailLiterals.tabs.about, value: aboutTab, icon: "i-lucide-file-text" },
  {
    label: packageDetailLiterals.tabs.versions(pkg.value?.versions.length ?? 0),
    value: versionsTab,
    icon: "i-lucide-tags",
  },
]);

useSeoMeta({ title: () => pkg.value?.latest.displayName ?? name.value });
</script>
