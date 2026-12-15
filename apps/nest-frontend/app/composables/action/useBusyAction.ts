interface BusyActionMessages {
  done: string;
  failed: string;
  onDone?: () => unknown;
  onFailed?: (error: unknown) => void;
}

export function useBusyAction() {
  const toast = useToast();
  const busy = ref(false);

  async function run(send: () => Promise<unknown>, messages: BusyActionMessages) {
    if (busy.value) return;
    busy.value = true;
    try {
      try {
        await send();
      } catch (error) {
        showActionFailedToast(messages.failed, error instanceof Error ? error.message : undefined);
        messages.onFailed?.(error);
        return;
      }
      toast.add({ title: messages.done, color: "success", icon: "i-lucide-check" });
      await messages.onDone?.();
    } finally {
      busy.value = false;
    }
  }

  return { busy: readonly(busy), run };
}
