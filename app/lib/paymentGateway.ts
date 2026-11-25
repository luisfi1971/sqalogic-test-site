/**
 * "Real" payment gateway used by the BlazeMeter Service Virtualization demo.
 *
 * The outcome is chosen by the card number, the same way real gateways'
 * sandboxes work, so every scenario can be triggered on demand:
 *
 *   4000 0000 0000 0002 → 402 declined
 *   4000 0000 0000 0119 → approved, but only after SLOW_MS (timeout scenario)
 *   4000 0000 0000 0000 → 500 gateway error
 *   anything else       → 200 approved
 *
 * Contract: docs/sv/payment-gateway.openapi.yaml
 */

export const SLOW_MS = 10_000;

export const TEST_CARDS = {
  declined: "4000000000000002",
  slow: "4000000000000119",
  error: "4000000000000000",
} as const;

export type PaymentRequest = {
  amount: number;
  currency: string;
  cardNumber: string;
  cardholder?: string;
};

type Deps = {
  sleep?: (ms: number) => Promise<void>;
  newId?: () => string;
};

const json = (status: number, body: unknown) => Response.json(body, { status });

function validate(body: unknown): PaymentRequest | string {
  if (typeof body !== "object" || body === null) return "Body must be a JSON object";
  const b = body as Record<string, unknown>;
  if (typeof b.amount !== "number" || !Number.isFinite(b.amount) || b.amount <= 0) {
    return "amount must be a positive number";
  }
  if (typeof b.currency !== "string" || !/^[A-Z]{3}$/.test(b.currency)) {
    return "currency must be a 3-letter ISO code (e.g. USD)";
  }
  if (typeof b.cardNumber !== "string" || !/^\d{13,19}$/.test(b.cardNumber.replace(/\s/g, ""))) {
    return "cardNumber must have 13 to 19 digits";
  }
  if (b.cardholder !== undefined && typeof b.cardholder !== "string") {
    return "cardholder must be a string";
  }
  return {
    amount: b.amount,
    currency: b.currency,
    cardNumber: b.cardNumber.replace(/\s/g, ""),
    cardholder: b.cardholder as string | undefined,
  };
}

export async function handlePayment(request: Request, deps: Deps = {}): Promise<Response> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const newId = deps.newId ?? (() => `TX-${crypto.randomUUID().slice(0, 8).toUpperCase()}`);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { status: "invalid", message: "Body must be valid JSON" });
  }

  const parsed = validate(body);
  if (typeof parsed === "string") return json(400, { status: "invalid", message: parsed });

  const last4 = parsed.cardNumber.slice(-4);

  switch (parsed.cardNumber) {
    case TEST_CARDS.declined:
      return json(402, { status: "declined", reason: "card_declined", message: "Card declined", last4 });
    case TEST_CARDS.error:
      return json(500, { status: "error", message: "Payment gateway internal error" });
    case TEST_CARDS.slow:
      await sleep(SLOW_MS);
      break;
  }

  return json(200, {
    status: "approved",
    transactionId: newId(),
    amount: parsed.amount,
    currency: parsed.currency,
    last4,
  });
}
