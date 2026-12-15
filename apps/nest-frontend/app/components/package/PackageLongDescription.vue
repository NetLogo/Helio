<template>
  <h2 v-if="heading" class="m-0 border-b border-default pb-2 text-sm font-medium text-highlighted">
    {{ heading }}
  </h2>
  <!-- eslint-disable-next-line vue/no-v-html -- renderMarkdown drops raw HTML and sanitizes with the GitHub schema -->
  <div v-if="html" data-testid="long-description" class="long-description" v-html="html" />
</template>

<script setup lang="ts">
const props = defineProps<{ description: string; heading?: string }>();

const { data: html } = await useAsyncData(
  () => `long-description:${props.description}`,
  () => (props.description.trim() ? renderMarkdown(props.description) : Promise.resolve("")),
);
</script>

<style scoped>
.long-description {
  overflow-wrap: anywhere;
  font-size: 1rem;
  line-height: 1.75rem;
  color: var(--ui-text);
}

.long-description :deep(> :first-child) {
  margin-top: 0;
}

.long-description :deep(> :last-child) {
  margin-bottom: 0;
}

.long-description :deep(:is(p, ul, ol, pre, table, blockquote)) {
  margin: 0 0 1rem;
}

.long-description :deep(:is(h1, h2, h3, h4, h5, h6)) {
  margin: 1.5rem 0 0.75rem;
  font-weight: 600;
  line-height: 1.3;
  color: var(--ui-text-highlighted);
}

.long-description :deep(:is(h1, h2)) {
  padding-bottom: 0.375rem;
  border-bottom: 1px solid var(--ui-border);
}

.long-description :deep(h1) {
  font-size: 1.5rem;
}

.long-description :deep(h2) {
  font-size: 1.25rem;
}

.long-description :deep(:is(h3, h4, h5, h6)) {
  font-size: 1rem;
}

.long-description :deep(a) {
  color: var(--ui-primary);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.long-description :deep(:is(ul, ol)) {
  padding-left: 1.5rem;
}

.long-description :deep(ul) {
  list-style: disc;
}

.long-description :deep(ol) {
  list-style: decimal;
}

.long-description :deep(.task-list-item) {
  list-style: none;
  margin-left: -1.5rem;
}

.long-description :deep(.task-list-item input) {
  margin-right: 0.5rem;
}

.long-description :deep(blockquote) {
  width: auto;
  padding: 0 0 0 1rem;
  border-left: 2px solid var(--ui-border-accented);
  border-radius: 0;
  background: none;
  box-shadow: none;
  font-size: inherit;
  color: var(--ui-text-muted);
}

.long-description :deep(:is(code, pre)) {
  font-family: var(--font-mono);
  font-size: 0.875rem;
}

.long-description :deep(:not(pre) > code) {
  padding: 0.125rem 0.25rem;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
}

.long-description :deep(pre) {
  overflow-x: auto;
  padding: 0.75rem 1rem;
  border: 1px solid var(--ui-border);
  border-radius: var(--ui-radius);
  line-height: 1.5rem;
}

.long-description :deep(table) {
  display: block;
  overflow-x: auto;
  border-collapse: collapse;
  font-size: 0.875rem;
}

.long-description :deep(:is(th, td)) {
  padding: 0.375rem 0.75rem;
  border: 1px solid var(--ui-border);
  text-align: left;
}

.long-description :deep(th) {
  font-weight: 600;
}

.long-description :deep(hr) {
  height: 0;
  margin: 0 0 1rem;
  border: 0;
  border-top: 1px solid var(--ui-border);
  background: none;
}

.long-description :deep(img) {
  max-width: 100%;
}
</style>
