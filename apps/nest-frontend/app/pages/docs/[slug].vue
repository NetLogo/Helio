<script setup lang="ts">
import { renderGuide } from "~/features/docs/guide";

definePageMeta({ key: (route) => route.path });

const sources = import.meta.glob<string>("../../content/docs/*.md", { query: "?raw", import: "default" });
const slug = useRoute().params.slug;
const tocOpen = ref(false);
const load = sources[`../../content/docs/${slug}.md`];
if (!load) throw createError({ statusCode: 404 });

const { data: guide, error } = await useAsyncData(`docs:${slug}`, async () => renderGuide(await load()));
if (error.value) throw error.value;
useSeoMeta({ title: () => guide.value?.title });
</script>

<template>
  <div v-if="guide" id="guide-top" class="guide-page site-gutters grid items-start gap-8 pt-8 pb-16 lg:grid-cols-[minmax(0,1fr)_15rem] lg:gap-x-12">
    <header class="lg:col-span-2">
      <h1>{{ guide.title }}</h1>
    </header>
    <UContentToc
      v-model:open="tocOpen"
      :aria-label="guideLiterals.contents"
      :title="guideLiterals.contents"
      :links="guide.headings"
      highlight
      class="lg:order-last lg:top-[calc(var(--ui-header-height)+1.5rem)]"
      :ui="{
        container: 'py-3! lg:py-0!',
        title: 'bg-transparent px-0 py-0 text-base font-bold text-default',
        trailing: 'inline-flex lg:hidden',
        item: 'list-none',
      }"
      @move="tocOpen = false"
    />
    <article class="min-w-0">
      <template v-for="(block, index) in guide.blocks" :key="index">
        <GuideTemplate v-if="block.type === 'template'" :source="block.source" />
        <!-- eslint-disable-next-line vue/no-v-html -- renderGuide uses the sanitized Markdown tree -->
        <div v-else class="guide-body" v-html="block.html" />
      </template>
      <div class="mt-10 flex items-center justify-between">
        <a href="#guide-top" class="text-primary hover:underline">{{ guideLiterals.top }}</a>
        <UButton :to="submitPath" trailing-icon="i-lucide-arrow-right">{{ submitLiterals.heading }}</UButton>
      </div>
    </article>
  </div>
</template>

<style lang="scss" src="~/assets/styles/guide.scss"></style>
