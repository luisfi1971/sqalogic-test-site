import { describe, it, expect, vi } from "vitest";
// @ts-expect-error — plain .mjs script, no type declarations
import { ensureActive } from "../../scripts/ensure-active.mjs";

type Call = { url: string; method: string };

/** Fake Management API: GET returns the next status in `statuses`; POST /restore returns `restoreStatus`. */
function fakeApi(statuses: string[], restoreStatus = 201) {
  const calls: Call[] = [];
  let i = 0;
  const fetchImpl = vi.fn(async (url: string, init: { method?: string } = {}) => {
    const method = init.method ?? "GET";
    calls.push({ url, method });
    if (method === "POST") return new Response("{}", { status: restoreStatus });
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
    fetchImpl,
    sleep: async (ms: number) => { clock += ms; },
    now: () => clock,
    pollMs: 10,
    maxWaitMs: 100,
    log: () => {},
    ...overrides,
  });
}

describe("ensureActive", () => {
  it("does nothing when the project is already healthy", async () => {
    const { fetchImpl, calls } = fakeApi(["ACTIVE_HEALTHY"]);
    await expect(run(fetchImpl)).resolves.toEqual({ status: "ACTIVE_HEALTHY", restored: false });
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(0);
  });

  it("restores a paused project exactly once and waits until healthy", async () => {
    const { fetchImpl, calls } = fakeApi(["INACTIVE", "INACTIVE", "RESTORING", "COMING_UP", "ACTIVE_HEALTHY"]);
    await expect(run(fetchImpl)).resolves.toEqual({ status: "ACTIVE_HEALTHY", restored: true });
    const posts = calls.filter((c) => c.method === "POST");
    expect(posts).toEqual([{ url: "https://api.test/v1/projects/ref/restore", method: "POST" }]);
  });

  it("restores when a pause finishes while we are waiting", async () => {
    const { fetchImpl, calls } = fakeApi(["PAUSING", "INACTIVE", "ACTIVE_HEALTHY"]);
    await expect(run(fetchImpl)).resolves.toMatchObject({ restored: true });
    expect(calls.filter((c) => c.method === "POST")).toHaveLength(1);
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
});
