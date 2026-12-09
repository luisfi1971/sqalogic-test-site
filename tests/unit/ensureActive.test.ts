import { describe, it, expect, vi } from "vitest";
import { ensureActive } from "../../scripts/ensure-active.mjs";

type Call = { url: string; method: string };

/**
 * Fake Management API.
 * - GET /v1/projects/ref        -> next status in `statuses`
 * - GET /v1/projects/ref/health -> next entry in `health` (true = every service healthy)
 * - POST /restore               -> `restoreStatus`
 */
function fakeApi(statuses: string[], restoreStatus = 201, health: boolean[] = [true]) {
  const calls: Call[] = [];
  let i = 0;
  let h = 0;
  const fetchImpl = vi.fn(async (url: string, init: { method?: string } = {}) => {
    const method = init.method ?? "GET";
    calls.push({ url, method });
    if (method === "POST") return new Response("{}", { status: restoreStatus });
    if (url.includes("/health")) {
      const ok = health[Math.min(h++, health.length - 1)];
      const status = ok ? "ACTIVE_HEALTHY" : "UNHEALTHY";
      const body = ["db", "rest", "auth"].map((name) => ({ name, healthy: ok, status }));
      return new Response(JSON.stringify(body), { status: 200 });
    }
    const status = statuses[Math.min(i++, statuses.length - 1)];
    return new Response(JSON.stringify({ status }), { status: 200 });
  });
  return { fetchImpl, calls };
}

function run(fetchImpl: unknown, overrides: Record<string, unknown> = {}) {
  let clock = 0;
  return ensureActive({
    token: "t",
    ref: "ref",
    api: "https://api.test",
    fetchImpl: fetchImpl as typeof fetch,
    sleep: async (ms: number) => { clock += ms; },
    now: () => clock,
    pollMs: 10,
    maxWaitMs: 100,
    log: () => {},
    ...overrides,
  });
}

const posts = (calls: Call[]) => calls.filter((c) => c.method === "POST");

describe("ensureActive", () => {
  it("does nothing when the project is already healthy", async () => {
    const { fetchImpl, calls } = fakeApi(["ACTIVE_HEALTHY"]);
    await expect(run(fetchImpl)).resolves.toEqual({ status: "ACTIVE_HEALTHY", restored: false });
    expect(posts(calls)).toHaveLength(0);
  });

  it("restores a paused project exactly once and waits until healthy", async () => {
    const { fetchImpl, calls } = fakeApi(["INACTIVE", "INACTIVE", "RESTORING", "COMING_UP", "ACTIVE_HEALTHY"]);
    await expect(run(fetchImpl)).resolves.toEqual({ status: "ACTIVE_HEALTHY", restored: true });
    expect(posts(calls)).toEqual([{ url: "https://api.test/v1/projects/ref/restore", method: "POST" }]);
  });

  it("restores when a pause finishes while we are waiting", async () => {
    const { fetchImpl, calls } = fakeApi(["PAUSING", "INACTIVE", "ACTIVE_HEALTHY"]);
    await expect(run(fetchImpl)).resolves.toMatchObject({ restored: true });
    expect(posts(calls)).toHaveLength(1);
  });

  it("fails when the restore request is rejected", async () => {
    const { fetchImpl } = fakeApi(["INACTIVE"], 400);
    await expect(run(fetchImpl)).rejects.toThrow(/restore failed: 400/);
  });

  it("fails on a terminal state", async () => {
    const { fetchImpl } = fakeApi(["RESTORE_FAILED"]);
    await expect(run(fetchImpl)).rejects.toThrow(/terminal state RESTORE_FAILED/);
  });

  it("times out if the project never becomes healthy", async () => {
    const { fetchImpl } = fakeApi(["INACTIVE", "RESTORING"]);
    await expect(run(fetchImpl)).rejects.toThrow(/not ACTIVE_HEALTHY after/);
  });

  // 2026-12-09: the status said ACTIVE_HEALTHY while /health reported db, rest
  // and auth UNHEALTHY and the Data API answered 526 from a "hibernation pool".
  describe("hibernated project (status ACTIVE_HEALTHY, services unhealthy)", () => {
    it("asks for a restore once and waits until the services are healthy", async () => {
      const { fetchImpl, calls } = fakeApi(["ACTIVE_HEALTHY"], 201, [false, false, true]);
      await expect(run(fetchImpl)).resolves.toEqual({ status: "ACTIVE_HEALTHY", restored: true });
      expect(posts(calls)).toHaveLength(1);
    });

    it("keeps waiting when the restore is refused with 400 (project 'not paused')", async () => {
      const { fetchImpl, calls } = fakeApi(["ACTIVE_HEALTHY"], 400, [false, true]);
      await expect(run(fetchImpl)).resolves.toMatchObject({ status: "ACTIVE_HEALTHY" });
      expect(posts(calls)).toHaveLength(1);
    });

    it("times out if the services never come back", async () => {
      const { fetchImpl } = fakeApi(["ACTIVE_HEALTHY"], 400, [false]);
      await expect(run(fetchImpl)).rejects.toThrow(/services still unhealthy after/);
    });
  });
});
