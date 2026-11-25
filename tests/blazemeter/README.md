# BlazeMeter tests — Payment Gateway (Service Virtualization demo)

Taurus versions of the test cases in [`docs/sv/payment-test-cases.md`](../../docs/sv/payment-test-cases.md),
ready to upload to BlazeMeter.

| File | Type | Covers |
| --- | --- | --- |
| `sv-payment-api.yml` | API (Taurus + JMeter) | SV-API-01 to 06 |
| `sv-payment-ui.yml` + `sv_payment_ui_test.py` | GUI (Taurus + Selenium/pytest) | SV-PAY-01 to 06, 08 |

Manual only: **SV-PAY-07** (virtual service stopped) and **SV-API-07** (Hits counter).

The site URL is set in each YAML (`site` variable / `SITE_URL`). Change it there
if the preview is redeployed.

## Run locally (PowerShell)

```powershell
cd tests\blazemeter
# API — uses the JMeter already installed in C:\tools
D:\Taurus\bin\bzt.cmd sv-payment-api.yml -o modules.jmeter.path="C:\tools\apache-jmeter-5.6.3\bin\jmeter.bat"
# UI — Taurus's own chromedriver download fails on Windows; point it at Selenium's copy
D:\Taurus\bin\bzt.cmd sv-payment-ui.yml -o modules.selenium.chromedriver.path="C:\Users\Luis\.cache\selenium\chromedriver\win64\157.0.8103.78\chromedriver.exe"
# UI without Taurus
python -m pytest sv_payment_ui_test.py -v
```

The `-o` overrides are for this machine only; BlazeMeter does not need them.

## Upload to BlazeMeter

1. **Functional** tab → create a new test.
2. API test: upload `sv-payment-api.yml`.
3. GUI test: upload **both** `sv-payment-ui.yml` and `sv_payment_ui_test.py`.
4. Make sure the virtual service **SQALogic Payment Gateway** is **Running**, then run the test.
