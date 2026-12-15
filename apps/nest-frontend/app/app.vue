<template>
  <NuxtRouteAnnouncer />
  <NuxtLoadingIndicator color="var(--ui-primary)" :throttle="100" />
  <NuxtLayout>
    <PageBoundary>
      <UApp>
        <NuxtPage />
      </UApp>
    </PageBoundary>
  </NuxtLayout>
</template>

<script setup lang="ts">
const meta = useWebsite();

useHead({
  titleTemplate: (title) => (title ? `${title} - ${meta.value.name}` : meta.value.fullName),
});

if (import.meta.server) {
  useHead({
    meta: [{ name: "viewport", content: "width=device-width, initial-scale=1" }],
    link: [
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/icon-96x96.png", type: "image/png", sizes: "96x96" },
      { rel: "apple-touch-icon", href: "/apple-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
    htmlAttrs: {
      lang: "en",
    },
    bodyAttrs: {
      "class": "static"
    }
  });
  useSeoMeta({
    ogSiteName: layoutLiterals.site.ogSiteName,
    ogType: "website",
    twitterCard: "summary_large_image",
    twitterSite: layoutLiterals.site.twitterSite,
  });
}

onMounted(() => {
  document.body.classList.remove("static");
});
</script>
