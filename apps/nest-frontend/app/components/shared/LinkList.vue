<script setup lang="ts" generic="T">
import pagination from "~/data/pagination.json";

defineProps<{
  items: T[];
  itemKey: (item: T) => string;
  total: number;
  itemsPerPage: number;
}>();

defineSlots<{
  row(props: { item: T }): unknown;
  empty(): unknown;
}>();

const page = defineModel<number>("page", { default: pagination.firstPage });
</script>

<template>
  <div v-if="items.length > 0" class="flex flex-1 flex-col gap-6">
    <ul class="m-0 list-none divide-y divide-default border-y border-default p-0">
      <li v-for="item in items" :key="itemKey(item)" class="m-0">
        <slot name="row" :item="item" />
      </li>
    </ul>
    <div v-if="total > itemsPerPage" class="mt-auto flex justify-center">
      <UPagination v-model:page="page" :total="total" :items-per-page="itemsPerPage" />
    </div>
  </div>
  <slot v-else name="empty" />
</template>
