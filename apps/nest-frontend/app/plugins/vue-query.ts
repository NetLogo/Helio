import { dehydrate, hydrate, QueryClient, VueQueryPlugin, type DehydratedState } from "@tanstack/vue-query";

export default defineNuxtPlugin((nuxtApp) => {
  const queryClient = new QueryClient();
  const state = useState<DehydratedState>("vue-query");
  nuxtApp.vueApp.use(VueQueryPlugin, { queryClient });

  if (import.meta.server) {
    nuxtApp.hook("app:rendered", () => {
      state.value = dehydrate(queryClient);
    });
  } else if (state.value) {
    hydrate(queryClient, state.value);
  }
});
