import type { TransactionContext, TransactionManager } from '#src/shared/db/transaction.port.ts';
import { mockTransactionManager } from '#src/shared/test/mock-transaction-manager.ts';

export function captureTransactionManager(): {
  transactionManager: TransactionManager;
  contexts: Array<TransactionContext>;
} {
  const inner = mockTransactionManager();
  const contexts: Array<TransactionContext> = [];
  return {
    contexts,
    transactionManager: {
      async run<T>(fn: (ctx: TransactionContext) => Promise<T>): Promise<T> {
        return inner.run(async (ctx) => {
          contexts.push(ctx);
          return fn(ctx);
        });
      },
    },
  };
}
