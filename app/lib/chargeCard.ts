/**
 * Browser side of the payment call: POST /api/payments and turn the answer
 * into something the payment page can show.
 *
 * The page gives up after CLIENT_TIMEOUT_MS, so the gateway's 10 s "slow"
 * test card surfaces as a real timeout in the UI.
 */

export const CLIENT_TIMEOUT_MS = 8_000;

export type ChargeInput = {
  amount: number;
  currency: string;
  cardNumber: string;
  cardholder?: string;
};

export type ChargeResult =
  | { ok: true; transactionId: string }
  | { ok: false; kind: "declined" | "timeout" | "unavailable" | "invalid"; message: string };

export const MESSAGES = {
  declined: "Card declined. Please use a different card.",
  timeout: "Payment timed out. Please try again.",
  unavailable: "Payment service unavailable. Please try again later.",
} as const;

export async function chargeCard(
  input: ChargeInput,
  { fetchImpl = fetch, timeoutMs = CLIENT_TIMEOUT_MS }: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<ChargeResult> {
  let res: Response;
  try {
    res = await fetchImpl("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    return timedOut
      ? { ok: false, kind: "timeout", message: MESSAGES.timeout }
      : { ok: false, kind: "unavailable", message: MESSAGES.unavailable };
  }

  const data = (await res.json().catch(() => ({}))) as { transactionId?: string; message?: string };

  if (res.status === 200 && data.transactionId) return { ok: true, transactionId: data.transactionId };
  if (res.status === 402) return { ok: false, kind: "declined", message: MESSAGES.declined };
  if (res.status === 400) return { ok: false, kind: "invalid", message: data.message ?? "Invalid payment details" };
  if (res.status === 504) return { ok: false, kind: "timeout", message: MESSAGES.timeout };
  return { ok: false, kind: "unavailable", message: MESSAGES.unavailable };
}
