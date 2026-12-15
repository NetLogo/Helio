<script setup lang="ts">
import type { NuxtError } from "#app";
import { authRoutes } from "~/utils/auth";
import { submissionsPath } from "~/features/submissions/paths";

const props = defineProps<{ error: NuxtError }>();

const literals = layoutLiterals.errorPage;
const route = useRoute();
const viewer = useUser();
const kind = computed(() => getErrorKind(props.error.status));
const isForbidden = computed(() => kind.value === "forbidden");
const heading = computed(() => getErrorPage(kind.value).title);
const detail = computed(() =>
  getErrorPage(kind.value).detail({ path: route.path, viewerName: viewer.value.user?.name }),
);

useSeoMeta({ title: heading, robots: "noindex, nofollow" });

function leaveTo(path: string) {
  return clearError({ redirect: path });
}
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <ClientNavbar />
    <UMain class="flex-1">
      <UContainer class="space-y-3 py-8">
        <h1 data-testid="error-heading" :data-kind="kind" class="m-0 text-2xl font-bold">{{ heading }}</h1>
        <p data-testid="error-detail" class="m-0 text-muted">{{ detail }}</p>
        <div class="flex flex-wrap gap-x-6 gap-y-2">
          <ULink
            data-testid="error-back"
            :to="authRoutes.packages"
            class="inline-block text-sm font-medium text-primary hover:underline"
            @click.prevent="leaveTo(authRoutes.packages)"
          >{{ literals.back }}</ULink>
          <ULink
            v-if="isForbidden && viewer.isLoggedIn"
            data-testid="error-submissions"
            :to="submissionsPath"
            class="inline-block text-sm font-medium text-primary hover:underline"
            @click.prevent="leaveTo(submissionsPath)"
          >{{ literals.mySubmissions }}</ULink>
        </div>
      </UContainer>
    </UMain>
    <ClientFooter />
  </div>
</template>
