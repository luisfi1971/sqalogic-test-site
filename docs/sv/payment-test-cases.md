# Payment Gateway — Service Virtualization test cases

Test cases for the payment flow when the payment gateway is replaced by the
BlazeMeter virtual service **SQALogic Payment Gateway**.

| Item | Value |
| --- | --- |
| Site under test, virtual gateway (demo preview) | `https://sqalogic-test-site-pu7t89o7v-luisfi1971s-projects.vercel.app` (badge "Gateway: virtual (BlazeMeter SV)") |
| Site under test, real gateway (demo preview) | `https://sqalogic-test-site-gjfq2g4mt-luisfi1971s-projects.vercel.app` (badge "Gateway: real"; same code, no `PAYMENT_UPSTREAM`) |
| Site endpoint | `POST /api/payments` |
| Virtual service endpoint | `https://vs375362svc449154.mock.blazemeter.com/api/real/payments` |
| Contract | [`payment-gateway.openapi.yaml`](payment-gateway.openapi.yaml) |

## Common preconditions

1. The virtual service **SQALogic Payment Gateway** is **Running** in BlazeMeter.
2. The site is deployed with `PAYMENT_UPSTREAM` set to the virtual service endpoint.
3. The tester is logged in (or registered) and has reached `/payment` with a
   pending booking: **Search → Select → passport + seat → Continue to payment**.
4. Unless stated otherwise: expiry `12/28`, CVV `123`, any name on card.

## Test cards (virtual service transactions)

| Card number | Transaction | Response | Priority |
| --- | --- | --- | --- |
| `4000 0000 0000 0002` | 7776757 | 402 declined | 1 |
| `4000 0000 0000 0000` | 7776758 | 500 gateway error | 2 |
| `4000 0000 0000 0119` | 7776760 | 200 after 10 s (think time) | 3 |
| any other valid number | 7776755 | 200 approved | 20 |

---

## UI test cases

| ID | Title | Preconditions | Steps | Expected result |
| --- | --- | --- | --- | --- |
| SV-PAY-01 | Approved payment creates the booking | Common | 1. Enter card `4111 1111 1111 1111`. 2. Click **Pay now**. 3. Click **Pay $…** in the confirm modal. 4. Open **My Trips**. | The confirmation page opens with a booking reference `BK-…`. The booking is listed in **My Trips**. |
| SV-PAY-02 | Declined card shows an error and creates no booking | Common | 1. Enter card `4000 0000 0000 0002`. 2. Click **Pay now**. 3. Confirm in the modal. 4. Open **My Trips** in a new tab. | The message **"Card declined. Please use a different card."** appears under the form. The page stays on `/payment` and the **Pay now** button is enabled again. No new booking appears in **My Trips**. |
| SV-PAY-03 | Gateway error shows "service unavailable" | Common | 1. Enter card `4000 0000 0000 0000`. 2. Click **Pay now**. 3. Confirm in the modal. | The message **"Payment service unavailable. Please try again later."** appears. The page stays on `/payment` and no booking is created. |
| SV-PAY-04 | Slow gateway ends in a timeout | Common | 1. Enter card `4000 0000 0000 0119`. 2. Click **Pay now**. 3. Confirm in the modal. 4. Watch the button and time the wait. | The button reads **Processing…** and is disabled. After about **8 seconds** the message **"Payment timed out. Please try again."** appears. The page stays on `/payment` and no booking is created. |
| SV-PAY-05 | Retry with a valid card after a failure | SV-PAY-02 just executed (decline message on screen) | 1. Replace the card with `4111 1111 1111 1111`. 2. Click **Pay now**. 3. Confirm in the modal. | The decline message disappears. The confirmation page opens with a `BK-…` reference. Only **one** booking is created for this flight. |
| SV-PAY-06 | Invalid card number never reaches the gateway | Common. Note the **Hits** count of the virtual service in BlazeMeter. | 1. Enter card `1234`. 2. Click **Pay now**. 3. Refresh the virtual service list in BlazeMeter. | The message **"Invalid card number"** appears and the confirm modal does not open. The **Hits** count does **not** change. |
| SV-PAY-07 | Virtual service stopped | Common. Stop the virtual service in BlazeMeter (status **Stopped**). | 1. Enter card `4111 1111 1111 1111`. 2. Click **Pay now**. 3. Confirm in the modal. 4. Start the virtual service again. | The message **"Payment service unavailable. Please try again later."** appears and no booking is created. After the service is running again, SV-PAY-01 passes. *Not executed yet: what a stopped BlazeMeter endpoint returns is unconfirmed; any answer other than 200 / 400 / 402 / 504 maps to this message.* |
| SV-PAY-08 | Cancel in the confirm modal does not charge | Common. Note the **Hits** count. | 1. Enter card `4111 1111 1111 1111`. 2. Click **Pay now**. 3. Click **Cancel** in the modal. | The modal closes and the page stays on `/payment`. The **Hits** count does **not** change. |

## API test cases

Run against the site (`$SITE`) or straight against the virtual service
(`$SV`). Body template:

```json
{ "amount": 320, "currency": "USD", "cardNumber": "<card>", "cardholder": "Ana" }
```

| ID | Title | Request | Expected result |
| --- | --- | --- | --- |
| SV-API-01 | Approved | `POST $SITE/api/payments` with card `4111111111111111` | `200`. Body has `status: "approved"`, `transactionId`, `amount: 320`, `currency: "USD"`, `last4`. Header `x-payment-upstream: virtual`. |
| SV-API-02 | Declined | Same, card `4000000000000002` | `402`. Body `status: "declined"`, `reason: "card_declined"`, `last4: "0002"`. |
| SV-API-03 | Gateway error | Same, card `4000000000000000` | `500`. Body `status: "error"`. |
| SV-API-04 | Think time | Same, card `4000000000000119` | `200` after **≥ 10 s**. |
| SV-API-05 | Response comes from the virtual service | Call SV-API-01 twice | Both answers carry the **same** `transactionId` (`TX-1A2B3C4D`, the static value recorded in the mock). The real gateway would return a different random ID each time. |
| SV-API-06 | Header matcher | `POST $SV` with card `4111111111111111` **without** `Content-Type: application/json` | `404` with body `No match Found` (curl sends `application/x-www-form-urlencoded`, so no transaction matches). Proves the request matcher is active. |
| SV-API-07 | Hits are recorded | Run SV-API-01 to 04 once each | The **Hits** column of the virtual service increases by 4. |

```bash
# Git Bash — SV-API-01..04 against the site
SITE="https://sqalogic-test-site-pu7t89o7v-luisfi1971s-projects.vercel.app"
for c in 4111111111111111 4000000000000002 4000000000000000 4000000000000119; do
  curl -s -D - -o /dev/null -w "  -> %{http_code} in %{time_total}s\n" -X POST \
    -H "Content-Type: application/json" \
    -d "{\"amount\":320,\"currency\":\"USD\",\"cardNumber\":\"$c\",\"cardholder\":\"Ana\"}" \
    "$SITE/api/payments" | grep -iE "x-payment-upstream|->"
done
```

## Automation coverage

| Test case | Automated by |
| --- | --- |
| SV-PAY-01 | `tests/e2e/booking-happy-path.test.mts` (E-01) |
| SV-PAY-02, 03, 04, 05 | `tests/e2e/payment-scenarios.test.mts` (E-04) |
| SV-API-01 to 04 | curl script above |
| SV-PAY-06, 07, 08, SV-API-05 to 07 | Manual |

```bash
E2E_BASE_URL="https://sqalogic-test-site-pu7t89o7v-luisfi1971s-projects.vercel.app" \
  npx vitest run --config=vitest.e2e.config.mts tests/e2e/payment-scenarios.test.mts
```
