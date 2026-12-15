<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="description"
    :dismissible="!busy"
    :close="!busy"
    :content="{ onOpenAutoFocus: focusInitialField }"
  >
    <slot />

    <template v-if="description" #description>
      <span data-testid="confirm-description">{{ description }}</span>
    </template>

    <template v-if="$slots.body" #body>
      <slot name="body" />
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton
          data-testid="confirm-dismiss"
          color="neutral"
          variant="ghost"
          :label="dismissLabel"
          :disabled="busy"
          @click="open = false"
        />
        <UButton
          data-testid="confirm-submit"
          :color="color"
          :label="confirmLabel"
          :loading="busy"
          :disabled="confirmDisabled"
          @click="emit('confirm')"
        />
      </div>
    </template>
  </UModal>
</template>

<script setup lang="ts">
const props = defineProps<{
  title: string;
  description?: string;
  confirmLabel: string;
  dismissLabel: string;
  color: "error" | "success";
  busy: boolean;
  confirmDisabled?: boolean;
  initialFocus?: () => HTMLElement | null | undefined;
}>();
const emit = defineEmits<{ confirm: [] }>();
const open = defineModel<boolean>("open", { default: false });

function focusInitialField(event: Event) {
  const field = props.initialFocus?.();
  if (!field) return;
  event.preventDefault();
  field.focus();
}
</script>
