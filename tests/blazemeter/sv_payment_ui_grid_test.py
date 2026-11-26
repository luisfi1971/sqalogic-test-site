"""SV-PAY UI test cases (docs/sv/payment-test-cases.md) — Selenium/pytest, local or BlazeMeter BlazeGrid.

Runs the real browser journey against the site while the payment gateway is
the BlazeMeter virtual service. Works on any "release" of the test site: the
search submit text/tag, the nested Select button and the Shadow DOM CVV field
are all handled.

Local:     python -m pytest sv_payment_ui_grid_test.py -v      (headless Chrome)
BlazeGrid: set BZM_API_KEY_ID / BZM_API_KEY_SECRET, same command (cloud browser + BlazeMeter report)
"""
import os
import time
import uuid

import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait

SITE = os.environ.get(
    "SITE_URL", "https://sqalogic-test-site-2vr5kvvce-luisfi1971s-projects.vercel.app"
).rstrip("/")
WAIT = 20

CARD_OK = "4111111111111111"
CARD_DECLINED = "4000000000000002"
CARD_ERROR = "4000000000000000"
CARD_SLOW = "4000000000000119"

MSG_DECLINED = "Card declined. Please use a different card."
MSG_UNAVAILABLE = "Payment service unavailable. Please try again later."
MSG_TIMEOUT = "Payment timed out. Please try again."


# --------------------------------------------------------------------------- fixtures
BZM_KEY_ID = os.environ.get("BZM_API_KEY_ID")
BZM_KEY_SECRET = os.environ.get("BZM_API_KEY_SECRET")
ON_GRID = bool(BZM_KEY_ID and BZM_KEY_SECRET)
SUITE = "SV Payment Gateway - UI"


def make_driver():
    """BlazeGrid (BlazeMeter cloud browser + report) when API keys are set, local headless Chrome otherwise."""
    opts = webdriver.ChromeOptions()
    if not ON_GRID:
        opts.add_argument("--headless=new")
        opts.add_argument("--window-size=1366,900")
        return webdriver.Chrome(options=opts)
    opts.browser_version = "default"
    opts.set_capability("bzm:options", {
        # Pin the existing test (project SQALOGIC DEMO) by ID: a name lookup could
        # create a duplicate test in the default project instead.
        "blazemeter.testId": os.environ.get("BZM_TEST_ID", "16088579"),
        "blazemeter.reportName": "SV Payment Gateway - UI",
        "blazemeter.sessionName": "Chrome - payment scenarios",
        "blazemeter.videoEnabled": "True",
    })
    grid = f"https://{BZM_KEY_ID}:{BZM_KEY_SECRET}@a.blazemeter.com/api/v4/grid/wd/hub"
    return webdriver.Remote(command_executor=grid, options=opts)


@pytest.fixture(scope="module")
def driver():
    d = make_driver()
    if ON_GRID:
        print(f"\nBlazeMeter report: https://a.blazemeter.com/api/v4/grid/sessions/{d.session_id}/redirect/to/report")
    try:
        register(d)
        yield d
    finally:
        d.quit()


@pytest.fixture(autouse=True)
def bzm_test_case(request, driver):
    """Mark each pytest test as a BlazeMeter test case (FLOW_MARKER) with its pass/fail status."""
    if not ON_GRID:
        yield
        return
    args = {"testSuiteName": SUITE, "testCaseName": request.node.name}
    driver.execute_script("/* FLOW_MARKER test-case-start */", args)
    yield
    rep = getattr(request.node, "rep_call", None)
    passed = bool(rep and rep.passed)
    args["status"] = "passed" if passed else "failed"
    if not passed and rep is not None:
        args["message"] = str(rep.longrepr)[-500:]
    driver.execute_script("/* FLOW_MARKER test-case-stop */", args)


def wait(d, timeout=WAIT):
    return WebDriverWait(d, timeout)


# --------------------------------------------------------------------------- journey helpers
def type_into(el, text):
    el.click()
    el.send_keys(Keys.CONTROL, "a")
    el.send_keys(Keys.BACKSPACE)
    el.send_keys(text)


def register(d):
    d.get(f"{SITE}/register")
    w = wait(d)
    type_into(w.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-field="name"]'))), "SV Demo User")
    type_into(d.find_element(By.CSS_SELECTOR, 'input[type="email"]'), f"test_sv_{uuid.uuid4().hex[:10]}@sqatest.local")
    for pw in d.find_elements(By.CSS_SELECTOR, 'input[type="password"]'):
        type_into(pw, "secret123")
    d.find_element(By.XPATH, "//button[normalize-space()='Register']").click()
    w.until(EC.url_contains("/search"))


def go_to_payment(d):
    """Search → Select first flight → passport + free seat → /payment."""
    d.get(f"{SITE}/search")
    w = wait(d)
    # Release-dependent: "Search flights" or "Find Flights", <button> or div[role=button].
    w.until(EC.element_to_be_clickable((
        By.XPATH,
        "//*[(self::button or @role='button') and "
        "(normalize-space()='Search flights' or normalize-space()='Find Flights')]",
    ))).click()
    w.until(EC.url_contains("/results"))
    w.until(EC.element_to_be_clickable((By.XPATH, "(//button[normalize-space()='Select'])[1]"))).click()
    w.until(EC.url_contains("/book"))
    inputs = w.until(lambda drv: drv.find_elements(By.CSS_SELECTOR, "form input.input"))
    type_into(inputs[1], "AB12345")  # [0] = name (prefilled), [1] = passport
    w.until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-seat-status="free"]'))).click()
    d.find_element(By.XPATH, "//button[normalize-space()='Continue to payment']").click()
    w.until(EC.url_contains("/payment"))
    type_into(w.until(EC.element_to_be_clickable((By.CSS_SELECTOR, 'input[placeholder*="4242"]'))), CARD_OK)
    type_into(d.find_element(By.CSS_SELECTOR, 'input[placeholder="12/28"]'), "12/28")
    type_into(cvv_field(d), "123")


def cvv_field(d):
    """Plain input on release 1; inside a Shadow DOM host on release >= 2."""
    plain = d.find_elements(By.CSS_SELECTOR, 'input[placeholder="123"]')
    if plain:
        return plain[0]
    host = d.find_element(By.CSS_SELECTOR, '[data-shadow-host="cvv"]')
    return host.shadow_root.find_element(By.CSS_SELECTOR, "input")


def set_card(d, number):
    type_into(d.find_element(By.CSS_SELECTOR, 'input[placeholder*="4242"]'), number)


def submit(d):
    d.find_element(By.CSS_SELECTOR, '[data-testid="pay-submit"]').click()


def confirm(d):
    wait(d).until(EC.element_to_be_clickable((By.CSS_SELECTOR, '[data-testid="confirm-modal-ok"]'))).click()


def pay(d, number):
    set_card(d, number)
    submit(d)
    confirm(d)


def wait_error(d, text, timeout=WAIT):
    wait(d, timeout).until(
        EC.text_to_be_present_in_element((By.CSS_SELECTOR, '[data-testid="payment-error"]'), text)
    )


def modal_open(d):
    return bool(d.find_elements(By.CSS_SELECTOR, '[data-testid="confirm-modal"]'))


def booking_ref(d):
    ref = wait(d).until(EC.visibility_of_element_located((By.CSS_SELECTOR, '[data-testid="booking-ref"]')))
    wait(d).until(lambda drv: ref.text.strip().startswith("BK-"))
    return ref.text.strip()


# --------------------------------------------------------------------------- test cases
def test_sv_pay_01_approved_payment_creates_booking(driver):
    go_to_payment(driver)
    pay(driver, CARD_OK)
    ref = booking_ref(driver)
    driver.get(f"{SITE}/my-trips")
    wait(driver).until(EC.text_to_be_present_in_element((By.TAG_NAME, "body"), ref))


def test_sv_pay_02_declined_card_shows_error(driver):
    go_to_payment(driver)
    pay(driver, CARD_DECLINED)
    wait_error(driver, MSG_DECLINED)
    assert "/payment" in driver.current_url
    assert driver.find_element(By.CSS_SELECTOR, '[data-testid="pay-submit"]').is_enabled()


def test_sv_pay_03_gateway_error_shows_unavailable(driver):
    go_to_payment(driver)
    pay(driver, CARD_ERROR)
    wait_error(driver, MSG_UNAVAILABLE)
    assert "/payment" in driver.current_url


def test_sv_pay_04_slow_gateway_times_out(driver):
    go_to_payment(driver)
    started = time.monotonic()
    pay(driver, CARD_SLOW)
    btn = driver.find_element(By.CSS_SELECTOR, '[data-testid="pay-submit"]')
    wait(driver, 5).until(lambda drv: "Processing" in btn.text)
    assert not btn.is_enabled()
    wait_error(driver, MSG_TIMEOUT, timeout=30)
    assert time.monotonic() - started >= 7
    assert "/payment" in driver.current_url


def test_sv_pay_05_retry_after_decline_succeeds(driver):
    go_to_payment(driver)
    pay(driver, CARD_DECLINED)
    wait_error(driver, MSG_DECLINED)
    pay(driver, CARD_OK)
    assert booking_ref(driver).startswith("BK-")


def test_sv_pay_06_invalid_card_never_reaches_gateway(driver):
    go_to_payment(driver)
    set_card(driver, "1234")
    submit(driver)
    wait_error(driver, "Invalid card number")
    assert not modal_open(driver)


def test_sv_pay_08_cancel_in_modal_does_not_charge(driver):
    go_to_payment(driver)
    set_card(driver, CARD_OK)
    submit(driver)
    wait(driver).until(EC.element_to_be_clickable((By.XPATH, "//*[@data-testid='confirm-modal']//button[normalize-space()='Cancel']"))).click()
    wait(driver).until(lambda drv: not modal_open(drv))
    assert "/payment" in driver.current_url
