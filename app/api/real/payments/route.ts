import { handlePayment } from "../../../lib/paymentGateway";

/** The "real" payment gateway that BlazeMeter SV virtualizes. See app/lib/paymentGateway.ts. */
export async function POST(request: Request) {
  return handlePayment(request);
}
