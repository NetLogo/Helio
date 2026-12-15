<template>
  <div>
    <ClientNavbar />
    <UMain class="flex min-h-[80vh] flex-col">
      <slot />
    </UMain>
    <ClientFooter />
  </div>
</template>

<script setup lang="ts">
useHead({
  link: () => [
    {
      rel: "preconnect",
      href: "https://fonts.googleapis.com",
    },
  ],
});
</script>
