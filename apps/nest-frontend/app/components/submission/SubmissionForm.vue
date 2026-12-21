<template>
  <UForm
    ref="formRef"
    :schema="submissionMetadataSchema"
    :state="state"
    :validate="validateOutsideSchema"
    class="grid gap-4"
    @submit="onSubmit"
    @error="onInvalid"
  >
    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField
        :label="fields.name"
        name="name"
        :description="hints.name(limits.nameMaxLength)"
        data-field="name"
        :ui="availabilityFieldUi"
        required
      >
        <template #hint>
          <PublishingGuideLink section="name-and-display-name">{{ hints.nameGuide }}</PublishingGuideLink>
        </template>
        <UInput v-model="state.name" class="w-full" :ui="{ base: 'font-mono' }" />
        <template v-if="nameHint?.blocking" #error>
          <PackageAvailabilityHint :hint="nameHint" />
        </template>
        <template v-else #help>
          <PackageAvailabilityHint :hint="nameHint" />
        </template>
      </UFormField>
      <UFormField
        :label="fields.version"
        name="version"
        :description="hints.version"
        data-field="version"
        :ui="availabilityFieldUi"
        required
      >
        <template #hint>
          <PublishingGuideLink section="versioning">{{ hints.versionGuide }}</PublishingGuideLink>
        </template>
        <UInput
          v-model="state.version"
          class="w-full"
          :ui="{ base: 'font-mono' }"
          @blur="canonicalizeVersion"
        />
        <template v-if="versionHint?.blocking" #error>
          <PackageAvailabilityHint :hint="versionHint" />
        </template>
        <template v-else #help>
          <PackageAvailabilityHint :hint="versionHint" />
        </template>
      </UFormField>
    </div>
    <UFormField
      :label="fields.displayName"
      name="displayName"
      data-field="displayName"
      :description="hints.displayName"
      required
    >
      <UInput v-model="state.displayName" class="w-full" />
    </UFormField>
    <UFormField
      :label="fields.shortDescription"
      name="shortDescription"
      data-field="shortDescription"
      :description="hints.shortDescription(limits.shortDescriptionMaxLength)"
      required
    >
      <UInput v-model="state.shortDescription" class="w-full" />
    </UFormField>
    <UFormField
      :label="fields.longDescription"
      name="longDescription"
      data-field="longDescription"
      :description="hints.longDescription(limits.longDescriptionMaxLength)"
      required
    >
      <template #hint>
        <PublishingGuideLink section="writing-a-description">{{ hints.descriptionGuide }}</PublishingGuideLink>
      </template>
      <UTextarea v-model="state.longDescription" :rows="8" class="w-full" />
    </UFormField>
    <UFormField
      :label="fields.contributors"
      name="contributors"
      :description="hints.contributors"
      :hint="submitLiterals.optional"
      :error-pattern="/^contributors/"
      data-field="contributors"
    >
      <UInputTags
        v-model="contributors"
        add-on-blur
        add-on-tab
        add-on-paste
        :placeholder="placeholders.contributors"
        :ui="{ input: 'leading-6' }"
        class="w-full"
      />
    </UFormField>
    <div class="grid gap-4 sm:grid-cols-2">
      <UFormField
        :label="fields.homepage"
        name="homepage"
        data-field="homepage"
        :description="hints.homepage"
        :hint="submitLiterals.optional"
        :ui="pairedFieldUi"
      >
        <UInput v-model="homepage" type="url" class="w-full" />
      </UFormField>
      <UFormField
        :label="fields.license"
        name="license"
        data-field="license"
        :description="hints.license"
        :ui="pairedFieldUi"
        required
      >
        <template #hint>
          <PublishingGuideLink section="choosing-a-license">{{ hints.licenseGuide }}</PublishingGuideLink>
        </template>
        <USelectMenu
          v-model="state.license"
          :items="licenseGroups"
          value-key="value"
          :filter-fields="['label', 'value']"
          create-item
          :placeholder="placeholders.license"
          :search-input="{ placeholder: placeholders.licenseSearch }"
          class="w-full"
          @create="selectCustomLicense"
        >
          <template #item-trailing="{ item }">
            <template v-if="item.value">
              <span v-if="isSpdxLicense(item.value)" class="font-mono text-xs text-muted">
                {{ item.value }}
              </span>
              <span v-else class="text-xs text-muted">{{ licenseLiterals.customNote }}</span>
            </template>
          </template>
          <template #create-item-label="{ item }">
            <span
              class="flex w-full flex-col whitespace-normal sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            >
              <span>{{ licenseLiterals.custom(item) }}</span>
              <span class="text-xs text-muted">{{ licenseLiterals.customNote }}</span>
            </span>
          </template>
        </USelectMenu>
      </UFormField>
    </div>
    <UFormField :label="fields.bundle" name="bundle" data-field="bundle" required>
      <template #description>
        {{ hints.bundle(bundleMaxMegabytes) }}
        <PublishingGuideLink section="bundle-layout">{{ hints.bundleLayoutLink }}</PublishingGuideLink>
      </template>
      <FileUploader
        v-model="file"
        :accept="packageRules.bundle.extension"
        :browse-labels="submitLiterals.bundleBrowse"
        :disabled="busy"
      />
    </UFormField>
    <UFormField name="turnstile" data-field="turnstile">
      <TurnstileWidget ref="turnstileRef" v-model="token" />
    </UFormField>
    <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
      <UButton
        type="submit"
        data-testid="submission-submit"
        :label="submissionLiterals.form.submit"
        :loading="busy"
        :disabled="busy"
      />
      <p
        data-testid="form-issues"
        :data-count="issuesLine ? invalidFields.length : 0"
        class="text-sm text-error"
        aria-live="polite"
      >
        {{ issuesLine }}
      </p>
    </div>
  </UForm>
</template>

<script setup lang="ts">
import type { FormError, FormSubmitEvent } from "@nuxt/ui";
import { usePackageAvailability } from "~/composables/submission/usePackageAvailability";
import packageRules from "~/features/packages/package-rules.json";
import submitForm from "~/features/submissions/submit-form.json";
import units from "~/data/units.json";
import { isSpdxLicense, listLicenseGroups } from "~/features/shared/licenses";

export type SubmissionFormPayload = {
  metadata: SubmissionMetadata;
  file: File;
  token: string;
};

const props = withDefaults(
  defineProps<{ initial?: Partial<SubmissionMetadata>; busy?: boolean }>(),
  { initial: () => ({}), busy: false },
);

const emit = defineEmits<{ submit: [payload: SubmissionFormPayload] }>();

const fields = submissionLiterals.fields;
const fieldOrder = Object.keys(fields) as Array<keyof typeof fields>;
const availabilityFieldUi = {
  container: "pb-0",
  error: "static mt-0 h-auto min-h-6 overflow-visible whitespace-normal text-sm leading-6",
  help: "static mt-0 h-auto min-h-6 overflow-visible whitespace-normal text-sm leading-6",
};
const pairedFieldUi = { description: "sm:min-h-6" };
const metadataFields = Object.keys(submissionMetadataSchema.shape) as Array<
  keyof SubmissionMetadata
>;
const { placeholders, hints, license: licenseLiterals } = submitLiterals;
const { limits } = packageRules;
const bundleMaxMegabytes = packageRules.bundle.maxSizeBytes / units.bytesPerMegabyte;

function canonicalVersionOf(version: string) {
  return normalizeVersion(version) ?? version;
}

function splitContributorNames(names: ReadonlyArray<string>): string[] {
  const split = names.flatMap((name) => name.split(",")).map((name) => name.trim());
  return [...new Set(split.filter((name) => name !== ""))];
}

const state = reactive({
  name: props.initial.name ?? "",
  version: canonicalVersionOf(props.initial.version ?? ""),
  displayName: props.initial.displayName ?? "",
  shortDescription: props.initial.shortDescription ?? "",
  longDescription: props.initial.longDescription ?? "",
  contributors: splitContributorNames(props.initial.contributors ?? []),
  homepage: props.initial.homepage || undefined,
  license: props.initial.license ?? submitForm.defaultLicense,
});

function canonicalizeVersion() {
  state.version = canonicalVersionOf(state.version);
}

const contributors = computed({
  get: () => state.contributors,
  set: (names: string[]) => {
    state.contributors = splitContributorNames(names);
  },
});

const homepage = computed({
  get: () => state.homepage ?? "",
  set: (value: string) => {
    state.homepage = value === "" ? undefined : value;
  },
});

const { nameHint, versionHint } = usePackageAvailability(
  () => state.name,
  () => state.version,
);

const licenseGroups = computed(() =>
  listLicenseGroups(state.license, {
    common: licenseLiterals.commonGroup,
    all: licenseLiterals.allGroup,
  }),
);

function selectCustomLicense(license: string) {
  state.license = license;
}

const file = ref<File | null>(null);
const token = ref("");
const formRef = useTemplateRef("formRef");
const turnstileRef = useTemplateRef("turnstileRef");

const bundleCheck = computed(() =>
  file.value ? submissionBundleSchema.safeParse(file.value) : null,
);
const attempted = ref(false);

function validateOutsideSchema(): FormError[] {
  const availabilityHints = [
    { name: "name", hint: nameHint.value },
    { name: "version", hint: versionHint.value },
  ];
  const availabilityErrors = availabilityHints.flatMap(({ name, hint }) =>
    hint?.blocking ? [{ name, message: hint.text }] : [],
  );
  const bundleMessage = file.value
    ? bundleCheck.value?.error?.issues[0]?.message
    : submissionLiterals.validation.bundleRequired;
  return [
    ...availabilityErrors,
    ...(bundleMessage ? [{ name: "bundle", message: bundleMessage }] : []),
    ...(token.value
      ? []
      : [{ name: "turnstile", message: submissionLiterals.validation.turnstileRequired }]),
  ];
}

function validateSilently(name: keyof typeof fields) {
  // UForm types names from the schema; bundle and turnstile errors come from the validate prop.
  void formRef.value?.validate({ name: name as keyof SubmissionMetadata, silent: true });
}

watch(
  () => nameHint.value?.blocking,
  () => validateSilently("name"),
);
watch(
  () => versionHint.value?.blocking,
  () => validateSilently("version"),
);
watch(file, () => validateSilently("bundle"));
watch(token, () => {
  if (attempted.value) validateSilently("turnstile");
});

const invalidFields = computed<Array<keyof typeof fields>>(() => {
  const errors: FormError[] = formRef.value?.getErrors() ?? [];
  const names = new Set(errors.map((error) => error.name?.split(".")[0]));
  return fieldOrder.filter((field) => names.has(field));
});

const issuesLine = computed<string | undefined>(() => {
  const [first] = invalidFields.value;
  if (!attempted.value || !first) return undefined;
  return submissionLiterals.form.issues(invalidFields.value.length, fields[first]);
});

function focusField(field: string) {
  const root = document.querySelector<HTMLElement>(`[data-field="${field}"]`);
  const focusable = root?.querySelector<HTMLElement>(
    'input:not([type="hidden"]):not([type="file"]), textarea, button, [tabindex="0"]',
  );
  if (focusable) focusable.focus();
  else root?.scrollIntoView({ block: "center" });
}

async function onInvalid() {
  attempted.value = true;
  await nextTick();
  const [first] = invalidFields.value;
  if (first) focusField(first);
}

onMounted(() => {
  if (Object.keys(props.initial).length > 0) {
    void formRef.value?.validate({ name: metadataFields, silent: true });
  }
});

function onSubmit(event: FormSubmitEvent<SubmissionMetadata>) {
  if (props.busy || !file.value) return;
  emit("submit", { metadata: event.data, file: file.value, token: token.value });
}

function resetVerification() {
  turnstileRef.value?.reset();
}

defineExpose({ resetVerification });
</script>
