/** A busy gateway's answers, worth one more try. */
const BUSY = new Set([502, 503, 504]);

const methodOf = (input: RequestInfo | URL, init?: RequestInit) =>
  (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();

/**
 * A read that fails on the way (a dropped connection, a busy gateway) is tried once more after
 * a short pause, so one hiccup at a busy moment does not become an error page. Only GET and
 * HEAD are retried: a write is never sent twice.
 */
export function retryingFetch(base: typeof fetch = fetch, pauseMs = 150): typeof fetch {
  return async (input, init) => {
    const method = methodOf(input, init);
    if (method !== "GET" && method !== "HEAD") return base(input, init);
    try {
      const first = await base(input, init);
      if (!BUSY.has(first.status)) return first;
    } catch (e) {
      if (init?.signal?.aborted) throw e;
    }
    await new Promise((r) => setTimeout(r, pauseMs + Math.random() * pauseMs));
    return base(input, init);
  };
}
