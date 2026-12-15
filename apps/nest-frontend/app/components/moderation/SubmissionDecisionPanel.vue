<template>
  <div v-if="submission.canDecide" class="flex flex-wrap gap-2">
    <ConfirmModal
      v-model:open="approveOpen"
      :title="literals.approveTitle(submission.name, submission.version)"
      :description="literals.approveDescription(authorName)"
      :confirm-label="literals.confirmApprove"
      :dismiss-label="literals.dismiss"
      color="success"
      :busy="busy"
      :initial-focus="() => approveField?.textareaRef"
      @confirm="confirmApprove"
    >
      <UButton
        data-testid="approve-submission"
        :disabled="!hydrated"
        icon="i-lucide-check"
        color="success"
        :label="literals.approve"
      />

      <template #body>
        <UFormField :label="literals.noteLabel" :hint="literals.approveNoteHint">
          <UTextarea
            ref="approveField"
            v-model="approveNote"
            :rows="noteRows"
            :placeholder="literals.approveNotePlaceholder"
            autoresize
            class="w-full"
          />
        </UFormField>
      </template>
    </ConfirmModal>

    <ConfirmModal
      v-model:open="rejectOpen"
      :title="literals.rejectTitle(submission.name, submission.version)"
      :description="literals.rejectDescription(authorName)"
      :confirm-label="literals.confirmReject"
      :dismiss-label="literals.dismiss"
      color="error"
      :busy="busy"
      :confirm-disabled="!rejectNoteWritten"
      :initial-focus="() => rejectField?.textareaRef"
      @confirm="confirmReject"
    >
      <UButton
        data-testid="reject-submission"
        :disabled="!hydrated"
        icon="i-lucide-x"
        color="error"
        variant="outline"
        :label="literals.reject"
      />

      <template #body>
        <UFormField
          data-testid="reject-note-field"
          :label="literals.noteLabel"
          :help="rejectNoteWritten ? undefined : literals.rejectNoteHelper"
          required
        >
          <UTextarea
            ref="rejectField"
            v-model="rejectNote"
            :rows="noteRows"
            :placeholder="literals.rejectNotePlaceholder"
            autoresize
            class="w-full"
          />
        </UFormField>
      </template>
    </ConfirmModal>
  </div>
</template>

<script setup lang="ts">
import { useMounted } from "@vueuse/core";
import httpStatus from "~/data/http-status.json";
import submissionUi from "~/features/submissions/submission-ui.json";

const props = defineProps<{
  submission: Pick<SubmissionDetail, "id" | "name" | "version" | "author" | "canDecide">;
}>();
const emit = defineEmits<{ decided: [] }>();

const literals = moderationLiterals.decision;
const noteRows = submissionUi.noteRows;
const approveOpen = ref(false);
const rejectOpen = ref(false);
const approveNote = ref("");
const rejectNote = ref("");
const rejectNoteWritten = computed(() => rejectNote.value.trim() !== "");
const authorName = computed(() => props.submission.author.name ?? literals.unknownAuthor);
const approveField = useTemplateRef("approveField");
const rejectField = useTemplateRef("rejectField");
const { busy, run } = useBusyAction();
// Server-rendered triggers do nothing until hydration, and a login lands here on a full page load.
const hydrated = useMounted();

function closeAndReport() {
  approveOpen.value = false;
  rejectOpen.value = false;
  emit("decided");
}

function decide(send: () => Promise<unknown>, done: string, failed: string) {
  return run(send, {
    done,
    failed,
    onDone: closeAndReport,
    onFailed: (error) => {
      if (getErrorStatus(error) === httpStatus.conflict) closeAndReport();
    },
  });
}

function confirmApprove() {
  const note = approveNote.value.trim() || undefined;
  return decide(
    () => approveSubmission(props.submission.id, note),
    literals.approved,
    literals.approveFailed,
  );
}

function confirmReject() {
  const note = rejectNote.value.trim();
  if (!note) return;
  return decide(
    () => rejectSubmission(props.submission.id, note),
    literals.rejected,
    literals.rejectFailed,
  );
}
</script>
