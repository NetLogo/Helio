<script setup lang="ts">
import type { FormSubmitEvent } from "@nuxt/ui";
import type * as z from "zod";
import { authRoutes, buildAuthLink, buildVerifyEmailLocation } from "~/utils/auth";

definePageMeta({
  layout: "auth",
  middleware: "guest",
});

const literals = authLiterals.signUp;

useSeoMeta({
  title: literals.seoTitle,
  description: literals.seoDescription,
  robots: "noindex, nofollow",
});

const toast = useToast();
const router = useRouter();
const route = useRoute();
const { signUpWithEmail } = useAuthActions();
const loginLink = computed(() => buildAuthLink(authRoutes.login, route.query.next));
const fields = [...authLiterals.signUpFields];
const schema = signUpValidator;
type Schema = z.output<typeof schema>;

async function onSubmit(payload: FormSubmitEvent<Schema>) {
  const { name, email, password } = payload.data;
  const { error } = await signUpWithEmail({
    name,
    email,
    password,
    next: route.query.next,
  });

  if (error) {
    toast.add({
      title: literals.failedToast.title,
      description: error.message ?? literals.failedToast.description,
      icon: "i-lucide-x-circle",
      color: "error",
    });
    return;
  }

  await router.push(buildVerifyEmailLocation(payload.data.email, route.query.next, { sent: true }));
}
</script>

<template>
  <div>
    <UAuthForm
      ref="authform"
      :fields="fields"
      :schema="schema"
      :title="literals.heading"
      loading-auto
      :submit="{
        label: literals.submit,
        color: 'primary',
        variant: 'solid',
      }"
      @submit="onSubmit"
    >
      <template #title>
        <h4>{{ literals.heading }}</h4>
      </template>
      <template #description>
        <span class="text-muted">
          {{ literals.haveAccount }}
          <ULink :to="loginLink" class="font-medium text-primary underline">{{
            literals.logIn
          }}</ULink
          >.
        </span>
      </template>
    </UAuthForm>
  </div>
</template>
