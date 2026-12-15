<template>
  <div :style="{ minHeight: `${submitForm.turnstileHeightPx}px` }">
    <NuxtTurnstile
      ref="turnstileRef"
      v-model="token"
      :options="{ 'expired-callback': clearToken, 'error-callback': clearToken }"
    />
  </div>
</template>

<script setup lang="ts">
import submitForm from "~/features/submissions/submit-form.json";

const token = defineModel<string>({ default: "" });
const turnstileRef = useTemplateRef("turnstileRef");

function clearToken() {
  token.value = "";
}

function reset() {
  clearToken();
  turnstileRef.value?.reset();
}

defineExpose({ reset });
</script>
