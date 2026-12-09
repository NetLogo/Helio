import { Type } from 'typebox';
import { Value } from 'typebox/value';

const siteverifySchema = Type.Object({ success: Type.Boolean() });

// The frontend renders the widget in managed mode and sends the token in the cf-turnstile-response header.
export function makeTurnstile({ secretKey, verifyUrl }: { secretKey: string; verifyUrl: string }) {
  return {
    // A network error throws so the route answers 503 instead of blaming the user with a 403.
    async verify(token: string, remoteIp: string | undefined): Promise<boolean> {
      const body = new URLSearchParams({ secret: secretKey, response: token });
      if (remoteIp) body.set('remoteip', remoteIp);
      const response = await fetch(verifyUrl, { method: 'POST', body });
      if (!response.ok) throw new Error(`turnstile siteverify ${response.status}`);
      return Value.Parse(siteverifySchema, await response.json()).success;
    },
  };
}
