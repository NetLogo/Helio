<template>
  <Footer
    class="bg-background! border-t border-default px-4! sm:px-6! lg:px-[max(2rem,calc((100vw-var(--ui-container))/2+2rem))]! pt-10! pb-8! shadow-none!"
  >
    <div
      class="grid gap-8 sm:grid-cols-2 sm:gap-x-12 lg:grid-cols-[minmax(0,1fr)_repeat(3,10rem)] lg:gap-x-12"
    >
      <div class="flex flex-col gap-3 sm:col-span-2 lg:col-span-1">
        <NuxtLink to="/" :aria-label="homeAriaLabel" class="w-fit">
          <WebsiteHeadline class="block h-10 w-auto lg:h-12" aria-hidden="true" />
        </NuxtLink>
        <p class="m-0 max-w-sm text-sm text-muted">{{ meta.description }}</p>
      </div>
      <nav
        v-for="column in FOOTER_COLUMNS"
        :key="column.title"
        :aria-label="column.title"
        :class="[
          'flex flex-col gap-3',
          column === longestColumn && 'sm:row-span-2 lg:row-span-1',
        ]"
      >
        <p class="m-0 text-sm font-medium text-highlighted">{{ column.title }}</p>
        <ul class="m-0 flex list-none flex-col gap-2 p-0">
          <li v-for="link in column.links" :key="link.href" class="m-0">
            <NuxtLink
              :to="link.href"
              :target="isExternalHref(link.href) ? '_blank' : undefined"
              :rel="isExternalHref(link.href) ? 'noopener noreferrer' : undefined"
              class="text-sm font-normal text-muted no-underline transition-colors hover:text-highlighted"
            >
              {{ link.title }}
            </NuxtLink>
          </li>
        </ul>
      </nav>
    </div>
    <p class="m-0 mt-10 max-w-none border-t border-default pt-6 text-xs text-muted">
      {{ layoutLiterals.footer.copyright(currentYear) }}
    </p>
  </Footer>
</template>

<script setup lang="ts">
import { WebsiteHeadline } from "~/assets/website-logo";
import { FOOTER_COLUMNS, isExternalHref } from "~/features/layout/footer";

const meta = useWebsite();
const currentYear = ref(new Date().getFullYear());

const longestColumn = FOOTER_COLUMNS.reduce((longest, column) =>
  column.links.length > longest.links.length ? column : longest,
);

const homeAriaLabel = computed(() => layoutLiterals.footer.homeAriaLabel(meta.value.name));

onMounted(() => {
  currentYear.value = new Date().getFullYear();
});
</script>
