const SAFE_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];
const PROTOCOL_RELATIVE = /^[\\/]{2}/;
const URL_IGNORED_WHITESPACE = /[\t\n\r]/g;
// eslint-disable-next-line no-control-regex -- the URL parser strips these from both ends, so a scheme can hide behind one
const URL_STRIPPED_EDGES = /^[\u0000-\u0020]+|[\u0000-\u0020]+$/g;

export function sanitizeUrl(input: unknown): string {
  if (typeof input !== "string") return "";
  const trimmed = input
    .trim()
    .replace(URL_IGNORED_WHITESPACE, "")
    .replace(URL_STRIPPED_EDGES, "");
  if (!trimmed) return "";

  if (PROTOCOL_RELATIVE.test(trimmed)) return "";

  if (!/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed, "https://_local_/");
    return SAFE_PROTOCOLS.includes(url.protocol) ? url.toString() : "";
  } catch {
    return "";
  }
}
