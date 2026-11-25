// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { proxyPayment } from "@/app/lib/paymentProxy";
import { TEST_CARDS } from "@/app/lib/paymentGateway";

const req = (cardNumber: string) =>
  new Request("http://site/api/payments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ amount: 320, currency: "USD", cardNumber }),
  });

describe("proxyPayment (/api/payments)", () => {
  it("runs the real gateway in-process when PAYMENT_UPSTREAM is unset", async () => {
    const fetchImpl = vi.fn();
    const res = await proxyPayment(req("4242424242424242"), { upstream: undefined, fetchImpl });
    expect(res.status).toBe(200);
    expect(res.headers.get("x-payment-upstream")).toBe("real");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("treats a blank PAYMENT_UPSTREAM as unset", async () => {
    const res = await proxyPayment(req(TEST_CARDS.declined), { upstream: "  " });
    expect(res.status).toBe(402);
    expect(res.headers.get("x-payment-upstream")).toBe("real");
  });

  it("forwards to the virtual service and passes status and body through", async () => {
    const fetchImpl = vi.fn(async () =>
      Response.json({ status: "declined", reason: "card_declined" }, { status: 402 }),
    );
    const res = await proxyPayment(req("4000000000000002"), {
      upstream: "https://sv.example/payments",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(res.status).toBe(402);
    expect(res.headers.get("x-payment-upstream")).toBe("virtual");
    expect(await res.json()).toEqual({ status: "declined", reason: "card_declined" });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://sv.example/payments");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toMatchObject({ cardNumber: "4000000000000002" });
  });

  it("returns 504 when the virtual service times out", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new DOMException("timed out", "TimeoutError");
    });
    const res = await proxyPayment(req("4111111111111111"), {
      upstream: "https://sv.example/payments",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(res.status).toBe(504);
    expect(await res.json()).toMatchObject({ status: "error", message: "Payment gateway timed out" });
  });

  it("returns 502 when the virtual service is unreachable", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    const res = await proxyPayment(req("4111111111111111"), {
      upstream: "https://sv.example/payments",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(res.status).toBe(502);
    expect(res.headers.get("x-payment-upstream")).toBe("virtual");
  });
});
