import { proxyPayment } from "../../lib/paymentProxy";

/** Payment endpoint the site calls. Real gateway by default; BlazeMeter SV when PAYMENT_UPSTREAM is set. */
export async function POST(request: Request) {
  return proxyPayment(request, { upstream: process.env.PAYMENT_UPSTREAM });
}
