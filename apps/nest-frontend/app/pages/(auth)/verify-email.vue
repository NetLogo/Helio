<template>
  <div class="grid gap-6">
    <AuthPageIntro
      icon="i-lucide-mail-check"
      :title="literals.title"
      :description="literals.description(website.name)"
    />

    <UAlert
      :description="statusDescription"
      icon="i-lucide-inbox"
      color="secondary"
      variant="subtle"
      :closable="false"
    />

    <form class="grid gap-4" @submit.prevent="resendVerification">
      <UFormField :label="authLiterals.emailField.label">
        <UInput
          v-model="email"
          type="email"
          icon="i-lucide-mail"
          :placeholder="authLiterals.emailField.placeholder"
          disabled
        />
      </UFormField>

      <UButton
        type="submit"
        class="w-full justify-center"
        size="lg"
        :loading="isSubmitting"
        :disabled="!canResend"
      >
        {{ resendButtonLabel }}
      </UButton>
      <UButton class="w-full justify-center" size="xs" variant="ghost" :to="signUpLink">
        {{ literals.differentEmail }}
      </UButton>
    </form>
  </div>
</template>

<script setup lang="ts">
import authCodes from "~/features/auth/auth-codes.json";
import authRules from "~/features/auth/auth-rules.json";
import { authRoutes, buildAuthLink, buildVerifyEmailLocation } from "~/utils/auth";

definePageMeta({
  layout: "auth",
  middleware: "guest",
});

const literals = authLiterals.verifyEmail;

useSeoMeta({
  title: literals.seoTitle,
  description: literals.seoDescription,
  robots: "noindex, nofollow",
});

const website = useWebsite();
const toast = useToast();
const router = useRouter();
const route = useRoute();
const { sendVerificationEmail } = useAuthActions();

const signUpLink = computed(() => buildAuthLink(authRoutes.signup, route.query.next));
const email = ref(typeof route.query.email === "string" ? route.query.email : "");
const isSubmitting = ref(false);
const cooldown = ref(-1);
const cooldownInterval = ref<ReturnType<typeof setInterval> | null>(null);
const canResend = computed(() => cooldown.value <= 0);
const resendButtonLabel = computed(() =>
  canResend.value ? literals.resend : literals.resendIn(cooldown.value),
);

const statusDescription = computed(() => {
  if (email.value) {
    return route.query.sent === authCodes.queryFlagOn
      ? literals.sentTo(email.value)
      : literals.canSendTo(email.value);
  }

  return literals.noEmail;
});

async function resendVerification() {
  if (!canResend.value) return;

  const parsed = emailOnlyValidator.safeParse({ email: email.value });

  if (!parsed.success) {
    toast.add({
      title: literals.invalidEmailToast.title,
      description: parsed.error.issues[0]?.message ?? literals.invalidEmailToast.description,
      icon: "i-lucide-mail-warning",
      color: "error",
    });
    return;
  }

  isSubmitting.value = true;

  const { error } = await sendVerificationEmail({
    email: parsed.data.email,
    next: route.query.next,
  });

  isSubmitting.value = false;

  if (error) {
    toast.add({
      title: literals.failedToast.title,
      description: error.message ?? literals.failedToast.description,
      icon: "i-lucide-x-circle",
      color: "error",
    });
    return;
  } else {
    toast.add({
      ...literals.sentToast,
      icon: "i-lucide-badge-check",
      color: "success",
    });
  }

  email.value = parsed.data.email;
  triggerCooldown();

  await router.replace(
    buildVerifyEmailLocation(parsed.data.email, route.query.next, { sent: true }),
  );
}

const triggerCooldown = () => {
  cooldown.value = authRules.verificationResendCooldownSeconds;

  const interval = setInterval(() => {
    cooldown.value -= 1;

    if (cooldown.value <= 0) {
      clearInterval(interval);
      cooldown.value = -1;
    }
  }, 1000);

  cooldownInterval.value = interval;
};

onBeforeUnmount(() => {
  if (cooldownInterval.value) {
    clearInterval(cooldownInterval.value);
  }
});
</script>
