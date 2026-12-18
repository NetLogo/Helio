<template>
  <div class="flex min-h-screen flex-col bg-background">
    <header class="site-gutters flex items-center border-b border-default py-3">
      <NuxtLink to="/" :aria-label="homeAriaLabel" class="inline-flex">
        <SiteBrand />
      </NuxtLink>
    </header>
    <main class="flex flex-1 items-start justify-center px-4 py-10 sm:py-16">
      <div class="w-full max-w-md border border-default bg-background px-5 py-8 sm:px-8">
        <slot />
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
const meta = useWebsite();
const homeAriaLabel = computed(() => layoutLiterals.footer.homeAriaLabel(meta.value.name));
</script>
