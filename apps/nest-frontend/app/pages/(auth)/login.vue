<template>
  <div class="grid gap-6">
    <UAuthForm
      :fields="fields"
      :schema="schema"
      :title="literals.title(meta.name)"
      loading-auto
      :submit="{
        label: literals.submit,
        color: 'primary',
        variant: 'solid',
      }"
      @submit="onSubmit"
    >
      <template #title>
        <h4 data-testid="login-heading" :data-variant="isForSubmit ? 'submit' : 'default'">
          {{ heading }}
        </h4>
      </template>
      <template #description>
        <span class="text-muted">
          <span v-if="isForSubmit" data-testid="login-submit-reason">{{
            literals.submitReason
          }}</span>
          {{ literals.noAccount }}
          <ULink :to="signUpLink" class="font-medium text-primary underline">{{
            literals.createAccount
          }}</ULink>
        </span>
      </template>

      <template v-if="formError" #validation>
        <UAlert
          data-testid="login-error"
          role="alert"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :title="formError"
        />
      </template>

      <template #password-hint>
        <ULink
          :to="authRoutes.resetPassword"
          class="text-sm font-medium text-neutral-dark underline"
          tabindex="-1"
        >
          {{ literals.forgotPassword }}
        </ULink>
      </template>
    </UAuthForm>
  </div>
</template>

<script setup lang="ts">
import type { FormSubmitEvent } from "@nuxt/ui";
import type * as z from "zod";
import authCodes from "~/features/auth/auth-codes.json";
import { authRoutes, buildAuthLink, buildVerifyEmailLocation, getSafeNextPath } from "~/utils/auth";
import { submitPath } from "~/features/submissions/paths";

definePageMeta({
  layout: "auth",
  middleware: "guest",
});

const literals = authLiterals.logIn;

useSeoMeta({
  title: literals.seoTitle,
  description: literals.seoDescription,
  robots: "noindex, nofollow",
});

const meta = useWebsite();
const toast = useToast();
const router = useRouter();
const route = useRoute();
const { signInWithEmail } = useAuthActions();
const { handleError } = useAuthResponse();
const formError = ref<string>();
const nextPath = computed(() => getSafeNextPath(route.query.next));
const isForSubmit = computed(() => nextPath.value === submitPath);
const heading = computed(() => (isForSubmit.value ? literals.headingForSubmit : literals.heading));
const signUpLink = computed(() => buildAuthLink(authRoutes.signup, route.query.next));
const fields = [...authLiterals.logInFields];
const schema = logInValidator;

type Schema = z.output<typeof schema>;

onMounted(() => {
  const notifications = [];

  if (route.query.verified === authCodes.queryFlagOn) {
    notifications.push({
      ...literals.verifiedToast,
      icon: "i-lucide-badge-check",
      color: "success" as const,
    });
  }

  if (route.query.reset === authCodes.queryFlagOn) {
    notifications.push({
      ...authLiterals.passwordUpdatedToast,
      icon: "i-lucide-key-round",
      color: "success" as const,
    });
  }

  if (!notifications.length) {
    return;
  }

  const nextQuery = { ...route.query };
  delete nextQuery.verified;
  delete nextQuery.reset;
  void router.replace({ query: nextQuery });

  for (const notification of notifications) {
    toast.add(notification);
  }
});

async function onSubmit(payload?: FormSubmitEvent<Schema>): Promise<void> {
  if (!payload) return;
  const { email, password, rememberMe } = payload.data;
  formError.value = undefined;

  try {
    const result = await signInWithEmail({
      email,
      password,
      rememberMe,
      next: route.query.next,
    });
    if (result.error?.code === authCodes.errorCodes.emailNotVerified) {
      await router.push(buildVerifyEmailLocation(email, route.query.next));
      return;
    }
    handleError(result);
  } catch (error) {
    formError.value =
      error instanceof Error ? error.message : authLiterals.responseErrors.unexpected;
    return;
  }

  await router.push(nextPath.value);
}
</script>
