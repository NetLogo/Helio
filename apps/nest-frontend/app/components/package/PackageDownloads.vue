<template>
  <section class="grid gap-4" :aria-label="packageDetailLiterals.downloads.heading">
    <div class="grid gap-1">
      <h2 class="m-0 text-sm font-medium text-muted">
        {{ packageDetailLiterals.downloads.bundle }}
      </h2>
      <div class="flex items-center border border-default">
        <a
          data-testid="download-bundle"
          :href="bundleUrl"
          :download="fileName"
          class="flex min-w-0 flex-1 items-center gap-2 px-3 py-2 font-mono text-sm text-highlighted hover:text-primary"
          @click="downloadFile"
        >
          <UIcon name="i-lucide-download" class="shrink-0 text-muted" />
          <span class="truncate">{{ fileName }}</span>
        </a>
        <UButton
          data-testid="copy-bundle"
          color="neutral"
          variant="ghost"
          class="mr-1 shrink-0"
          :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
          :aria-label="copied ? packageDetailLiterals.downloads.copied : copyLabel"
          @click="copy(bundleUrl)"
        />
      </div>
    </div>
    <UButton
      v-if="installable"
      data-testid="view-netlogo"
      class="group"
      :to="deepLink"
      :external="true"
      color="secondary"
      block
      size="lg"
      :label="packageDetailLiterals.downloads.viewInNetLogo"
    >
      <template #leading>
        <UIcon
          name="netlogo:turtles"
          aria-hidden="true"
          class="size-5 shrink-0 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1"
        />
      </template>
    </UButton>
  </section>
</template>

<script setup lang="ts">
import { useClipboard } from "@vueuse/core";
import externalLinks from "~/data/external-links.json";
import packageRules from "~/features/packages/package-rules.json";
import packageUi from "~/features/packages/package-ui.json";

const props = withDefaults(
  defineProps<{
    name: string;
    version: string;
    bundleUrl: string;
    installable?: boolean;
  }>(),
  { installable: false },
);

const fileName = computed(() => `${props.name}-${props.version}${packageRules.bundle.extension}`);
const deepLink = computed(() => `${externalLinks.netlogoLibrary}${props.name}`);
const copyLabel = packageDetailLiterals.downloads.copyUrl(
  packageDetailLiterals.downloads.bundle.toLowerCase(),
);

const { copy, copied } = useClipboard({ copiedDuring: packageUi.copiedFeedbackMs, legacy: true });

function isPlainClick(event: MouseEvent) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

// The download attribute is ignored cross origin, so without a Content-Disposition the store's hash would name the file.
async function downloadFile(event: MouseEvent) {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  try {
    await saveUrlAs(props.bundleUrl, fileName.value);
  } catch {
    window.location.assign(props.bundleUrl);
  }
}
</script>
