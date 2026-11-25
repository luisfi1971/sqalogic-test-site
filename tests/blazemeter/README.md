# BlazeMeter tests — Payment Gateway (Service Virtualization demo)

Taurus versions of the test cases in [`docs/sv/payment-test-cases.md`](../../docs/sv/payment-test-cases.md),
ready to upload to BlazeMeter.

| File | Type | Covers |
| --- | --- | --- |
| `sv-payment-ui.yml` | GUI (Taurus Selenium actions) | SV-PAY-01 to 06, 08 |
| `build_ui_yaml.py` | Generator | Writes `sv-payment-ui.yml`. Edit this, then run `python build_ui_yaml.py` |
| `sv-payment-api.yml` | API (Taurus + JMeter) | SV-API-01 to 06 |

Manual only: **SV-PAY-07** (virtual service stopped) and **SV-API-07** (Hits counter).

The site URL is set in `build_ui_yaml.py` (`SITE`) and in `sv-payment-api.yml`
(`site` variable). Change both if the preview is redeployed.

## Upload to BlazeMeter

1. **Functional** → **Create Test** → **GUI Functional Test**.
2. Switch to **Script Mode**, upload **only** `sv-payment-ui.yml`, and select it
   (radio button) as the start file. Delete any other file in the list.
3. Make sure the virtual service **SQALogic Payment Gateway** is **Running**, then **Run Test**.

The API YAML uses the JMeter executor, which GUI Functional does not run. On this
account's plan there is no API Functional test type.

## Run locally (PowerShell)

```powershell
cd tests\blazemeter

# API — uses the JMeter already installed in C:\tools
D:\Taurus\bin\bzt.cmd sv-payment-api.yml -o modules.jmeter.path="C:\tools\apache-jmeter-5.6.3\bin\jmeter.bat"

# UI — D:\Taurus runs Python 3.14, whose ast breaks Taurus's action generator
# (astunparse). Run it on a throwaway Python 3.12 through uv instead, and point
# it at Selenium's chromedriver (Taurus's own download fails on Windows).
$uv = "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe\uv.exe"
& $uv tool run --python 3.12 --with pip --from "bzt==1.17.2" bzt sv-payment-ui.yml `
  -o scenarios.sv-payment-ui.headless=true `
  -o modules.selenium.chromedriver.path="C:\Users\Luis\.cache\selenium\chromedriver\win64\157.0.8103.78\chromedriver.exe"
```

The `-o` overrides are for this machine only; BlazeMeter does not need them.

## Why the UI test is one big YAML

BlazeMeter GUI Functional runs uploaded YAML only when every Selenium command is
inside the YAML; it cannot reference a `.py` script. YAML cannot concatenate the
shared "go to /payment" steps, so `build_ui_yaml.py` writes them out per case.

Taurus quirks handled in the generator:

- `waitFor` (long form) reads its timeout from `value`, not `timeout` (default 10 s).
- A `shadow` locator must be the only locator, so the CVV field uses `if`/`else`
  (plain input on release 1, Shadow DOM on release 2+).
- The short form `storeEval(...)` strips quotes at both ends of the JS.
