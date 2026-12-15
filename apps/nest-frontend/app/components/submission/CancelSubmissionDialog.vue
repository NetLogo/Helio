<template>
  <ConfirmModal
    v-if="submission.canCancel"
    v-model:open="open"
    :title="literals.cancelTitle"
    :description="literals.cancelDescription"
    :confirm-label="literals.cancelConfirm"
    :dismiss-label="literals.cancelDismiss"
    color="error"
    :busy="busy"
    @confirm="confirmCancel"
  >
    <UButton
      data-testid="cancel-submission"
      color="neutral"
      variant="ghost"
      size="sm"
      :label="submissionLiterals.detail.cancel"
    />
  </ConfirmModal>
</template>

<script setup lang="ts">
const props = defineProps<{ submission: Pick<SubmissionDetail, "id" | "canCancel"> }>();
const emit = defineEmits<{ canceled: [] }>();

const literals = submissionLiterals.submissionPage;
const open = ref(false);
const { busy, run } = useBusyAction();

function confirmCancel() {
  return run(() => cancelSubmission(props.submission.id), {
    done: literals.canceled,
    failed: literals.cancelFailed,
    onDone: () => {
      open.value = false;
      emit("canceled");
    },
  });
}
</script>
