import { handlePayment } from "./paymentGateway";

/**
 * Server side of `/api/payments`: the seam the BlazeMeter SV demo swaps.
 *
 * - `PAYMENT_UPSTREAM` unset → the real gateway runs in-process (no HTTP hop,
 *   so a protected Vercel preview never has to call itself).
 * - `PAYMENT_UPSTREAM` set   → the request is forwarded there (the virtual
 *   service) and its status/body are passed through unchanged.
 *
 * The `x-payment-upstream` response header says which one answered.
 */

export const UPSTREAM_TIMEOUT_MS = 15_000;

type Deps = {
  upstream?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

function withSource(res: Response, source: "real" | "virtual"): Response {
  const headers = new Headers(res.headers);
  headers.set("x-payment-upstream", source);
  return new Response(res.body, { status: res.status, headers });
}

export async function proxyPayment(request: Request, deps: Deps = {}): Promise<Response> {
  const upstream = deps.upstream?.trim();
  if (!upstream) return withSource(await handlePayment(request), "real");

  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? UPSTREAM_TIMEOUT_MS;

  try {
    const res = await fetchImpl(upstream, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = await res.text();
    return withSource(
      new Response(body, {
        status: res.status,
        headers: { "Content-Type": res.headers.get("Content-Type") ?? "application/json" },
      }),
      "virtual",
    );
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    return withSource(
      Response.json(
        {
          status: "error",
          message: timedOut ? "Payment gateway timed out" : "Payment gateway unreachable",
        },
        { status: timedOut ? 504 : 502 },
      ),
      "virtual",
    );
  }
}
