# BlazeMeter SV demo: handover

State of the BlazeMeter Service Virtualization (SV) demo, so anyone (or their
AI assistant) can pick it up from the repository. Last verified: 2026-12-01.

> This branch (`demo/blazemeter-sv`) is demo-only and is **never merged into
> `master`**. Production (`https://sqalogic-test-site.vercel.app`) is untouched.

## 1. What the demo shows

Two copies of the same site, built from this branch. The only difference is
the `PAYMENT_UPSTREAM` environment variable:

- **Real site:** the payment page charges through the real gateway, which runs
  inside the site (`/api/real/payments`).
- **Virtual site:** the payment page charges through a BlazeMeter **virtual
  service** (mock) that imitates that gateway.

A badge on `/payment` (`data-testid="gateway-mode"`) and the response header
`X-Payment-Upstream: real | virtual` show which one answered.

```
Browser (payment page)
      |
      v
Site: /api/payments   (app/api/payments/route.ts -> app/lib/paymentProxy.ts)
      |-- PAYMENT_UPSTREAM not set --> real gateway, in-process   (header: real)
      '-- PAYMENT_UPSTREAM set ------> BlazeMeter virtual service (header: virtual)
```

## 2. Where everything is

BlazeMeter account **SQALogic** (account 2202338, workspace 2281905), project
**SQALOGIC DEMO** (2618796).

| Piece | Value |
|---|---|
| Virtual site (preview) | https://sqalogic-test-site-pu7t89o7v-luisfi1971s-projects.vercel.app |
| Real site (preview) | https://sqalogic-test-site-gjfq2g4mt-luisfi1971s-projects.vercel.app |
| Virtual service (mock) | "SQALogic Payment Gateway", ID 375362, US East (Virginia) |
| Mock endpoint | `https://vs375362svc449154.mock.blazemeter.com/api/real/payments` |
| Mock template | "Payment Gateway - demo scenarios", ID 36886 (same 5 transactions and priorities) |
| GUI test, virtual site | "SV Payment Gateway - UI", ID 16090533, `tests/blazemeter/sv-payment-ui.yml` |
| GUI test, real site | "SV Payment Gateway - UI (real gateway)", ID 16090658, `tests/blazemeter/sv-payment-ui-real.yml` |
| Last cloud runs | 7/7 each: masters 84074668 (virtual) and 84074669 (real) |
| API test, virtual site (API Monitoring) | "SV Payment Gateway - API (virtual)", team SQALogic, bucket "Modern Bread" (`yooki27dj0nk`), test `286c640c-a434-46b4-b63e-6a25b44bdc00` |
| Last API run | 2026-12-01: pass, 7/7 requests, 20/20 assertions (~28 s) |
| Test cases | `docs/sv/payment-test-cases.md` |

## 3. How the mock works

All 5 transactions match `POST /api/real/payments`. The **lowest priority
number is checked first**; a request that matches nothing gets **404**.

| Priority | Matches when | Response | Scenario |
|---|---|---|---|
| 1 | body contains card `4000000000000002` | 402 `{"status":"declined", ...}` | Card declined |
| 2 | body contains card `4000000000000000` | 500 `{"status":"error", ...}` | Gateway error |
| 3 | body contains card `4000000000000119` | 200 approved, **10 s fixed delay** | Slow gateway, the site times out after 8 s |
| 10 | header `Accept: application/json` | 400 `{"status":"invalid", ...}` | Invalid request |
| 20 | anything else | 200 `{"status":"approved", ...}` | Approved |

Watch out: a direct call (e.g. Postman) that sends `Accept: application/json`
gets the 400 answer even with a valid card. The site does not send it.

## 4. Presentation flow

1. Open both sites side by side; point out the badges.
2. Pay with `4000 0000 0000 0002` on both: both decline.
3. Live change: in BlazeMeter, edit the message of the 402 transaction and click
   **Configure** on the virtual service. Pay again: only the virtual site
   changes. No code change, no deploy. Put the message back afterwards.
4. Run both BlazeMeter tests (**Run Test**) and show the reports.
5. In **API Monitoring**, open "SV Payment Gateway - API (virtual)" and click
   **Run Now** (~30 s): 7 requests, 20 assertions, all 5 mock scenarios.

Before the presentation: check the virtual service is **Running**, and click
Run Test about 5 minutes early (the remote browser takes ~3 minutes to start).

## 5. Open items

1. Link the virtual service on the test page: Configuration -> Virtual services
   configuration -> + -> "SQALogic Payment Gateway" (no template, or template 36886).
   Only possible in the UI: a `dependencies:` block in the YAML is ignored by
   GUI Functional tests.
2. Optional: a short API Monitoring test (SV-API-01 only) against the real site,
   to show real vs. virtual on the API side too.
3. Cleanup after the demo: delete old previews (`...2vr5kvvce...`,
   `...2ey07ipwc...`), the old mock 375160 in the Free "Default Account", then the
   demo previews, virtual service, transactions, the API Monitoring test and this
   branch.

## 6. Lessons learned (save yourself the time)

- **Two BlazeMeter accounts.** Use **SQALogic** (2202338). The "Default Account"
  (2180445) is a Free plan: no AI consent, so the BlazeMeter MCP server refuses
  every call there. Both accounts have a project called "SQALOGIC DEMO"; the right
  one is **2618796**.
- **"Validates but never executes"**: the BlazeMeter test editor adds an
  `actionId` to every YAML action. Short-form Taurus actions (`- go: url`) then fail
  with `Config Error: Unsupported action: actionId`. Always use the long form
  (`type:` / `param:`). `tests/blazemeter/build_ui_yaml.py` does this and writes
  both YAMLs; edit the generator, then run `python build_ui_yaml.py`.
- **Tests created through the REST API** come with `isNewTest: false` (start fails
  with `410 Gone: V3 tests can no longer be executed`) and no `executions` block
  (the engine session stays in `CREATE`). After uploading the YAML, PATCH the test
  with `isNewTest: true` and an `executions` entry (YAML scenario name, 1 iteration,
  concurrency 1, location, Chrome).
- GUI location: `harbor-5ab3c64ec8589f914c7b25db` (US East Virginia, purpose
  `grid`). Locations with purpose `functional` are for API tests and give
  `Forbidden: No available ships`.
- There is no MCP action to stop a run: `POST /api/v4/masters/{id}/terminate`.
- Export a mock's transactions:
  `GET https://mock.blazemeter.com/api/v1/workspaces/{ws}/transactions?serviceId={id}&limit=-1&type=HTTP&exportAsFile=true`
  (`type=GENERIC_DSL`, as in the docs, returns an error).
- **API Monitoring** (formerly Runscope) is separate from the rest of BlazeMeter:
  its own team (SQALogic, Free plan) and its own **Access Token** (API Monitoring ->
  Applications), not the BlazeMeter API key id/secret.
  - The `blazemeter-apitest` MCP server (Runscope/mcp-bzm-apitest v1.0.0) breaks
    with `No module named 'mcp.server.fastmcp'` because uvx pulls MCP SDK 2.x.
    Fix: add `--with "mcp<2"` to its uvx args.
  - It answers "AI features are not enabled for this team" until the team owner
    agrees to **Team AI Consent** (Account Settings -> Teams & Usage -> Settings &
    Usage).
  - Its step tool can't set request headers. `tests/blazemeter/build_api_monitoring_steps.py`
    adds the SV-API steps through the REST API instead.
  - Free plan: trigger URLs (and so the MCP `start` action) return `400 Trigger URLs
    require a paid Runscope subscription`. Run from the UI (**Run Now**); reading
    results through the API/MCP works.
- Deploying a preview: see `tests/blazemeter/README.md` and the env vars the site
  needs (Supabase URL and anon key, `REST_UPSTREAM`, plus `PAYMENT_UPSTREAM` for the
  virtual site). Never commit keys; BlazeMeter API keys stay outside the repo.
