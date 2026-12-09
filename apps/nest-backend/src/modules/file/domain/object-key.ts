// The same key in the private and the public bucket, so a public object can always be re-copied from the private one
// and two writers can never target one key with different bytes.
export const OBJECT_KEY_PREFIX = 'objects/sha256/';
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/;

export function generateObjectKey(sha256Hex: string): string {
  return `${OBJECT_KEY_PREFIX}${sha256Hex}`;
}

export function parseObjectKey(key: string): string | null {
  if (!key.startsWith(OBJECT_KEY_PREFIX)) return null;
  const sha256Hex = key.slice(OBJECT_KEY_PREFIX.length);
  return SHA256_HEX_PATTERN.test(sha256Hex) ? sha256Hex : null;
}
