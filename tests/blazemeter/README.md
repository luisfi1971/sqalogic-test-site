# BlazeMeter tests — Payment Gateway (Service Virtualization demo)

Automated versions of the test cases in [`docs/sv/payment-test-cases.md`](../../docs/sv/payment-test-cases.md).

| File | Type | Covers |
| --- | --- | --- |
| `sv_payment_ui_grid_test.py` + `conftest.py` | GUI, Selenium/pytest on **BlazeGrid** (recommended) | SV-PAY-01 to 06, 08 |
| `run-blazegrid.ps1` | Runner | Runs the above on BlazeGrid |
| `sv-payment-ui.yml` | GUI (Taurus Selenium actions), uploaded YAML, site with the **virtual** gateway | SV-PAY-01 to 06, 08 + "Gateway: virtual" badge |
| `sv-payment-ui-real.yml` | Same cases, site with the **real** gateway (separate BlazeMeter test) | SV-PAY-01 to 06, 08 + "Gateway: real" badge |
| `build_ui_yaml.py` | Generator | Writes both YAMLs. Edit this, then run `python build_ui_yaml.py` |
| `sv-payment-api.yml` | API (Taurus + JMeter) | SV-API-01 to 06 |

Manual only: **SV-PAY-07** (virtual service stopped) and **SV-API-07** (Hits counter).

The site URL is set in `build_ui_yaml.py` (`SITE`) and in `sv-payment-api.yml`
(`site` variable). Change both if the preview is redeployed.

## Run on BlazeGrid (recommended)

The pytest script drives a Chrome in BlazeMeter's cloud and BlazeMeter builds a
GUI Functional report (one test case per pytest test, with video). The run is
started from this machine. Reports attach to the test "SV Payment Gateway - UI (BlazeGrid)"
(ID 16088579, project SQALOGIC DEMO), pinned with `blazemeter.testId`; override with `BZM_TEST_ID`.

```powershell
# API key from BlazeMeter > Settings (gear) > API Keys. Never commit it.
.\run-blazegrid.ps1 -KeyFile "$env:USERPROFILE\Downloads\api-key (1).json"
```

Without `BZM_API_KEY_ID` / `BZM_API_KEY_SECRET` the same script runs on a local
headless Chrome. Verified 2026-11-25: 7/7 on BlazeGrid and locally.

## Upload YAML to BlazeMeter (did not run on this account)

As of 2026-11-25 the uploaded YAML validated but never executed in BlazeMeter
("Missing executions on Master", then no hits on the virtual service even with
Location and Browser set). It passes locally. Kept for reference.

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
- Every action uses the long form (`type:` / `param:`). BlazeMeter's test editor
  adds an `actionId` to each action, and a short-form action such as `go: url`
  then fails on the engine with `Config Error: Unsupported action: actionId`
  (the run "validates but never executes"). Verified 2026-11-26: 7/7 locally with
  an `actionId` injected into all 172 actions, and the smoke test passes on BlazeMeter.
