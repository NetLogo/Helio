import pagination from "~/data/pagination.json";

export function useQueryPage() {
  const route = useRoute();

  return computed({
    get: () => {
      const requested = Number(route.query.page);
      return Number.isInteger(requested) && requested >= pagination.firstPage
        ? requested
        : pagination.firstPage;
    },
    set: (next: number) =>
      navigateTo({
        query: { ...route.query, page: next > pagination.firstPage ? String(next) : undefined },
      }),
  });
}
