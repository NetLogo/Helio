<template>
  <UButton
    v-if="url && isAllowedReturnUrl(url)"
    data-testid="return-to-netlogo"
    :href="url"
    external
    icon="i-lucide-undo-2"
    color="primary"
    variant="outline"
    :label="submissionLiterals.detail.returnToNetLogo"
  />
</template>

<script setup lang="ts">
defineProps<{ url: string | null }>();
</script>
