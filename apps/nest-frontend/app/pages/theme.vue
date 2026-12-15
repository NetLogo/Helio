<script setup lang="ts">
// Dev only page: copy, sizes and fixtures stay inline here instead of literals and data files.
import type { ButtonProps } from "@nuxt/ui";
import httpStatus from "~/data/http-status.json";
import { makeThemeApiStub, type StubOutcome } from "./theme/-api-stub";
import {
  ACTIONABLE_SUBMISSION,
  DECIDED_SUBMISSION,
  HEADING_SIZES,
  LONG_DESCRIPTION,
  NETLOGO_RETURN_URL,
  PACKAGE_DETAIL,
  PACKAGE_ROWS,
  PACKAGE_TOTAL,
  PACKAGE_VERSION,
  SUBMISSION_ROWS,
  SUBMISSION_STATUSES,
  SWATCH_GROUPS,
  TEXT_SIZES,
} from "./theme/-fixtures";
import ThemeSection from "./theme/-ThemeSection.vue";
import ThemeSpecimen from "./theme/-ThemeSpecimen.vue";
import { usePackageAvailability } from "~/composables/submission/usePackageAvailability";

if (!import.meta.dev) {
  throw createError({ status: httpStatus.notFound, statusMessage: "Page not found" });
}

useSeoMeta({ title: "Theme", robots: "noindex, nofollow" });

const sections = [
  { id: "colors", title: "Colors" },
  { id: "typography", title: "Typography" },
  { id: "buttons", title: "Buttons" },
  { id: "inputs", title: "Inputs" },
  { id: "badges", title: "Badges" },
  { id: "rows", title: "Rows and lists" },
  { id: "detail", title: "Detail blocks" },
  { id: "panels", title: "Panels and dialogs" },
  { id: "feedback", title: "Feedback" },
  { id: "layout", title: "Layout" },
];

const resolvedColors = ref<Record<string, string>>({});
onMounted(() => {
  const style = getComputedStyle(document.documentElement);
  const variables = SWATCH_GROUPS.flatMap((group) => group.variables);
  resolvedColors.value = Object.fromEntries(
    variables.map((variable) => [variable, style.getPropertyValue(variable).trim()]),
  );
});

const buttonVariants: Array<{ label: string; props: ButtonProps }> = [
  { label: "primary solid", props: { color: "primary", variant: "solid" } },
  { label: "primary outline", props: { color: "primary", variant: "outline" } },
  { label: "neutral outline", props: { color: "neutral", variant: "outline" } },
  { label: "neutral ghost", props: { color: "neutral", variant: "ghost" } },
  { label: "primary link", props: { color: "primary", variant: "link" } },
  { label: "success solid", props: { color: "success", variant: "solid" } },
  { label: "error outline", props: { color: "error", variant: "outline" } },
];
const buttonStates: Array<{ label: string; props: ButtonProps }> = [
  { label: "default", props: {} },
  { label: "icon", props: { icon: "i-lucide-download" } },
  { label: "small", props: { size: "sm" } },
  { label: "disabled", props: { disabled: true } },
  { label: "loading", props: { loading: true } },
];

const inputStates = [
  { label: "default", error: undefined, disabled: false, focused: false },
  { label: "focused", error: undefined, disabled: false, focused: true },
  { label: "error", error: "Use lowercase letters, digits and dashes.", disabled: false, focused: false },
  { label: "disabled", error: undefined, disabled: true, focused: false },
];
const focusedUi = { base: "ring-2 ring-inset ring-netlogo-blue" };
const licenses = ["MIT", "GPL-2.0-or-later", "Apache-2.0"];
const textValue = ref("gis-tools");
const passwordValue = ref("correct horse battery");
const textareaValue = ref("Reads shapefiles into patches.");
const licenseValue = ref("MIT");
const searchValue = ref("gis");
const selectedBundle = ref<File | null>(null);
onMounted(() => {
  selectedBundle.value = new File(["bundle"], "gis-tools-1.2.0.zip", { type: "application/zip" });
});

const submissionInitial = {
  name: PACKAGE_VERSION.name,
  version: PACKAGE_VERSION.version,
  displayName: PACKAGE_VERSION.displayName,
  shortDescription: PACKAGE_VERSION.shortDescription,
  longDescription: "Reads shapefiles into patches.",
  contributors: ["Ada Lovelace"],
  license: PACKAGE_VERSION.license,
};

const packagePage = ref(1);
const submissionPage = ref(1);

const stubOutcomes: Array<{ label: string; value: StubOutcome }> = [
  { label: "Stub answers with success", value: "success" },
  { label: "Stub answers with failure", value: "failure" },
];
const stubOutcome = ref<StubOutcome>("success");
const apiStub = makeThemeApiStub(stubOutcome);
if (import.meta.client) {
  useApi().use(apiStub);
}
function ejectApiStub() {
  if (import.meta.client) useApi().eject(apiStub);
}
onBeforeRouteLeave(ejectApiStub);
onBeforeUnmount(ejectApiStub);

const availability = usePackageAvailability(
  () => PACKAGE_VERSION.name,
  () => PACKAGE_VERSION.version,
);

const inlineModal = {
  portal: false,
  modal: false,
  overlay: false,
  transition: false,
  dismissible: false,
  content: { onOpenAutoFocus: (event: Event) => event.preventDefault() },
  ui: { content: "static w-full max-w-none translate-x-0 translate-y-0 shadow-none" },
};

const boundaryError = new Error("Could not reach the registry. Check your connection and try again.");

const toast = useToast();
function showSuccessToast() {
  toast.add({ title: "Published gis-tools 1.2.0", color: "success", icon: "i-lucide-check" });
}
function showInfoToast() {
  toast.add({ title: "Copied the bundle URL", color: "info", icon: "i-lucide-copy" });
}
function showWarningToast() {
  toast.add({
    title: "Your session expires in 5 minutes",
    description: "Save your work, then sign in again.",
    color: "warning",
    icon: "i-lucide-clock",
  });
}
function showFailureToast() {
  showActionFailedToast("publish gis-tools 1.2.0", "The registry answered 503. Try again in a minute.");
}
</script>

<template>
  <UContainer class="py-8">
    <header class="grid gap-1 pb-6">
      <h1 class="m-0 text-2xl font-bold">Theme</h1>
      <p class="m-0 text-sm text-muted">
        Every component in every state, with fixture data. Dev only, never in the sitemap.
      </p>
    </header>

    <nav
      aria-label="Theme sections"
      class="sticky top-(--ui-header-height) z-10 -mx-4 overflow-x-auto border-y border-default bg-default/95 px-4 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <ul class="m-0 flex list-none gap-5 p-0 py-2.5 text-sm whitespace-nowrap">
        <li v-for="section in sections" :key="section.id" class="m-0">
          <a :href="`#${section.id}`" class="text-muted hover:text-highlighted">{{ section.title }}</a>
        </li>
      </ul>
    </nav>

    <ThemeSection id="colors" title="Colors">
      <div v-for="group in SWATCH_GROUPS" :key="group.name" class="grid gap-3">
        <h3 class="m-0 text-sm font-medium text-highlighted">{{ group.name }}</h3>
        <ul class="m-0 grid list-none grid-cols-2 gap-x-4 gap-y-4 p-0 sm:grid-cols-3 lg:grid-cols-5">
          <li v-for="variable in group.variables" :key="variable" class="m-0 grid min-w-0 gap-1.5">
            <span
              class="block h-12 border border-default"
              :style="{ background: `var(${variable})` }"
            />
            <p class="m-0 grid font-mono text-xs leading-5">
              <span class="truncate text-highlighted">{{ variable }}</span>
              <span class="truncate text-muted">{{ resolvedColors[variable] }}</span>
            </p>
          </li>
        </ul>
      </div>
    </ThemeSection>

    <ThemeSection id="typography" title="Typography">
      <div class="grid gap-4">
        <ThemeSpecimen
          v-for="heading in HEADING_SIZES"
          :key="heading.tag"
          :label="`${heading.tag} ${heading.variable}`"
        >
          <p :class="`text-${heading.tag}`" class="m-0 truncate" :style="{ fontSize: `var(${heading.variable})` }">
            NetLogo extensions
          </p>
        </ThemeSpecimen>
      </div>
      <div class="grid gap-4 lg:grid-cols-2">
        <ThemeSpecimen label="page title text-2xl font-bold">
          <p class="m-0 text-2xl font-bold">Packages</p>
        </ThemeSpecimen>
        <ThemeSpecimen label="section heading text-sm font-medium text-muted">
          <p class="m-0 text-sm font-medium text-muted">Versions</p>
        </ThemeSpecimen>
      </div>
      <div class="grid gap-4">
        <ThemeSpecimen v-for="size in TEXT_SIZES" :key="size.name" :label="`${size.name} ${size.variable}`">
          <p class="m-0 max-w-prose" :style="{ fontSize: `var(${size.variable})` }">
            Reads shapefiles and GeoJSON into patches, keeping the projection of the source file.
          </p>
        </ThemeSpecimen>
      </div>
      <div class="grid gap-4 sm:grid-cols-3">
        <ThemeSpecimen label="name, mono text-base bold">
          <p class="m-0 font-mono text-base font-bold text-highlighted">gis-tools</p>
        </ThemeSpecimen>
        <ThemeSpecimen label="version, mono text-sm">
          <p class="m-0 font-mono text-sm text-toned">1.2.0 • 3.0.0</p>
        </ThemeSpecimen>
        <ThemeSpecimen label="meta, mono text-xs muted">
          <p class="m-0 font-mono text-xs text-muted">v1.2.0 • Published Nov 2, 2026</p>
        </ThemeSpecimen>
      </div>
    </ThemeSection>

    <ThemeSection id="buttons" title="Buttons">
      <div class="grid gap-5">
        <div
          v-for="variant in buttonVariants"
          :key="variant.label"
          class="grid gap-2 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center"
        >
          <span class="font-mono text-xs text-muted">{{ variant.label }}</span>
          <div class="flex flex-wrap items-center gap-3">
            <UButton
              v-for="state in buttonStates"
              :key="state.label"
              v-bind="{ ...variant.props, ...state.props }"
              :label="state.label === 'default' ? 'Download' : state.label"
            />
          </div>
        </div>
      </div>
    </ThemeSection>

    <ThemeSection id="inputs" title="Inputs">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ThemeSpecimen v-for="state in inputStates" :key="state.label" :label="`text ${state.label}`">
          <UFormField label="Name" :error="state.error">
            <UInput
              v-model="textValue"
              class="w-full"
              :disabled="state.disabled"
              :ui="state.focused ? { ...focusedUi, base: `${focusedUi.base} font-mono` } : { base: 'font-mono' }"
            />
          </UFormField>
        </ThemeSpecimen>
        <ThemeSpecimen v-for="state in inputStates" :key="state.label" :label="`password ${state.label}`">
          <UFormField label="Password" :error="state.error && 'Use at least 12 characters.'">
            <UInput
              v-model="passwordValue"
              type="password"
              class="w-full"
              :disabled="state.disabled"
              :ui="state.focused ? focusedUi : undefined"
            />
          </UFormField>
        </ThemeSpecimen>
        <ThemeSpecimen v-for="state in inputStates" :key="state.label" :label="`textarea ${state.label}`">
          <UFormField label="Short description" :error="state.error && 'Keep it under 120 characters.'">
            <UTextarea
              v-model="textareaValue"
              :rows="3"
              class="w-full"
              :disabled="state.disabled"
              :ui="state.focused ? focusedUi : undefined"
            />
          </UFormField>
        </ThemeSpecimen>
        <ThemeSpecimen v-for="state in inputStates" :key="state.label" :label="`select ${state.label}`">
          <UFormField label="License" :error="state.error && 'Pick a license.'">
            <USelect
              v-model="licenseValue"
              :items="licenses"
              class="w-full"
              :disabled="state.disabled"
              :ui="state.focused ? focusedUi : undefined"
            />
          </UFormField>
        </ThemeSpecimen>
        <ThemeSpecimen v-for="state in inputStates" :key="state.label" :label="`SearchBar ${state.label}`">
          <UFormField :error="state.error && 'Type at least 2 characters.'">
            <UInput
              v-model="searchValue"
              icon="i-lucide-search"
              placeholder="Search packages"
              class="w-full"
              :disabled="state.disabled"
              :ui="state.focused ? focusedUi : undefined"
            />
          </UFormField>
        </ThemeSpecimen>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ThemeSpecimen
          v-for="state in inputStates"
          :key="state.label"
          :label="`FileUploader ${state.label}`"
        >
          <UFormField label="Bundle" :error="state.error && 'The bundle must be a zip under 50 MB.'">
            <FileUploader
              :browse-labels="{ button: 'Choose a zip file', drop: 'or drag and drop it here' }"
              :disabled="state.disabled"
              label="Drop the bundle here"
              description="A zip under 50 MB"
              class="w-full"
              :ui="state.focused ? focusedUi : undefined"
            />
          </UFormField>
        </ThemeSpecimen>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ThemeSpecimen label="FileUploader with a file">
          <FileUploader v-model="selectedBundle" class="w-full" />
        </ThemeSpecimen>
      </div>
      <div class="grid gap-10 lg:grid-cols-2">
        <ThemeSpecimen label="SubmissionForm idle">
          <ClientOnly>
            <SubmissionForm :initial="submissionInitial" />
          </ClientOnly>
        </ThemeSpecimen>
        <ThemeSpecimen label="SubmissionForm busy">
          <ClientOnly>
            <SubmissionForm :initial="submissionInitial" busy />
          </ClientOnly>
        </ThemeSpecimen>
      </div>
    </ThemeSection>

    <ThemeSection id="badges" title="Badges">
      <div class="flex flex-wrap gap-x-6 gap-y-4">
        <ThemeSpecimen v-for="status in SUBMISSION_STATUSES" :key="status" :label="status">
          <div><SubmissionStatusBadge :status="status" /></div>
        </ThemeSpecimen>
      </div>
    </ThemeSection>

    <ThemeSection id="rows" title="Rows and lists">
      <ThemeSpecimen :label="`LinkListRow package rows, ${PACKAGE_TOTAL} total, ${PACKAGE_ROWS.length} per page`">
        <LinkList
          v-model:page="packagePage"
          :items="PACKAGE_ROWS"
          :item-key="(item) => item.name"
          :total="PACKAGE_TOTAL"
          :items-per-page="PACKAGE_ROWS.length"
        >
          <template #row="{ item }">
            <LinkListRow
              :to="buildPackagePath(item.name)"
              :name="item.name"
              :version="item.versions[0]"
              :author="item.author.name"
              date-label="Published"
              :datetime="item.publishedAt"
              :description="item.shortDescription"
            />
          </template>
        </LinkList>
      </ThemeSpecimen>
      <ThemeSpecimen label="LinkListRow with badge and author">
        <LinkList
          v-model:page="submissionPage"
          :items="SUBMISSION_ROWS"
          :item-key="(item) => item.id"
          :total="SUBMISSION_ROWS.length"
          :items-per-page="SUBMISSION_ROWS.length"
        >
          <template #row="{ item }">
            <LinkListRow
              :to="buildSubmissionPath(item.id)"
              :name="item.name"
              :version="item.version"
              :author="item.author.name"
              date-label="Submitted"
              :datetime="item.createdAt"
              :description="item.shortDescription"
            >
              <template #badge><SubmissionStatusBadge :status="item.status" /></template>
            </LinkListRow>
          </template>
        </LinkList>
      </ThemeSpecimen>
      <ThemeSpecimen label="LinkListRow with badge, without author">
        <LinkList
          :items="SUBMISSION_ROWS"
          :item-key="(item) => item.id"
          :total="SUBMISSION_ROWS.length"
          :items-per-page="SUBMISSION_ROWS.length"
        >
          <template #row="{ item }">
            <LinkListRow
              :to="buildSubmissionPath(item.id)"
              :name="item.name"
              :version="item.version"
              date-label="Submitted"
              :datetime="item.createdAt"
              :description="item.shortDescription"
            >
              <template #badge><SubmissionStatusBadge :status="item.status" /></template>
            </LinkListRow>
          </template>
        </LinkList>
      </ThemeSpecimen>
      <ThemeSpecimen label="LinkList empty">
        <LinkList :items="[]" :item-key="() => ''" :total="0" :items-per-page="0">
          <template #row />
          <template #empty>
            <Empty
              icon="i-lucide-package-search"
              title="No packages match gsi"
              description="Check the spelling or search for a shorter name."
            />
          </template>
        </LinkList>
      </ThemeSpecimen>
    </ThemeSection>

    <ThemeSection id="detail" title="Detail blocks">
      <DetailColumns>
        <PackageHeader :details="PACKAGE_VERSION" :author="PACKAGE_DETAIL.author">
          <template #actions>
            <UButton color="neutral" variant="outline" size="sm" icon="i-lucide-pencil" label="Edit" />
          </template>
        </PackageHeader>
        <PackageLongDescription :description="LONG_DESCRIPTION" heading="Readme" />
        <template #aside>
          <PackageMetadata :details="PACKAGE_VERSION" />
          <PackageDownloads
            :name="PACKAGE_VERSION.name"
            :version="PACKAGE_VERSION.version"
            :bundle-url="PACKAGE_VERSION.bundleUrl"
            installable
          />
          <PackageVersionsTable
            :name="PACKAGE_DETAIL.name"
            :versions="PACKAGE_DETAIL.versions"
            :author="PACKAGE_DETAIL.author.name"
          />
        </template>
      </DetailColumns>
      <div class="grid gap-8 lg:grid-cols-3">
        <ThemeSpecimen label="PackageHeader without author">
          <PackageHeader :details="{ ...PACKAGE_VERSION, name: 'csv', version: '0.9.0' }" />
        </ThemeSpecimen>
        <ThemeSpecimen label="PackageVersionsTable as a moderator">
          <PackageVersionsTable
            :name="PACKAGE_DETAIL.name"
            :versions="PACKAGE_DETAIL.versions"
            :author="PACKAGE_DETAIL.author.name"
            can-unpublish
          />
        </ThemeSpecimen>
        <ThemeSpecimen label="PackageMetadata minimal, PackageDownloads bundle only">
          <PackageMetadata
            :details="{ version: '0.9.0', license: 'MIT', homepage: null, contributors: [] }"
          />
          <PackageDownloads
            name="csv"
            version="0.9.0"
            :bundle-url="PACKAGE_VERSION.bundleUrl"
          />
        </ThemeSpecimen>
      </div>
      <ThemeSpecimen label="SubmissionSummary rejected with a moderator note">
        <SubmissionSummary :submission="DECIDED_SUBMISSION" />
      </ThemeSpecimen>
    </ThemeSection>

    <ThemeSection id="panels" title="Panels and dialogs">
      <div class="grid gap-4 lg:grid-cols-3">
        <ThemeSpecimen label="ConfirmModal error">
          <ConfirmModal
            v-bind="inlineModal"
            :open="true"
            title="Unpublish gis-tools 1.2.0?"
            description="The version disappears from search. Existing downloads keep working."
            confirm-label="Unpublish"
            dismiss-label="Keep it"
            color="error"
            :busy="false"
          />
        </ThemeSpecimen>
        <ThemeSpecimen label="ConfirmModal success with body">
          <ConfirmModal
            v-bind="inlineModal"
            :open="true"
            title="Approve gis-tools 1.2.0?"
            description="The version goes live right away."
            confirm-label="Approve"
            dismiss-label="Cancel"
            color="success"
            :busy="false"
          >
            <template #body>
              <UFormField label="Note" hint="Optional">
                <UTextarea :rows="3" class="w-full" />
              </UFormField>
            </template>
          </ConfirmModal>
        </ThemeSpecimen>
        <ThemeSpecimen label="ConfirmModal busy">
          <ConfirmModal
            v-bind="inlineModal"
            :open="true"
            title="Cancel this submission?"
            description="Moderators stop reviewing it. You can submit again later."
            confirm-label="Cancel submission"
            dismiss-label="Keep it"
            color="error"
            :busy="true"
          />
        </ThemeSpecimen>
      </div>
      <div class="grid gap-3">
        <URadioGroup
          v-model="stubOutcome"
          :items="stubOutcomes"
          orientation="horizontal"
          legend="Dialogs below talk to a stub, never the backend. Each answer takes about a second."
          :ui="{ legend: 'text-sm text-muted mb-2 font-normal', fieldset: 'flex-wrap gap-x-6 gap-y-2' }"
        />
        <div class="grid gap-6 sm:grid-cols-3">
          <ThemeSpecimen label="SubmissionDecisionPanel">
            <SubmissionDecisionPanel :submission="ACTIONABLE_SUBMISSION" />
          </ThemeSpecimen>
          <ThemeSpecimen label="CancelSubmissionDialog">
            <div><CancelSubmissionDialog :submission="ACTIONABLE_SUBMISSION" /></div>
          </ThemeSpecimen>
          <ThemeSpecimen label="UnpublishVersionButton, success navigates away">
            <div>
              <UnpublishVersionButton
                :name="PACKAGE_VERSION.name"
                :version="PACKAGE_VERSION.version"
                :author="PACKAGE_DETAIL.author.name"
              />
            </div>
          </ThemeSpecimen>
        </div>
      </div>
    </ThemeSection>

    <ThemeSection id="feedback" title="Feedback">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ThemeSpecimen label="AsyncBoundary pending">
          <div class="border border-default">
            <AsyncBoundary pending :loading-delay="0" />
          </div>
        </ThemeSpecimen>
        <ThemeSpecimen label="AsyncBoundary error">
          <div class="border border-default">
            <AsyncBoundary :error="boundaryError" />
          </div>
        </ThemeSpecimen>
        <ThemeSpecimen label="AsyncBoundary empty">
          <div class="border border-default">
            <AsyncBoundary empty />
          </div>
        </ThemeSpecimen>
        <ThemeSpecimen label="AsyncBoundary ready">
          <div class="border border-default p-4">
            <AsyncBoundary>
              <p class="m-0 text-sm text-toned">The slot content renders once data arrives.</p>
            </AsyncBoundary>
          </div>
        </ThemeSpecimen>
      </div>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ThemeSpecimen label="Empty">
          <Empty title="No submissions yet" description="Submit a package from the Submit page." />
        </ThemeSpecimen>
        <ThemeSpecimen label="Error default action">
          <Error />
        </ThemeSpecimen>
        <ThemeSpecimen label="Loader">
          <Loader />
        </ThemeSpecimen>
        <ThemeSpecimen label="Loading with slot">
          <Loading><p class="m-0 mt-2 text-sm text-muted">Loading packages</p></Loading>
        </ThemeSpecimen>
      </div>
      <ThemeSpecimen label="toasts">
        <div class="flex flex-wrap gap-3">
          <UButton color="success" variant="outline" label="Success toast" @click="showSuccessToast" />
          <UButton color="info" variant="outline" label="Info toast" @click="showInfoToast" />
          <UButton color="warning" variant="outline" label="Warning toast" @click="showWarningToast" />
          <UButton color="error" variant="outline" label="Failure toast" @click="showFailureToast" />
        </div>
      </ThemeSpecimen>
    </ThemeSection>

    <ThemeSection id="layout" title="Layout">
      <ThemeSpecimen label="DetailColumns, aside first on phones">
        <DetailColumns>
          <div class="grid h-48 place-items-center border border-dashed border-accented text-sm text-muted">
            Main column
          </div>
          <div class="grid h-24 place-items-center border border-dashed border-accented text-sm text-muted">
            Second main block
          </div>
          <template #aside>
            <div class="grid h-32 place-items-center border border-dashed border-accented text-sm text-muted">
              Aside, 20rem
            </div>
          </template>
        </DetailColumns>
      </ThemeSpecimen>
      <div class="grid gap-8 sm:grid-cols-3">
        <ThemeSpecimen label="AuthPageIntro">
          <AuthPageIntro icon="i-lucide-log-in" title="Sign in to the NetLogo Package Manager" description="Use your NetLogo account." />
        </ThemeSpecimen>
        <ThemeSpecimen label="ReturnToNetLogoLink">
          <div><ReturnToNetLogoLink :url="NETLOGO_RETURN_URL" /></div>
        </ThemeSpecimen>
        <ThemeSpecimen label="PackageAvailabilityHint, stubbed check">
          <ClientOnly>
            <div class="grid gap-1 text-sm">
              <PackageAvailabilityHint :hint="availability.nameHint.value" />
              <PackageAvailabilityHint :hint="availability.versionHint.value" />
            </div>
          </ClientOnly>
        </ThemeSpecimen>
      </div>
    </ThemeSection>
  </UContainer>
</template>
