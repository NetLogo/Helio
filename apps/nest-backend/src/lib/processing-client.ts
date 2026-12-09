import { Type, type Static } from 'typebox';
import { Value } from 'typebox/value';

// Placeholder until Issac's contract: 2xx is a verdict with a lockfile, this status is a rejected bundle, anything else
// throws so pg-boss retries instead of failing a real submission on a 401, 404 or 429.
const VERDICT_STATUS = 422;

const jsonValue = Type.Cyclic(
  {
    Json: Type.Union([
      Type.Null(),
      Type.Boolean(),
      Type.Number(),
      Type.String(),
      Type.Array(Type.Ref('Json')),
      Type.Record(Type.String(), Type.Ref('Json')),
    ]),
  },
  'Json',
);

const resultSchema = Type.Record(Type.String(), jsonValue);

// The lockfile comes back as its text, never as a hash or key: Nest hashes and stores it, so a response cannot point
// approve at another submitter's object. A hash field in the body is dropped by the parse.
const acceptedSchema = Type.Object({ lockfile: Type.String({ minLength: 1 }), result: resultSchema });
const rejectedSchema = Type.Object({ result: resultSchema });

type ProcessingOutcome =
  | { ok: true; lockfile: string; result: Static<typeof resultSchema> }
  | { ok: false; result: Static<typeof resultSchema> };

export function makeProcessingClient({ serviceUrl }: { serviceUrl: string }) {
  return {
    // submissionId doubles as the idempotency key so a retry gets the earlier result.
    async process(
      input: { submissionId: string; bundleKey: string },
      signal: AbortSignal,
    ): Promise<ProcessingOutcome> {
      const response = await fetch(`${serviceUrl}/process`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'idempotency-key': input.submissionId },
        body: JSON.stringify(input),
        signal,
      });
      if (response.ok) {
        const { lockfile, result } = Value.Parse(acceptedSchema, await response.json());
        return { ok: true, lockfile, result };
      }
      if (response.status === VERDICT_STATUS) {
        const { result } = Value.Parse(rejectedSchema, await response.json());
        return { ok: false, result };
      }
      throw new Error(`processing service ${response.status}`);
    },
  };
}
