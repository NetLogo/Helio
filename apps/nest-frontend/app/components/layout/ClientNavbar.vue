<template>
  <Navbar
    id="main-navbar"
    ref="navbar"
    class="bg-background! py-3! px-4! sm:px-6! lg:px-[max(2rem,calc((100vw-var(--ui-container))/2+2rem))]! shadow-none! mx-auto flex-1 w-full border-b border-default max-[1256px]:[&>div:first-of-type]:flex-wrap"
    :brand="brand"
    brand-href="/"
    :brand-attrs="brandAttrs"
  >
    <NavbarActionsContainer
      class="flex-1 ml-6! max-[1256px]:order-last max-[1256px]:basis-full max-[1256px]:ml-0!"
    >
      <HeaderSearch />
    </NavbarActionsContainer>

    <NavbarLinksContainer class="flex-none!">
      <NavbarItem
        v-for="link in navbarLinks"
        :key="link.title"
        :title="link.title"
        :href="link.href"
        :active="link.active"
        class="rounded-md transition-colors"
      />
    </NavbarLinksContainer>

    <NavbarActionsContainer class="gap-3! ml-0!">
      <UDropdownMenu v-if="user.isLoggedIn" :items="userDropdownItems" :content="{ align: 'end' }">
        <template #user-info>
          <UUser
            class="text-left"
            :name="user.name"
            :description="user.email"
            :avatar="{ src: user.image ?? undefined, alt: user.name }"
          />
        </template>
        <template #default="{ open }">
          <UButton
            color="neutral"
            variant="ghost"
            :aria-label="layoutLiterals.accountMenu"
            class="group flex gap-2 items-center p-1 hover:bg-neutral-lighter/30 rounded-full"
            :class="{ 'bg-neutral-lighter/30': open }"
          >
            <UAvatar
              :src="user.image ?? undefined"
              :alt="user.name"
              size="sm"
              class="rounded-full bg-neutral-lighter"
            />
            <UIcon
              name="i-lucide-chevron-down"
              class="text-muted group-hover:text-toned transition-transform"
              :class="{ 'rotate-180': open }"
            />
          </UButton>
        </template>
      </UDropdownMenu>
      <div v-else class="flex items-center gap-4">
        <UButton color="neutral" variant="outline" class="rounded-none" :to="authRoutes.signup">
          {{ layoutLiterals.signUp }}
        </UButton>
        <UButton data-show-from="lg" color="neutral" variant="link" :to="authRoutes.login">
          {{ layoutLiterals.logIn }}
        </UButton>
      </div>
    </NavbarActionsContainer>
  </Navbar>

  <NavbarHeightTracker navbar-selector="#main-navbar" />
</template>

<script setup lang="ts">
import type { DropdownMenuItem } from "@nuxt/ui";
import type { Navbar as _Navbar } from "@repo/vue-ui/components/navbar/index";
import SiteBrand from "~/components/layout/SiteBrand.vue";
import { listAccountMenuLinks } from "~/features/layout/navigation";

const route = useRoute();
const router = useRouter();
const { signOut } = useAuthActions();
const user = useUser();

const userDropdownItems = computed<Array<Array<DropdownMenuItem>>>(() => {
  if (user.value.isLoggedIn) {
    return [
      [
        {
          slot: "user-info",
        },
      ],
      listAccountMenuLinks(user.value.user).map((link) => ({
        label: link.title,
        to: link.href,
      })),
      [
        {
          label: layoutLiterals.signOut,
          icon: "i-lucide-log-out",
          class: "font-semibold cursor-pointer",
          onClick: async () => {
            if (await signOut()) router.push(authRoutes.packages);
          },
        },
      ],
    ] satisfies DropdownMenuItem[][];
  }
  return [];
});

const navbarRef = useTemplateRef<InstanceType<typeof _Navbar>>("navbar");

const brand = computed(() => h(SiteBrand));
const brandAttrs = computed(() => ({ class: "w-auto! ml-0! [&_svg]:h-9! [&_svg]:w-auto!" }));

const navbarLinks = computed(() => listNavigationLinks(route.path));

watch(
  () => route.path,
  () => {
    navbarRef.value?.blur();
  },
);
</script>
