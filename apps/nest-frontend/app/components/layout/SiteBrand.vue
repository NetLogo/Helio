<template>
  <span class="flex items-center">
    <WebsiteHeadline class="hidden h-9 w-auto shrink-0 sm:block" aria-hidden="true" />
    <WebsiteLogoSimplified class="h-9 w-auto shrink-0 sm:hidden" aria-hidden="true" />
    <span class="sr-only">{{ meta.name }}</span>
  </span>
</template>

<script setup lang="ts">
import { WebsiteHeadline, WebsiteLogoSimplified } from "~/assets/website-logo";

const meta = useWebsite();
</script>
