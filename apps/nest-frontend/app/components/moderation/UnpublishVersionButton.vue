<template>
  <ConfirmModal
    v-model:open="open"
    :title="literals.title(name, version)"
    :description="literals.lead(author)"
    :confirm-label="literals.confirm(version)"
    :dismiss-label="literals.dismiss"
    color="error"
    :busy="busy"
    :confirm-disabled="!nameMatches"
    :initial-focus="() => confirmField?.inputRef"
    :ui="modalUi"
    @confirm="confirmUnpublish"
  >
    <UButton
      data-testid="unpublish-version"
      size="sm"
      icon="i-lucide-shield-check"
      color="error"
      variant="outline"
      :label="literals.open"
    >
      <template #trailing>
        <UBadge
          data-testid="unpublish-moderator-badge"
          size="xs"
          color="error"
          variant="soft"
          class="ml-1 max-sm:hidden"
          :label="literals.moderatorBadge"
        />
      </template>
    </UButton>

    <template #body>
      <div class="grid gap-4 text-sm">
        <ul class="m-0 grid list-disc gap-1 pl-5 leading-normal">
          <li v-for="consequence in literals.consequences" :key="consequence" class="m-0">
            {{ consequence }}
          </li>
        </ul>
        <UFormField data-testid="unpublish-confirm-field" :help="nameMatches ? undefined : literals.confirmNameHelper">
          <template #label>
            {{ literals.confirmNameLabel.before }}
            <code class="font-mono">{{ name }}</code>
            {{ literals.confirmNameLabel.after }}
          </template>
          <UInput
            ref="confirmField"
            v-model="typedName"
            data-testid="unpublish-confirm-name"
            autocomplete="off"
            class="w-full"
            :ui="{ base: 'font-mono' }"
          />
        </UFormField>
      </div>
    </template>
  </ConfirmModal>
</template>

<script setup lang="ts">
import httpStatus from "~/data/http-status.json";

const props = defineProps<{ name: string; version: string; author: string | null }>();

const literals = packageDetailLiterals.unpublish;
const modalUi = { title: "line-clamp-none" };
const open = ref(false);
const typedName = ref("");
const nameMatches = computed(() => typedName.value === props.name);
const confirmField = useTemplateRef("confirmField");

watch(open, (isOpen) => {
  if (!isOpen) typedName.value = "";
});
const { busy, run } = useBusyAction();

async function packageStillListed(): Promise<boolean> {
  try {
    await fetchPackage(props.name);
    return true;
  } catch (error) {
    return getErrorStatus(error) !== httpStatus.notFound;
  }
}

function confirmUnpublish() {
  return run(() => unpublishPackageVersion(props.name, props.version), {
    done: literals.done,
    failed: literals.failed,
    onDone: async () => {
      open.value = false;
      const listed = await packageStillListed();
      if (listed) await refreshNuxtData(`package:${props.name}`);
      else clearNuxtData(`package:${props.name}`);
      await navigateTo(listed ? buildPackagePath(props.name) : authRoutes.packages);
    },
  });
}
</script>
