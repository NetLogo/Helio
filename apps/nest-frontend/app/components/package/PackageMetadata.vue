<template>
  <dl class="grid grid-cols-2 border-t border-default text-sm">
    <div v-if="homepageHref" class="col-span-2 grid gap-1 border-b border-default py-3">
      <dt class="text-muted">{{ fields.homepage }}</dt>
      <dd class="min-w-0">
        <a
          data-testid="package-homepage"
          :href="homepageHref"
          target="_blank"
          rel="noopener noreferrer nofollow"
          class="break-all text-highlighted hover:text-primary hover:underline"
        >
          {{ details.homepage }}
        </a>
      </dd>
    </div>
    <div class="grid gap-1 border-b border-default py-3">
      <dt class="text-muted">{{ fields.version }}</dt>
      <dd data-testid="package-metadata-version" class="break-all font-mono text-highlighted">
        {{ details.version }}
      </dd>
    </div>
    <div class="grid gap-1 border-b border-default py-3">
      <dt class="text-muted">{{ fields.license }}</dt>
      <dd class="break-all font-mono text-highlighted">
        <a
          v-if="licenseHref"
          data-testid="package-license"
          :href="licenseHref"
          target="_blank"
          rel="noopener"
          class="text-highlighted hover:text-primary hover:underline"
        >
          {{ details.license }}
        </a>
        <template v-else>{{ details.license }}</template>
      </dd>
    </div>
    <div v-if="details.publishedAt" class="col-span-2 grid gap-1 border-b border-default py-3">
      <dt class="text-muted">{{ publishedLabel }}</dt>
      <dd class="text-highlighted">
        <NuxtTime :datetime="details.publishedAt" date-style="medium" />
      </dd>
    </div>
    <slot />
    <div
      v-if="details.contributors.length > 0"
      class="col-span-2 grid gap-1 border-b border-default py-3"
    >
      <dt class="text-muted">{{ fields.contributors }}</dt>
      <dd data-testid="package-contributors">
        <ul class="m-0 list-none p-0">
          <li
            v-for="(contributor, index) in details.contributors"
            :key="`${index}-${contributor}`"
            class="m-0 p-0 text-highlighted"
          >
            {{ contributor }}
          </li>
        </ul>
      </dd>
    </div>
  </dl>
</template>

<script setup lang="ts">
import { buildLicenseUrl } from "~/features/shared/licenses";
import type { PackageVersion } from "~/features/packages/types";

const props = withDefaults(
  defineProps<{
    details: Pick<PackageVersion, "version" | "license" | "homepage" | "contributors"> &
      Partial<Pick<PackageVersion, "publishedAt">>;
    publishedLabel?: string;
  }>(),
  { publishedLabel: packageDetailLiterals.fields.published },
);

const fields = packageDetailLiterals.fields;
const homepageHref = computed(() => sanitizeUrl(props.details.homepage));
const licenseHref = computed(() => buildLicenseUrl(props.details.license));
</script>
