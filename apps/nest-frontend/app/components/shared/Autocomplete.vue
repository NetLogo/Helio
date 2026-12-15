<script setup lang="ts" generic="T">
import { onClickOutside } from "@vueuse/core";

const props = defineProps<{
  open: boolean;
  pending: boolean;
  error?: unknown;
  items: T[];
  itemKey: (item: T) => string;
  label: string;
}>();

const emit = defineEmits<{ select: [item: T] }>();

defineSlots<{
  default(props: { inputAttrs: Record<string, unknown> }): unknown;
  item(props: { item: T }): unknown;
  empty(): unknown;
}>();

const route = useRoute();
const root = useTemplateRef("root");
const listId = useId();
const dismissed = ref(false);
const activeIndex = ref(-1);

const expanded = computed(() => props.open && !dismissed.value);
const activeId = computed(() =>
  expanded.value && activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined,
);

function optionId(index: number) {
  return `${listId}-option-${index}`;
}

function dismiss() {
  dismissed.value = true;
}

function reopen() {
  dismissed.value = false;
}

function moveActive(step: 1 | -1) {
  const last = props.items.length - 1;
  activeIndex.value = Math.min(Math.max(activeIndex.value + step, -1), last);
}

function onKeydown(event: KeyboardEvent) {
  if (!expanded.value || event.isComposing) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    moveActive(event.key === "ArrowDown" ? 1 : -1);
  } else if (event.key === "Escape") {
    event.preventDefault();
    dismiss();
  } else if (event.key === "Enter" && activeIndex.value >= 0) {
    const item = props.items[activeIndex.value];
    if (item === undefined) return;
    event.preventDefault();
    emit("select", item);
  }
}

function onFocusout(event: FocusEvent) {
  const next = event.relatedTarget;
  if (!(next instanceof Node) || !root.value?.contains(next)) dismiss();
}

const inputAttrs = computed(() => ({
  role: "combobox",
  autocomplete: "off",
  "aria-autocomplete": "list",
  "aria-expanded": String(expanded.value),
  "aria-controls": listId,
  "aria-activedescendant": activeId.value,
  onKeydown,
}));

watch(() => props.items, () => (activeIndex.value = -1));
watch(expanded, (isExpanded) => {
  if (!isExpanded) activeIndex.value = -1;
});
watch(() => route.fullPath, dismiss);
onClickOutside(root, dismiss);
</script>

<template>
  <div ref="root" class="relative w-full" @input="reopen" @focusin="reopen" @focusout="onFocusout">
    <slot :input-attrs="inputAttrs" />
    <div
      v-if="expanded"
      :id="listId"
      :role="items.length > 0 ? 'listbox' : undefined"
      :aria-label="items.length > 0 ? label : undefined"
      data-testid="autocomplete-panel"
      class="absolute inset-x-0 top-full z-20 max-h-96 overflow-y-auto divide-y divide-default rounded-b-md border border-t-0 border-default bg-default shadow-lg empty:hidden"
      @mouseleave="activeIndex = -1"
    >
      <AsyncBoundary :pending="pending && items.length === 0" :error="error" :empty="items.length === 0">
        <div
          v-for="(item, index) in items"
          :id="optionId(index)"
          :key="itemKey(item)"
          role="option"
          data-testid="autocomplete-option"
          :aria-selected="index === activeIndex"
          class="px-2 aria-selected:bg-elevated"
          @mouseenter="activeIndex = index"
        >
          <slot name="item" :item="item" />
        </div>
        <template #loading>
          <div class="flex min-h-48 items-center justify-center px-2 py-3 text-center" data-testid="autocomplete-status">
            <Loader />
          </div>
        </template>
        <template #error>
          <div class="flex min-h-48 items-center justify-center px-2 py-3 text-center" data-testid="autocomplete-status">
            <p class="m-0 text-sm text-error" role="alert">
              {{ sharedLiterals.boundary.errorMessage }}
            </p>
          </div>
        </template>
        <template #empty>
          <div class="flex min-h-48 items-center justify-center px-2 py-3 text-center" data-testid="autocomplete-status">
            <slot name="empty" />
          </div>
        </template>
      </AsyncBoundary>
    </div>
  </div>
</template>
