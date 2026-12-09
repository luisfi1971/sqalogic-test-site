// Auto-restore for the free-tier inactivity pause.
// Supabase's sweep ignores every keep-alive channel we tried (PostgREST reads,
// PostgREST writes, Management API SQL — see supabase-keepalive.yml), so instead
// of trying to prevent the pause we heal it: check the project and, if it was
// paused, restore it and wait until it is up again.
//
// Two shapes of "paused" seen so far:
//   - status INACTIVE (classic pause)                      -> POST /restore
//   - status ACTIVE_HEALTHY but /health reports services
//     unhealthy and the Data API answers 526 from a
//     "hibernation pool" (2026-12-09)                      -> POST /restore too;
//     it may answer 400 "no longer in a paused state", so that is not fatal.
//
// Env vars required:
//   SUPABASE_ACCESS_TOKEN  — Personal Access Token (sbp_...)
//   SUPABASE_PROJECT_REF   — project ref (otsnvbswdezscwhbodsv)
// Optional:
//   ENSURE_ACTIVE_MAX_WAIT_SECONDS (default 900), ENSURE_ACTIVE_POLL_SECONDS (default 20)
//
// Usage: node scripts/ensure-active.mjs
// (no shebang on purpose: with CRLF checkouts it breaks the vitest import)

import { pathToFileURL } from "node:url";

const FAILED = new Set(["RESTORE_FAILED", "INIT_FAILED", "PAUSE_FAILED", "REMOVED"]);
const SERVICES = ["db", "rest", "auth"];

export async function ensureActive({
  token,
  ref,
  api = "https://api.supabase.com",
  fetchImpl = fetch,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  now = () => Date.now(),
  pollMs = 20_000,
  maxWaitMs = 900_000,
  log = console.log,
}) {
  const headers = { Authorization: `Bearer ${token}` };
  const projectUrl = `${api}/v1/projects/${ref}`;

  async function getStatus() {
    const res = await fetchImpl(projectUrl, { headers });
    const text = await res.text();
    if (!res.ok) throw new Error(`GET project failed: ${res.status} ${text}`);
    return JSON.parse(text).status;
  }

  /** Names of unhealthy services; a failed health call counts as all unhealthy. */
  async function getUnhealthy() {
    const query = SERVICES.map((s) => `services=${s}`).join("&");
    const res = await fetchImpl(`${projectUrl}/health?${query}`, { headers });
    const text = await res.text();
    if (!res.ok) {
      log(`health check failed: ${res.status} ${text}`);
      return [...SERVICES];
    }
    return JSON.parse(text)
      .filter((s) => !s.healthy)
      .map((s) => s.name);
  }

  /** Ask for a restore once. `strict` = a refusal is fatal (classic pause). */
  async function requestRestore(strict) {
    const res = await fetchImpl(`${projectUrl}/restore`, { method: "POST", headers });
    const text = await res.text();
    if (res.ok) {
      log("restore requested");
      return;
    }
    if (strict) throw new Error(`restore failed: ${res.status} ${text}`);
    log(`restore refused (${res.status}) — waiting for the services anyway: ${text}`);
  }

  const deadline = now() + maxWaitMs;
  let restored = false;

  for (;;) {
    const status = await getStatus();
    log(`project status: ${status}`);
    let reason = `last status: ${status}`;

    if (FAILED.has(status)) throw new Error(`project is in terminal state ${status}`);

    if (status === "ACTIVE_HEALTHY") {
      const unhealthy = await getUnhealthy();
      if (unhealthy.length === 0) return { status, restored };
      log(`services unhealthy: ${unhealthy.join(", ")} — project looks hibernated`);
      reason = `services still unhealthy after ${maxWaitMs / 1000}s (${unhealthy.join(", ")})`;
      if (!restored) {
        await requestRestore(false);
        restored = true;
      }
    } else if (status === "INACTIVE" && !restored) {
      log("project was paused");
      await requestRestore(true);
      restored = true;
    }

    if (now() >= deadline) {
      throw new Error(
        reason.startsWith("services")
          ? reason
          : `project not ACTIVE_HEALTHY after ${maxWaitMs / 1000}s (${reason})`,
      );
    }
    await sleep(pollMs);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const ref = process.env.SUPABASE_PROJECT_REF;
  if (!token || !ref) {
    console.error("Missing SUPABASE_ACCESS_TOKEN or SUPABASE_PROJECT_REF");
    process.exit(1);
  }
  const seconds = (name, fallback) => Number(process.env[name] ?? fallback) * 1000;
  try {
    const { restored } = await ensureActive({
      token,
      ref,
      pollMs: seconds("ENSURE_ACTIVE_POLL_SECONDS", 20),
      maxWaitMs: seconds("ENSURE_ACTIVE_MAX_WAIT_SECONDS", 900),
    });
    console.log(restored ? "RESTORED — project is back up" : "OK — project was already up");
  } catch (err) {
    console.error(`ensure-active: ${err.message}`);
    process.exit(1);
  }
}
