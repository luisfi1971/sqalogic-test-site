// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { chargeCard, MESSAGES } from "@/app/lib/chargeCard";

const input = { amount: 320, currency: "USD", cardNumber: "4111111111111111", cardholder: "Ana" };

const answer = (status: number, body: unknown) =>
  vi.fn(async () => Response.json(body, { status })) as unknown as typeof fetch;

const throwing = (err: unknown) =>
  vi.fn(async () => {
    throw err;
  }) as unknown as typeof fetch;

describe("chargeCard (payment page → /api/payments)", () => {
  it("returns the transaction id when approved", async () => {
    const res = await chargeCard(input, { fetchImpl: answer(200, { status: "approved", transactionId: "TX-1" }) });
    expect(res).toEqual({ ok: true, transactionId: "TX-1" });
  });

  it.each([
    [402, { status: "declined" }, "declined", MESSAGES.declined],
    [500, { status: "error" }, "unavailable", MESSAGES.unavailable],
    [502, { status: "error" }, "unavailable", MESSAGES.unavailable],
    [504, { status: "error" }, "timeout", MESSAGES.timeout],
    [400, { status: "invalid", message: "amount must be a positive number" }, "invalid", "amount must be a positive number"],
    [200, { status: "approved" }, "unavailable", MESSAGES.unavailable],
  ])("maps HTTP %i to %s", async (status, body, kind, message) => {
    const res = await chargeCard(input, { fetchImpl: answer(status, body) });
    expect(res).toEqual({ ok: false, kind, message });
  });

  it("reports a timeout when the browser gives up", async () => {
    const res = await chargeCard(input, { fetchImpl: throwing(new DOMException("t", "TimeoutError")) });
    expect(res).toEqual({ ok: false, kind: "timeout", message: MESSAGES.timeout });
  });

  it("reports unavailable on a network error", async () => {
    const res = await chargeCard(input, { fetchImpl: throwing(new TypeError("Failed to fetch")) });
    expect(res).toEqual({ ok: false, kind: "unavailable", message: MESSAGES.unavailable });
  });

  it("posts the charge as JSON to /api/payments", async () => {
    const fetchImpl = answer(200, { transactionId: "TX-1" });
    await chargeCard(input, { fetchImpl });
    const [url, init] = (fetchImpl as unknown as ReturnType<typeof vi.fn>).mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/payments");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual(input);
  });
});
