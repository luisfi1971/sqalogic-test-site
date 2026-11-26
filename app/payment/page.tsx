import { cookies } from "next/headers";
import PaymentClient from "./PaymentClient";
import { VARIANT_COOKIE, parseVariant } from "../lib/testControls";

/**
 * Server Component — per-request variant resolution, same contract as /search.
 * A request with no ?variant= (and no opt-in cookie) renders exactly what this
 * page always has.
 */
export default async function PaymentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const cookieStore = await cookies();
  const variant = parseVariant(sp.variant ?? cookieStore.get(VARIANT_COOKIE)?.value);

  return (
    <div data-variant={variant}>
      <PaymentClient
        variant={variant}
        gatewayMode={process.env.PAYMENT_UPSTREAM?.trim() ? "virtual" : "real"}
      />
    </div>
  );
}
