"""Generate the SV-PAY GUI tests (Taurus Selenium actions) for BlazeMeter GUI Functional.

Two files, one per demo site (same code, only PAYMENT_UPSTREAM differs):
  sv-payment-ui.yml       site whose payments go to the BlazeMeter virtual service
  sv-payment-ui-real.yml  site whose payments use the real in-process gateway
Every case also checks the "Gateway: ..." badge on /payment, so a report shows
which gateway answered.

BlazeMeter only runs uploaded YAML whose Selenium commands live in the YAML
itself (it cannot reference a .py script), and YAML cannot concatenate the
shared "go to /payment" steps into every test case, so this script writes
the expanded file. Edit here, then run:  python build_ui_yaml.py
"""
from pathlib import Path

import yaml

TARGETS = [
    # (output file, scenario, site, gateway badge text)
    ("sv-payment-ui.yml", "sv-payment-ui",
     "https://sqalogic-test-site-pu7t89o7v-luisfi1971s-projects.vercel.app", "Gateway: virtual (BlazeMeter SV)"),
    ("sv-payment-ui-real.yml", "sv-payment-ui-real",
     "https://sqalogic-test-site-gjfq2g4mt-luisfi1971s-projects.vercel.app", "Gateway: real"),
]

CARD_OK = "4111111111111111"
CARD_DECLINED = "4000000000000002"
CARD_ERROR = "4000000000000000"
CARD_SLOW = "4000000000000119"
MSG_DECLINED = "Card declined. Please use a different card."
MSG_UNAVAILABLE = "Payment service unavailable. Please try again later."
MSG_TIMEOUT = "Payment timed out. Please try again."

CARD = {"css": 'input[placeholder*="4242"]'}
ERROR = {"css": '[data-testid="payment-error"]'}
PAY = {"css": '[data-testid="pay-submit"]'}
MODAL = {"css": '[data-testid="confirm-modal"]'}
MODAL_OK = {"css": '[data-testid="confirm-modal-ok"]'}


# Every action uses the long form ("type: ..."). BlazeMeter's test editor adds an
# "actionId" key to each action; Taurus accepts it only in the long form. A short
# form like {"go": url} gets a second key and fails with "Unsupported action: actionId".


def go(url):
    return {"type": "go", "param": url}


def store_eval(js, var):
    # Long form of storeEval: "param" is the variable name, "value" the JS expression.
    return {"type": "storeEval", "param": var, "value": js}


def store_text(var, *locators):
    return {"type": "storeText", "param": var, "locators": list(locators)}


def wait(cond, *locators, timeout="20s"):
    # In the long form Taurus reads the waitFor timeout from "value" (default 10s), not "timeout".
    return {"type": "waitFor", "param": cond, "locators": list(locators), "value": timeout}


def click(*locators):
    return {"type": "click", "locators": list(locators)}


def type_(text, *locators):
    return {"type": "type", "param": text, "locators": list(locators)}


def assert_eval(js):
    return {"type": "assertEval", "param": js}


def on_path(path):
    return assert_eval(f"location.pathname === '{path}'")


def pay(card):
    return [
        type_(card, CARD),
        click(PAY),
        wait("clickable", MODAL_OK),
        click(MODAL_OK),
    ]


def expect_error(text, timeout="20s"):
    return [
        wait("visible", ERROR, timeout=timeout),
        {"type": "assertText", "param": text, "locators": [ERROR]},
        on_path("/payment"),
    ]


BOOKING_REF = {"xpath": "//*[@data-testid='booking-ref' and starts-with(normalize-space(),'BK-')]"}
GATEWAY = {"css": '[data-testid="gateway-mode"]'}


def build(site, scenario, badge):
    """All SV-PAY cases against one site; `badge` is the expected "Gateway: ..." text on /payment."""
    SITE = site
    # ------------------------------------------------------------------ shared steps
    REGISTER = [
        store_eval("String('test_sv_' + Date.now() + '@sqatest.local')", "email"),
        go(f"{SITE}/register"),
        wait("visible", {"css": '[data-field="name"]'}),
        type_("SV Demo User", {"css": '[data-field="name"]'}),
        type_("${email}", {"css": 'input[type="email"]'}),
        type_("secret123", {"xpath": '(//input[@type="password"])[1]'}),
        type_("secret123", {"xpath": '(//input[@type="password"])[2]'}),
        click({"xpath": "//button[normalize-space()='Register']"}),
        wait("present", {"xpath": "//*[(self::button or @role='button') and "
                                  "(normalize-space()='Search flights' or normalize-space()='Find Flights')]"}),
    ]

    # Search → first flight → passport + free seat → /payment, card/expiry/CVV filled.
    TO_PAYMENT = [
        go(f"{SITE}/search"),
        # Release-dependent label and tag: "Search flights" / "Find Flights", <button> / div[role=button].
        wait("clickable", {"xpath": "//*[(self::button or @role='button') and "
                                    "(normalize-space()='Search flights' or normalize-space()='Find Flights')]"}),
        click({"xpath": "//*[(self::button or @role='button') and "
                        "(normalize-space()='Search flights' or normalize-space()='Find Flights')]"}),
        wait("clickable", {"xpath": "(//button[normalize-space()='Select'])[1]"}),
        click({"xpath": "(//button[normalize-space()='Select'])[1]"}),
        wait("visible", {"xpath": "(//form//input[contains(@class,'input')])[2]"}),
        type_("AB12345", {"xpath": "(//form//input[contains(@class,'input')])[2]"}),
        click({"css": '[data-seat-status="free"]'}),
        click({"xpath": "//button[normalize-space()='Continue to payment']"}),
        wait("visible", CARD),
        {"type": "assertText", "param": badge, "locators": [GATEWAY]},
        type_(CARD_OK, CARD),
        type_("12/28", {"css": 'input[placeholder="12/28"]'}),
        # Plain input on release 1; inside a Shadow DOM host on release >= 2. Taurus only
        # accepts a shadow locator on its own, so pick the branch at run time.
        {
            "if": "document.querySelector('input[placeholder=\"123\"]') !== null",
            "then": [type_("123", {"css": 'input[placeholder="123"]'})],
            "else": [{"type": "type", "param": "123", "shadow": '[data-shadow-host="cvv"], input'}],
        },
    ]

    # ------------------------------------------------------------------ test cases
    CASES = [
        ("SV-PAY-01 Approved payment creates the booking", REGISTER + TO_PAYMENT + pay(CARD_OK) + [
            wait("visible", BOOKING_REF),
            store_text("ref", {"css": '[data-testid="booking-ref"]'}),
            go(f"{SITE}/my-trips"),
            wait("visible", {"xpath": "//*[contains(normalize-space(), '${ref}')]"}),
        ]),
        ("SV-PAY-02 Declined card shows an error and creates no booking", TO_PAYMENT + pay(CARD_DECLINED) + expect_error(MSG_DECLINED) + [
            assert_eval("!document.querySelector('[data-testid=\"pay-submit\"]').disabled"),
        ]),
        ("SV-PAY-03 Gateway error shows service unavailable", TO_PAYMENT + pay(CARD_ERROR) + expect_error(MSG_UNAVAILABLE)),
        ("SV-PAY-04 Slow gateway ends in a timeout", TO_PAYMENT + [
            store_eval("Date.now()", "t0"),
        ] + pay(CARD_SLOW) + [
            wait("visible", {"xpath": "//*[@data-testid='pay-submit' and contains(normalize-space(),'Processing')]"}, timeout="5s"),
            assert_eval("document.querySelector('[data-testid=\"pay-submit\"]').disabled"),
        ] + expect_error(MSG_TIMEOUT, timeout="30s") + [
            assert_eval("Date.now() - ${t0} >= 7000"),
        ]),
        ("SV-PAY-05 Retry with a valid card after a failure", TO_PAYMENT + pay(CARD_DECLINED) + expect_error(MSG_DECLINED) + pay(CARD_OK) + [
            wait("visible", BOOKING_REF),
        ]),
        ("SV-PAY-06 Invalid card number never reaches the gateway", TO_PAYMENT + [
            type_("1234", CARD),
            click(PAY),
        ] + expect_error("Invalid card number") + [
            assert_eval("document.querySelector('[data-testid=\"confirm-modal\"]') === null"),
        ]),
        ("SV-PAY-08 Cancel in the confirm modal does not charge", TO_PAYMENT + [
            type_(CARD_OK, CARD),
            click(PAY),
            wait("clickable", {"xpath": "//*[@data-testid='confirm-modal']//button[normalize-space()='Cancel']"}),
            click({"xpath": "//*[@data-testid='confirm-modal']//button[normalize-space()='Cancel']"}),
            wait("notpresent", MODAL),
            on_path("/payment"),
        ]),
    ]

    # Same shape as the functionalGui.yaml BlazeMeter generates itself: the browser
    # comes from the test's Browser Selection, not from the YAML.
    return {
        "modules": {"nose": {"ignore-unknown-actions": True}},
        "execution": [{"scenario": scenario, "executor": "selenium", "iterations": 1}],
        "scenarios": {
            scenario: {
                "generate-flow-markers": True,
                "headless": False,
                "timeout": "60s",
                "requests": [{"label": label, "actions": actions} for label, actions in CASES],
            }
        },
    }


HEADER = """\
# SV-PAY test cases (docs/sv/payment-test-cases.md) as Taurus Selenium actions.
# GENERATED by build_ui_yaml.py: edit that file, not this one.
#
# Upload ONLY this file to BlazeMeter > Functional > GUI Functional Test
# (Script Mode). BlazeMeter requires every Selenium command inside the YAML.
#
# SV-PAY-07 (virtual service stopped) stays manual.
# Site: {site}

"""

class NoAliasDumper(yaml.SafeDumper):
    """Write shared steps out in full (no &id/*id anchors) so the YAML stays readable in BlazeMeter."""

    def ignore_aliases(self, data):
        return True


for filename, scenario, site, badge in TARGETS:
    out = Path(__file__).with_name(filename)
    body = yaml.dump(build(site, scenario, badge), Dumper=NoAliasDumper, sort_keys=False, width=200, allow_unicode=True)
    out.write_text(HEADER.replace("{site}", site) + body, encoding="utf-8")
    print(out)
