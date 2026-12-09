type UpdatedUser = { id: string; banned?: unknown };

type BanHookDependencies = {
  transactionManager: Dependencies['transactionManager'];
  submissionRepository: Dependencies['submissionRepository'];
};

export async function cancelOpenSubmissionsOnBan(
  user: UpdatedUser,
  { transactionManager, submissionRepository }: BanHookDependencies,
): Promise<void> {
  if (user.banned !== true) return;
  await transactionManager.run(async (ctx) =>
    submissionRepository.cancelOpenByAuthor(ctx, user.id),
  );
}
