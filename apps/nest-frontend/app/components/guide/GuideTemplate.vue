<script setup lang="ts">
import { useClipboard } from "@vueuse/core";

const props = defineProps<{ source: string }>();
const markdown = ref(props.source);
const preview = ref(true);
const { copy, copied } = useClipboard({ legacy: true });
</script>

<template>
  <div class="mb-6 overflow-hidden rounded border border-default">
    <div class="flex flex-wrap items-center gap-1 border-b border-default p-2">
      <UButton size="sm" :variant="preview ? 'soft' : 'ghost'" :aria-pressed="preview" @click="preview = true">
        {{ guideLiterals.preview }}
      </UButton>
      <UButton size="sm" :variant="preview ? 'ghost' : 'soft'" :aria-pressed="!preview" @click="preview = false">
        {{ guideLiterals.markdown }}
      </UButton>
      <UButton size="sm" color="neutral" variant="outline" class="ml-auto" @click="copy(markdown)">
        <span aria-live="polite">{{ copied ? guideLiterals.copied : guideLiterals.copy }}</span>
      </UButton>
    </div>
    <div v-if="preview" class="p-5">
      <PackageLongDescription :description="markdown" />
    </div>
    <textarea
      v-else
      v-model="markdown"
      :aria-label="guideLiterals.markdown"
      rows="16"
      class="block w-full resize-y bg-muted p-4 font-mono text-sm"
    />
  </div>
</template>
