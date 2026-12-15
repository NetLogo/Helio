<template>
  <div class="grid gap-6">
    <AuthPageIntro
      icon="i-lucide-key-round"
      :title="isTokenFlow ? literals.tokenTitle : literals.requestTitle"
      :description="introDescription"
    />

    <UAlert
      v-if="showInvalidTokenMessage"
      data-testid="reset-invalid-token"
      :title="literals.invalidToken.title"
      :description="literals.invalidToken.description"
      icon="i-lucide-triangle-alert"
      color="warning"
      variant="subtle"
      :closable="false"
    />

    <UAlert
      v-if="requestSucceeded && !isTokenFlow"
      data-testid="reset-request-success"
      :title="literals.checkInbox"
      :description="successDescription"
      icon="i-lucide-inbox"
      color="success"
      variant="subtle"
      :closable="false"
    />

    <UAlert
      v-if="requestError"
      data-testid="reset-request-error"
      :title="literals.requestFailedTitle"
      :description="requestError"
      icon="i-lucide-triangle-alert"
      color="error"
      variant="subtle"
      :closable="false"
    />

    <UAlert
      v-if="resetError"
      data-testid="reset-error"
      :title="literals.resetFailedTitle"
      :description="resetError"
      icon="i-lucide-x-circle"
      color="error"
      variant="subtle"
      :closable="false"
    />

    <form v-if="!isTokenFlow" class="grid gap-4" @submit.prevent="requestResetLink">
      <UFormField :label="authLiterals.emailField.label">
        <UInput
          v-model="email"
          type="email"
          icon="i-lucide-mail"
          :placeholder="authLiterals.emailField.placeholder"
        />
      </UFormField>

      <UButton type="submit" class="w-full justify-center" :loading="isRequesting" variant="solid">
        {{ literals.sendLink }}
      </UButton>
    </form>

    <form v-else class="grid gap-4" @submit.prevent="resetPassword">
      <UFormField :label="literals.newPasswordLabel">
        <UInput
          v-model="password"
          type="password"
          icon="i-lucide-lock"
          :placeholder="literals.newPasswordPlaceholder"
        />
      </UFormField>

      <UFormField :label="literals.confirmPasswordLabel">
        <UInput
          v-model="confirmPassword"
          type="password"
          icon="i-lucide-shield-check"
          :placeholder="literals.confirmPasswordPlaceholder"
        />
      </UFormField>

      <UButton type="submit" class="w-full justify-center" size="lg" :loading="isResetting">
        {{ literals.submit }}
      </UButton>
    </form>

    <div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <UButton
        v-if="isTokenFlow"
        class="justify-center sm:flex-1"
        color="neutral"
        variant="ghost"
        @click="returnToRequestForm"
      >
        {{ literals.needNewLink }}
      </UButton>
      <UButton
        v-else-if="requestSucceeded"
        class="justify-center sm:flex-1"
        color="neutral"
        variant="ghost"
        @click="tryAnotherEmail"
      >
        {{ literals.tryAnotherEmail }}
      </UButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import authCodes from "~/features/auth/auth-codes.json";
import { authRoutes } from "~/utils/auth";

definePageMeta({
  layout: "auth",
});

const literals = authLiterals.resetPassword;

useSeoMeta({
  title: literals.seoTitle,
  description: literals.seoDescription,
  robots: "noindex, nofollow",
});

const route = useRoute();
const router = useRouter();
const toast = useToast();
const user = useUser();
const { requestPasswordReset, resetPassword: submitPasswordReset } = useAuthActions();
const token = computed(() => (typeof route.query.token === "string" ? route.query.token : null));
const isTokenFlow = computed(() => Boolean(token.value));
const showInvalidTokenMessage = computed(
  () => route.query.error === authCodes.errorCodes.invalidToken,
);
const introDescription = computed(() =>
  isTokenFlow.value ? literals.tokenDescription : literals.requestDescription,
);
const email = ref(
  typeof route.query.email === "string"
    ? route.query.email
    : user.value.isLoggedIn
      ? user.value.email
      : "",
);
const password = ref("");
const confirmPassword = ref("");
const isRequesting = ref(false);
const isResetting = ref(false);
const requestSucceeded = ref(false);
const requestedEmail = ref("");
const requestError = ref<string | null>(null);
const resetError = ref<string | null>(null);

const successDescription = computed(() =>
  requestedEmail.value ? literals.sentTo(requestedEmail.value) : literals.sentToUnknown,
);

async function requestResetLink() {
  if (isRequesting.value) {
    return;
  }

  const parsed = emailOnlyValidator.safeParse({ email: email.value });

  if (!parsed.success) {
    requestError.value = parsed.error.issues[0]?.message ?? literals.emailRequired;
    return;
  }

  requestError.value = null;
  requestSucceeded.value = false;
  resetError.value = null;
  isRequesting.value = true;

  const { error } = await requestPasswordReset({
    email: parsed.data.email,
  });

  isRequesting.value = false;

  if (error) {
    requestError.value =
      error.code === authCodes.errorCodes.resetPasswordDisabled
        ? literals.resetDisabled
        : (error.message ?? literals.requestFailed);
    return;
  }

  email.value = parsed.data.email;
  requestedEmail.value = parsed.data.email;
  requestSucceeded.value = true;

  await navigateTo({
    path: authRoutes.resetPassword,
    query: { email: parsed.data.email },
  });
}

async function resetPassword() {
  if (isResetting.value) {
    return;
  }

  if (!token.value) {
    await navigateTo({
      path: authRoutes.resetPassword,
      query: { error: authCodes.errorCodes.invalidToken },
    });
    return;
  }

  const parsed = resetPasswordValidator.safeParse({
    password: password.value,
    confirmPassword: confirmPassword.value,
  });

  if (!parsed.success) {
    resetError.value = parsed.error.issues[0]?.message ?? literals.invalidPassword;
    return;
  }

  resetError.value = null;
  isResetting.value = true;

  const { error } = await submitPasswordReset({
    token: token.value,
    newPassword: parsed.data.password,
  });

  isResetting.value = false;

  if (error?.code === authCodes.errorCodes.invalidToken) {
    await navigateTo({
      path: authRoutes.resetPassword,
      query: { error: authCodes.errorCodes.invalidToken },
    });
    return;
  }

  if (error) {
    resetError.value = error.message ?? literals.resetFailed;
    return;
  }

  if (user.value.isLoggedIn) {
    toast.add({
      ...authLiterals.passwordUpdatedToast,
      icon: "i-lucide-key-round",
      color: "success",
    });
    await router.push(authRoutes.packages);
    return;
  }

  await router.push({ path: authRoutes.login, query: { reset: authCodes.queryFlagOn } });
}

async function returnToRequestForm() {
  requestError.value = null;
  resetError.value = null;
  password.value = "";
  confirmPassword.value = "";
  await navigateTo({
    path: authRoutes.resetPassword,
    query: email.value ? { email: email.value } : {},
  });
}

function tryAnotherEmail() {
  requestSucceeded.value = false;
  requestedEmail.value = "";
  email.value = user.value.isLoggedIn ? user.value.email : "";
}
</script>
