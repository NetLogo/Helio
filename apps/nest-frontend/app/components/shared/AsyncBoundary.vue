<template>
  <slot v-if="showLoading" name="loading"><Loading v-bind="$attrs" /></slot>
  <template v-else-if="pending" />
  <slot v-else-if="error" name="error" :error="error">
    <Error
      icon="i-lucide-alert-triangle"
      :title="sharedLiterals.boundary.errorTitle"
      :message="errorMessage"
      :data-testid="errorTestid"
      v-bind="$attrs"
    />
  </slot>
  <slot v-else-if="empty" name="empty">
    <Empty
      icon="lucide:square-dashed"
      :title="sharedLiterals.boundary.emptyTitle"
      v-bind="$attrs"
    />
  </slot>
  <slot v-else />
</template>

<script lang="ts" setup>
import { watchDebounced } from "@vueuse/core";

defineOptions({
  inheritAttrs: false,
});
const props = withDefaults(
  defineProps<{
    pending?: boolean;
    error?: unknown;
    empty?: boolean;
    loadingDelay?: number;
    errorTestid?: string;
  }>(),
  { loadingDelay: 200, error: undefined, errorTestid: undefined },
);

const errorMessage = computed(() =>
  props.error instanceof Error ? props.error.message : sharedLiterals.boundary.unexpectedError,
);

/*
 * Fetches that settle within the delay never paint the loading slot, which
 * otherwise flickers for a few frames on fast connections and cached data.
 * The server has no timers and hydration must match its markup, so both
 * paint it right away.
 */
const paintsImmediately = import.meta.server || useNuxtApp().isHydrating;
const settledPending = ref(paintsImmediately && props.pending);
watchDebounced(
  () => props.pending,
  (isPending) => (settledPending.value = isPending),
  { debounce: () => props.loadingDelay, immediate: !paintsImmediately },
);
const showLoading = computed(() => props.pending && settledPending.value);
</script>
