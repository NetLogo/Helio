import { describe, expect, it } from "vitest";
import { h } from "vue";
import { mountSuspended } from "@nuxt/test-utils/runtime";
import LinkList from "~/components/shared/LinkList.vue";

interface Row {
  id: string;
}

function makeRows(count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({ id: `row-${index}` }));
}

const slots = {
  row: ({ item }: { item: Row }) => h("span", { "data-testid": "row" }, item.id),
  empty: () => h("span", { "data-testid": "empty" }),
};

describe("LinkList", () => {
  it("renders one row per item in order", async () => {
    const wrapper = await mountSuspended(LinkList<Row>, {
      props: { items: makeRows(3), itemKey: (row: Row) => row.id, total: 3, itemsPerPage: 3 },
      slots,
    });

    expect(wrapper.findAll('[data-testid="row"]').map((row) => row.text())).toEqual([
      "row-0",
      "row-1",
      "row-2",
    ]);
    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(false);
  });

  it("renders the empty slot when there are no items", async () => {
    const wrapper = await mountSuspended(LinkList<Row>, {
      props: { items: [], itemKey: (row: Row) => row.id, total: 0, itemsPerPage: 0 },
      slots,
    });

    expect(wrapper.find('[data-testid="empty"]').exists()).toBe(true);
    expect(wrapper.find("ul").exists()).toBe(false);
  });

  it("hides the pagination when everything fits on one page", async () => {
    const wrapper = await mountSuspended(LinkList<Row>, {
      props: { items: makeRows(3), itemKey: (row: Row) => row.id, total: 20, itemsPerPage: 20 },
      slots,
    });

    expect(wrapper.find("nav").exists()).toBe(false);
  });

  it("shows the pagination as soon as one item spills onto a second page", async () => {
    const wrapper = await mountSuspended(LinkList<Row>, {
      props: { items: makeRows(3), itemKey: (row: Row) => row.id, total: 21, itemsPerPage: 20 },
      slots,
    });

    expect(wrapper.find("nav").exists()).toBe(true);
  });

  it("emits the chosen page from the pagination", async () => {
    const wrapper = await mountSuspended(LinkList<Row>, {
      props: {
        items: makeRows(2),
        itemKey: (row: Row) => row.id,
        total: 45,
        itemsPerPage: 2,
        page: 1,
      },
      slots,
    });

    const pageTwo = wrapper.findAll("nav button").find((button) => button.text() === "2");
    await pageTwo!.trigger("click");

    expect(wrapper.emitted("update:page")).toEqual([[2]]);
  });
});
