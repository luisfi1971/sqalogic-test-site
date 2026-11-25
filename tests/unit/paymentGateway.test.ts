// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { handlePayment, SLOW_MS, TEST_CARDS } from "@/app/lib/paymentGateway";

const pay = (body: unknown, deps = {}) =>
  handlePayment(
    new Request("http://test/api/real/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    { newId: () => "TX-TEST", sleep: async () => {}, ...deps },
  );

const valid = { amount: 320, currency: "USD", cardNumber: "4111 1111 1111 1111", cardholder: "Ana" };

describe("payment gateway (real service for the SV demo)", () => {
  it("approves a regular card", async () => {
    const res = await pay(valid);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "approved",
      transactionId: "TX-TEST",
      amount: 320,
      currency: "USD",
      last4: "1111",
    });
  });

  it("declines the decline test card with 402", async () => {
    const res = await pay({ ...valid, cardNumber: TEST_CARDS.declined });
    expect(res.status).toBe(402);
    expect(await res.json()).toMatchObject({ status: "declined", reason: "card_declined", last4: "0002" });
  });

  it("returns 500 for the error test card", async () => {
    const res = await pay({ ...valid, cardNumber: TEST_CARDS.error });
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ status: "error" });
  });

  it("waits SLOW_MS before approving the slow test card", async () => {
    const sleep = vi.fn(async () => {});
    const res = await pay({ ...valid, cardNumber: TEST_CARDS.slow }, { sleep });
    expect(sleep).toHaveBeenCalledWith(SLOW_MS);
    expect(res.status).toBe(200);
  });

  it("does not wait for regular cards", async () => {
    const sleep = vi.fn(async () => {});
    await pay(valid, { sleep });
    expect(sleep).not.toHaveBeenCalled();
  });

  it.each([
    ["not JSON", "{oops", /valid JSON/],
    ["negative amount", { ...valid, amount: -1 }, /amount/],
    ["bad currency", { ...valid, currency: "dollars" }, /currency/],
    ["short card", { ...valid, cardNumber: "4111" }, /cardNumber/],
    ["non-string cardholder", { ...valid, cardholder: 7 }, /cardholder/],
  ])("rejects %s with 400", async (_label, body, message) => {
    const res = await pay(body);
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.status).toBe("invalid");
    expect(data.message).toMatch(message);
  });
});
