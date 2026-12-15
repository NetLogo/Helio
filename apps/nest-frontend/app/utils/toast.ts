export function showActionFailedToast(action: string, sayMore?: string) {
  const toast = useToast();

  toast.add({
    title: sharedLiterals.toast.actionFailed(action),
    description: sayMore,
    color: "error",
    icon: "i-lucide-x-circle",
  });
}
