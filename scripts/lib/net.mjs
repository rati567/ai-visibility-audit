// Network helpers for the Oncited audit skill — bounded fetches only.
// Every request has a timeout and a byte cap so one slow or huge site can
// never hang the audit or blow up memory. Zero dependencies (Node 18+ fetch).

export const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 15_000;

/**
 * GET a URL. Never throws: network failures come back as `{ ok:false, error }`.
 * @param {string} url
 * @param {{ ua?: string, accept?: string, timeoutMs?: number, maxBytes?: number }} [opts]
 */
export async function get(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? TIMEOUT_MS);
  const started = Date.now();
  try {
    const res = await fetch(url, {
      redirect: "follow",
      signal: ctrl.signal,
      headers: {
        "user-agent": opts.ua || BROWSER_UA,
        accept: opts.accept || "text/html,application/xhtml+xml,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
      },
    });
    const body = await readCapped(res, opts.maxBytes ?? MAX_BYTES);
    return {
      ok: true,
      status: res.status,
      url: res.url,
      headers: res.headers,
      contentType: (res.headers.get("content-type") || "").toLowerCase(),
      body,
      ms: Date.now() - started,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      url,
      headers: new Headers(),
      contentType: "",
      body: "",
      ms: Date.now() - started,
      error: err?.name === "AbortError" ? "timeout" : String(err?.cause?.code || err?.message || err),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function readCapped(res, maxBytes) {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      chunks.push(value.subarray(0, value.byteLength - (total - maxBytes)));
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(Buffer.concat(chunks));
}

/** True when a body looks like a bot-challenge / interstitial, not the page. */
export function looksLikeChallenge(res) {
  if (res.headers.get("cf-mitigated") === "challenge") return true;
  const head = res.body.slice(0, 20_000).toLowerCase();
  return [
    "just a moment...",
    "cf-chl-",
    "challenge-platform",
    "attention required! | cloudflare",
    "verify you are human",
    "are you a robot",
    "captcha-delivery.com",
    "px-captcha",
    "_incapsula_resource",
    "access denied</title>",
  ].some((needle) => head.includes(needle));
}
