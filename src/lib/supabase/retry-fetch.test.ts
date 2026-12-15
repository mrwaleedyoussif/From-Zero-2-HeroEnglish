import { describe, expect, it, vi } from "vitest";
import { retryingFetch } from "./retry-fetch";

const ok = () => new Response("ok", { status: 200 });

describe("retryingFetch", () => {
  it("tries a read once more after a dropped connection", async () => {
    const base = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValue(ok());
    const res = await retryingFetch(base, 1)("http://x/rest/v1/profiles");
    expect(res.status).toBe(200);
    expect(base).toHaveBeenCalledTimes(2);
  });

  it("tries a read once more when the gateway is busy", async () => {
    const base = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValue(ok());
    expect((await retryingFetch(base, 1)("http://x", { method: "GET" })).status).toBe(200);
    expect(base).toHaveBeenCalledTimes(2);
  });

  it("tries only once more, and passes other answers straight through", async () => {
    const down = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(retryingFetch(down, 1)("http://x")).rejects.toThrow("fetch failed");
    expect(down).toHaveBeenCalledTimes(2);
    const missing = vi.fn().mockResolvedValue(new Response("", { status: 404 }));
    expect((await retryingFetch(missing, 1)("http://x")).status).toBe(404);
    expect(missing).toHaveBeenCalledTimes(1);
  });

  it("never sends a write twice", async () => {
    const base = vi.fn().mockRejectedValue(new TypeError("fetch failed"));
    await expect(retryingFetch(base, 1)("http://x", { method: "POST" })).rejects.toThrow();
    const busy = vi.fn().mockResolvedValue(new Response("", { status: 503 }));
    expect((await retryingFetch(busy, 1)("http://x", { method: "PATCH" })).status).toBe(503);
    expect(base).toHaveBeenCalledTimes(1);
    expect(busy).toHaveBeenCalledTimes(1);
  });
});
